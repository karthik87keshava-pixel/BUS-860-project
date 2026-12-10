"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { calculateColumn, canLease, defaultShared, lowestCost, resolveColumn, type ColumnInputs, type Payment, type SharedInputs } from "@/lib/calc";
import { displayName, shortNames } from "@/lib/names";
import { decodeState, emptyState, encodeState, MAX_COLUMNS, type Answers, type ColumnState, type ComparisonState } from "@/lib/state";
import { distance } from "@/lib/format";
import { currentYear } from "@/lib/site";
import { useUnits } from "@/lib/units";
import { CHARGING, regionLabel, trafficLabel } from "@/lib/questionnaire";
import { summarySentence, verdict } from "@/lib/summary";
import { dealerQuestions } from "@/lib/dealer";
import { confidence, rankPair } from "@/lib/whatif";
import { supabase, isSupabaseConfigured, useSession } from "@/lib/supabase";
import type { Photo, Vehicle } from "@/lib/vehicle-types";
import { AddVehicle } from "./AddVehicle";
import { CompareGrid, type Col } from "./CompareGrid";
import { Toggle } from "./controls";
import { CostChart } from "./CostChart";
import { MoneyChart } from "./MoneyChart";
import { Questionnaire } from "./Questionnaire";
import { currentTrim, withTrim } from "@/lib/trim";
import { breakEvenKm, resaleBreakEven } from "@/lib/breakeven";
import { SharedPanel } from "./SharedPanel";
import { TryChanging } from "./TryChanging";
import { Verdict } from "./Verdict";

type VehicleWithPhoto = Vehicle & { photo?: Photo | null };

const DRAFT_KEY = "fairdrive-draft";
const PREVIOUS_KEY = "fairdrive-draft-previous"; // the person's own comparison, kept when an example or shared link is opened over it

export function CompareTool() {
  const params = useSearchParams();
  const router = useRouter();
  const { session } = useSession();
  const [state, setState] = useState<ComparisonState>(emptyState);
  const [loaded, setLoaded] = useState(false);
  const [vehicles, setVehicles] = useState<Record<string, VehicleWithPhoto>>({});
  const [adding, setAdding] = useState(false);
  const [monthly, setMonthly] = useState(false); // headline numbers (and the sentence above them) per month
  const [savedId, setSavedId] = useState<string | null>(null);
  const [savedName, setSavedName] = useState("");
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState(false);
  const [askAfterAdd, setAskAfterAdd] = useState(false);
  const [fineTune, setFineTune] = useState(false);
  const { units } = useUnits();
  // Opening the example or someone's shared link used to replace the person's own comparison without a word.
  // Now their own one is kept and offered back.
  const [previous, setPrevious] = useState<ComparisonState | null>(null);
  // A removed car can be put back for a few seconds
  const [removed, setRemoved] = useState<{ column: ColumnState; index: number; name: string } | null>(null);
  const undoTimer = useRef<number | undefined>(undefined);
  const shareMenu = useRef<HTMLDetailsElement>(null);
  const startQuery = params.get("q") ?? "";

  // ---- load: share link (?s=), saved comparison (?id=), or this browser's last draft ----
  useEffect(() => {
    const fromUrl = decodeState(params.get("s"));
    const id = params.get("id");
    if (id && isSupabaseConfigured()) {
      // A saved comparison: the row tells us its name and that "Save" should update it.
      // If the URL also carries state (unsaved edits after a reload), that wins over the stored state.
      supabase()!
        .from("comparisons")
        .select("id,name,state")
        .eq("id", id)
        .single()
        .then(({ data }) => {
          if (data) {
            setSavedId(data.id);
            setSavedName(data.name);
            setState(fromUrl ?? decodeStateObject(data.state));
          } else {
            if (fromUrl) setState(fromUrl);
            else setMessage("Couldn't open that saved comparison. Are you signed in with the account that saved it?");
          }
          setLoaded(true);
        });
    } else if (fromUrl) {
      try {
        const mine = localStorage.getItem(DRAFT_KEY);
        const own = decodeState(mine);
        if (own && own.columns.length && mine !== params.get("s")) {
          localStorage.setItem(PREVIOUS_KEY, mine!);
          setPrevious(own);
        }
      } catch {
        // storage blocked
      }
      setState(fromUrl);
      setLoaded(true);
    } else {
      let draft: ComparisonState | null = null;
      try {
        draft = decodeState(localStorage.getItem(DRAFT_KEY));
      } catch {
        // storage blocked
      }
      if (draft) setState(draft);
      // Arriving from a "Compare" button (no share link in the address): the questions come first,
      // pre-filled with any earlier answers, or right after the car typed on the home page is added.
      // Reloads and share links carry ?s= and skip them.
      if (startQuery) {
        setAdding(true);
        setAskAfterAdd(true);
      } else setAsking(true);
      setLoaded(true);
    }
    // only on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- keep the URL (share link) and the local draft up to date ----
  useEffect(() => {
    if (!loaded) return;
    const encoded = encodeState(state);
    const url = new URL(window.location.href);
    url.searchParams.set("s", encoded);
    url.searchParams.delete("q");
    if (savedId) url.searchParams.set("id", savedId);
    else url.searchParams.delete("id");
    window.history.replaceState(null, "", url.toString());
    try {
      localStorage.setItem(DRAFT_KEY, encoded);
    } catch {
      // ignore
    }
  }, [state, loaded, savedId]);

  // ---- fetch vehicle facts (and photos) for any column we don't have yet ----
  // An ID the server answers with null (not in the vehicle list, e.g. a mistyped or out-of-date link) is final:
  // it is remembered and never asked for again. Before, a null left the ID "missing", so this effect re-ran on
  // every update and asked the server about 1,000 times in a few seconds while showing "Loading vehicles…".
  const [notFound, setNotFound] = useState<ReadonlySet<string>>(() => new Set());
  const ids = state.columns.map((c) => c.vehicleId);
  useEffect(() => {
    const missing = [...new Set(ids)].filter((id) => !vehicles[id] && !notFound.has(id));
    if (!missing.length) return;
    fetch(`/api/vehicles/batch?ids=${missing.join(",")}`)
      .then((r) => r.json())
      .then((d: { vehicles: (VehicleWithPhoto | null)[] }) => {
        // the answer is in the order asked
        const lost = missing.filter((_, i) => !d.vehicles[i]);
        if (lost.length) setNotFound((old) => new Set([...old, ...lost]));
        const found = d.vehicles.filter((v): v is VehicleWithPhoto => !!v);
        if (found.length) setVehicles((old) => ({ ...old, ...Object.fromEntries(found.map((v) => [v.id, v])) }));
      });
  }, [ids.join(","), vehicles, notFound]); // eslint-disable-line react-hooks/exhaustive-deps

  const shared: SharedInputs = useMemo(() => ({ ...defaultShared(currentYear()), ...state.shared }), [state.shared]);

  const update = useCallback((fn: (s: ComparisonState) => ComparisonState) => setState((s) => fn(structuredClone(s))), []);

  const removeColumn = useCallback(
    (index: number, name: string) => {
      setState((s) => {
        const next = structuredClone(s);
        const [column] = next.columns.splice(index, 1);
        if (column) setRemoved({ column, index, name });
        return next;
      });
      window.clearTimeout(undoTimer.current);
      undoTimer.current = window.setTimeout(() => setRemoved(null), 15000);
    },
    [],
  );
  const undoRemove = () => {
    if (!removed) return;
    update((s) => {
      if (s.columns.length < MAX_COLUMNS) s.columns.splice(Math.min(removed.index, s.columns.length), 0, removed.column);
      return s;
    });
    window.clearTimeout(undoTimer.current);
    setRemoved(null);
  };
  const restorePrevious = () => {
    if (!previous) return;
    setState(previous);
    setPrevious(null);
    try {
      localStorage.removeItem(PREVIOUS_KEY);
    } catch {
      // ignore
    }
  };

  // An electric or plug-in car's cost depends heavily on where it is charged, so nothing is assumed: until the
  // question is answered, those columns show no total and no car is named the cheapest.
  const chargingAnswered = "homeCharging" in state.shared;

  const cols: Col[] = useMemo(
    () =>
      state.columns.flatMap((c, i) => {
        const v0 = vehicles[c.vehicleId];
        if (!v0) return [];
        const v = withTrim(v0, c.trim);
        // An older model year is no longer sold new, so it can't be leased (older links may still ask for it)
        const leasable = canLease(v, shared.currentYear);
        const payment: Payment = c.payment === "lease" && !leasable ? "cash" : c.payment;
        const inputs = resolveColumn(v, shared, payment, c.overrides);
        const result = calculateColumn(v, shared, inputs);
        // The federal EV rebate is a yes/no question on the column: show the cost the other way too
        const rebateAsk = (inputs.rebateOffered ?? 0) > 0 && !("rebate" in c.overrides);
        const otherNet = rebateAsk
          ? calculateColumn(v, shared, resolveColumn(v, shared, payment, { ...c.overrides, rebateExpected: !c.overrides.rebateExpected })).netCost
          : undefined;
        const plugIn = v.fuelType === "ev" || v.fuelType === "phev";
        return [
          {
            key: `${i}-${c.vehicleId}`,
            v,
            inputs,
            result,
            canLease: leasable,
            pending: plugIn && !chargingAnswered,
            rebateOtherNet: otherNet,
            overrides: c.overrides,
            trim: currentTrim(v.trims, c.trim)?.name,
            setTrim: (name: string) =>
              update((s) => {
                s.columns[i].trim = name;
                // a new trim means a new price: drop a typed price or freight so the official ones show
                delete s.columns[i].overrides.price;
                delete s.columns[i].overrides.freightPdi;
                return s;
              }),
            setOverride: <K extends keyof ColumnInputs>(k: K, val: ColumnInputs[K]) =>
              update((s) => {
                s.columns[i].overrides[k] = val;
                return s;
              }),
            resetOverride: (k: keyof ColumnInputs) =>
              update((s) => {
                delete s.columns[i].overrides[k];
                return s;
              }),
            setPayment: (p: Payment) =>
              update((s) => {
                s.columns[i].payment = p;
                delete s.columns[i].overrides.owned; // choosing a way to pay means the car is being bought
                return s;
              }),
            setOwned: (owned: boolean) =>
              update((s) => {
                s.columns[i].payment = "cash";
                if (owned) s.columns[i].overrides.owned = true;
                else delete s.columns[i].overrides.owned;
                // today's value replaces the price, so a typed purchase price or new/used choice no longer applies
                delete s.columns[i].overrides.price;
                delete s.columns[i].overrides.condition;
                return s;
              }),
            remove: () => removeColumn(i, displayName(v)),
          },
        ];
      }),
    [state.columns, vehicles, shared, update, chargingAnswered, removeColumn],
  );

  const needCharging = cols.some((c) => c.pending);
  const lowest = needCharging ? null : lowestCost(cols.map((c) => c.result));
  const lostColumns = state.columns.some((c) => notFound.has(c.vehicleId));
  const loading = state.columns.some((c) => !vehicles[c.vehicleId] && !notFound.has(c.vehicleId));
  // Take out the columns whose car can't be found; with pickAgain, open the car search to choose one instead
  const removeLost = (pickAgain: boolean) => {
    update((s) => {
      s.columns = s.columns.filter((c) => !notFound.has(c.vehicleId));
      return s;
    });
    if (pickAgain) setAdding(true);
  };

  const addVehicle = (vehicleId: string, payment: Payment, owned = false) => {
    update((s) => {
      if (s.columns.length < MAX_COLUMNS) s.columns.push({ vehicleId, payment, overrides: owned ? { owned: true } : {} });
      return s;
    });
    setAdding(false);
    if (askAfterAdd) {
      setAskAfterAdd(false);
      setAsking(true);
    }
  };

  const closeQuestions = () => setAsking(false);
  const applyAnswers = (patch: Partial<SharedInputs>, answers?: Answers) =>
    update((s) => {
      Object.assign(s.shared, patch);
      if (answers) s.answers = { ...s.answers, ...answers };
      return s;
    });

  const copyLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("id"); // a share link works for anyone, without signing in
    shareMenu.current?.removeAttribute("open"); // close the phone menu so the confirmation below it can be seen
    // On a phone, hand the link to the phone's own share sheet (Messages, WhatsApp, email…)
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: "Fairdrive car cost comparison", text: summary || "My car cost comparison", url: url.toString() });
        setMessage("Shared. Anyone with the link can open this comparison.");
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // the person closed the share sheet
        // otherwise fall through to copying the link
      }
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      setMessage("Share link copied. Anyone with the link can open this comparison.");
    } catch {
      // No pop-up box: the link is already in the address bar
      setMessage("We couldn't copy the link for you. Copy it from the address bar at the top of your browser.");
    }
  };

  const save = async () => {
    const sb = supabase();
    if (!sb) {
      setMessage("Saving isn't set up yet (Supabase keys missing).");
      return;
    }
    if (!session) {
      router.push(`/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    const defaultName = cols.map((c) => displayName(c.v)).join(" vs ") || "My comparison";
    if (savedId) {
      const { error } = await sb.from("comparisons").update({ state, name: savedName || defaultName }).eq("id", savedId);
      setMessage(error ? `Couldn't save: ${error.message}` : "Saved.");
    } else {
      // Saved straight away under the cars' names. (It used to ask for a name in the browser's own pop-up box, which
      // some phone browsers and in-app browsers don't show, so the save silently did nothing there.)
      const { data, error } = await sb.from("comparisons").insert({ state, name: defaultName }).select("id,name").single();
      if (data) {
        setSavedId(data.id);
        setSavedName(data.name);
      }
      setMessage(error ? `Couldn't save: ${error.message}` : `Saved to My comparisons as “${defaultName}”. You can rename it there.`);
    }
  };

  const setShared = <K extends keyof SharedInputs>(k: K, v: SharedInputs[K]) =>
    update((s) => {
      (s.shared as Record<string, unknown>)[k] = v;
      return s;
    });
  const resetShared = (k: keyof SharedInputs) =>
    update((s) => {
      delete s.shared[k];
      return s;
    });

  const short = shortNames(cols.map((c) => ({ v: c.v, payment: c.inputs.payment })));
  // Short names already carry the year when two cars share a model, so it is not added twice ("2013 2013 Honda CR-V")
  const withYear = (year: number, name: string) => (name.startsWith(`${year} `) ? name : `${year} ${name}`);
  const names = cols.map((c, i) => `${i + 1}. ${withYear(c.v.year, short[i])} (${c.inputs.owned ? "already yours" : c.inputs.payment})`);
  const hasPlugIn = cols.some((c) => c.v.fuelType === "ev" || c.v.fuelType === "phev");
  const kmYear = Math.round(shared.kmMode === "yearly" ? shared.kmPerYear : shared.kmPerDay * shared.daysPerWeek * 52);
  const drivingLine = [
    // the yearly distance is always shown, in the person's units, with how it was worked out
    shared.kmMode === "daily"
      ? `${distance(shared.kmPerDay, units)} a day, ${shared.daysPerWeek} day${shared.daysPerWeek === 1 ? "" : "s"} a week (${distance(kmYear, units)} a year)`
      : `${distance(kmYear, units)} a year`,
    trafficLabel(shared.cityShare),
    `${shared.years} year${shared.years > 1 ? "s" : ""}`,
    regionLabel(state.answers?.region, shared.winterMonths),
    ...(hasPlugIn ? [needCharging ? "home charging not answered yet" : shared.homeCharging ? "home charging" : "no home charging"] : []),
  ].join(" · ");
  // Net cost split into parts for the "Where the money goes" bars (sums of existing results only)
  const money = cols.map((c, i) => {
    const r = c.result;
    const sum = (k: "energy" | "insurance" | "maintenance" | "repairs") => r.years.reduce((a, y) => a + y[k], 0);
    const energy = sum("energy");
    const insurance = sum("insurance");
    const upkeep = sum("maintenance") + sum("repairs");
    return {
      name: withYear(c.v.year, short[i]),
      total: r.netCost,
      parts: [r.ownershipCost - r.interestPaid - r.resaleValue, r.interestPaid, energy, insurance, upkeep, r.runningCost - energy - insurance - upkeep],
      note: r.priceExcluded
        ? "Purchase price not included (cash)."
        : r.owned
          ? "Already yours: the first part is the value the car loses while you keep it."
          : c.inputs.payment === "lease"
            ? "Lease: the first part is the lease payments and fees."
            : undefined,
    };
  });
  // The verdict compares the cheapest car with the next cheapest. "How sure is this?" uses the existing break-even
  // checks: distance (1,000 to 100,000 km a year) and the resale the runner-up would need to tie.
  const basis = lowest?.basis ?? "net";
  const pair = !needCharging && cols.length > 1 ? rankPair(cols.map((c) => c.result), basis) : null;
  const fullNames = cols.map((c) => displayName(c.v));
  const verdictText = pair ? verdict(cols.map((c, i) => ({ fullName: fullNames[i], shortName: short[i], result: c.result })), shared.years, basis) : null;
  const sure = useMemo(() => {
    if (!pair || !verdictText) return null;
    const w = cols[pair.winner];
    const r = cols[pair.rival];
    const car = (c: Col) => ({ v: c.v, payment: c.inputs.payment, overrides: c.overrides });
    const km = breakEvenKm(car(w), car(r), shared);
    // A car you already own has no purchase price to set against its resale value
    const resale = basis === "net" && !r.result.owned ? resaleBreakEven(w.result, r.result, r.inputs.price) : null;
    const level = confidence(km, resale, basis === "net" ? r.result.netCost - w.result.netCost : r.result.runningCost - w.result.runningCost, basis === "net" ? w.result.netCost : w.result.runningCost);
    const n = (x: number) => Math.round(x).toLocaleString("en-CA");
    const pc = (x: number) => `${Math.round(x * 100)}%`;
    const parts: string[] = [];
    if (verdictText.tooClose) parts.push("The two costs are within 3% of each other, which is inside the margin of these estimates.");
    parts.push(
      km
        ? `The ${short[pair.rival]} would win if you drove ${km.rivalWinsAbove ? "more" : "less"} than ${n(km.km)} km a year (you drive ${n(kmYear)}).`
        : `Distance doesn't change it: the ${short[pair.winner]} stays cheaper anywhere from 1,000 to 100,000 km a year.`,
    );
    if (resale)
      parts.push(
        resale.neededShare > 1
          ? `Resale can't change it: even selling for its full price, the ${short[pair.rival]} would cost more.`
          : `The ${short[pair.rival]} would need to keep ${pc(resale.neededShare)} of its value to tie (we assume ${pc(resale.currentShare)}).`,
      );
    return { level, why: parts.join(" ") };
  }, [cols, shared, basis, kmYear, pair?.winner, pair?.rival, verdictText?.tooClose]); // eslint-disable-line react-hooks/exhaustive-deps
  const defaults = useMemo(() => defaultShared(currentYear()), []);
  const questions = needCharging ? [] : dealerQuestions(cols.map((c, i) => ({ name: short[i], inputs: c.inputs, result: c.result, ins: c.v.ins })), shared.years);
  // Slider actions: they change the same inputs as the boxes in the breakdown
  const setDistance = (km: number) =>
    update((s) => {
      s.shared.kmMode = "yearly";
      s.shared.kmPerYear = km;
      return s;
    });
  const setGas = (offset: number) =>
    update((s) => {
      const o = Math.round(offset * 100) / 100;
      if (Math.abs(o) < 0.001) {
        delete s.shared.gasRegular;
        delete s.shared.gasPremium;
      } else {
        s.shared.gasRegular = Math.round((defaults.gasRegular + o) * 1000) / 1000;
        s.shared.gasPremium = Math.round((defaults.gasPremium + o) * 1000) / 1000;
      }
      return s;
    });
  // The interest-rate slider moves every loan and lease rate by the same amount; it sends one rate per column (null: not financed)
  const setRates = (rates: (number | null)[]) =>
    update((s) => {
      cols.forEach((c, i) => {
        const r = rates[i];
        if (r === null || r === undefined || !s.columns[i]) return;
        if (c.inputs.payment === "loan") s.columns[i].overrides.apr = Math.round(r * 10000) / 10000;
        if (c.inputs.payment === "lease") s.columns[i].overrides.leaseRate = Math.round(r * 10000) / 10000;
      });
      return s;
    });
  // One down payment for every loan and lease (null: back to our defaults, 10% on a loan and nothing on a lease)
  const setDownPayment = (amount: number | null) =>
    update((s) => {
      cols.forEach((c, i) => {
        if (!s.columns[i] || (c.inputs.payment !== "loan" && c.inputs.payment !== "lease")) return;
        if (amount === null) delete s.columns[i].overrides.downPayment;
        else s.columns[i].overrides.downPayment = Math.max(0, Math.round(amount));
      });
      return s;
    });
  // "Reset to defaults": the slider values go back to our estimates. The distance stays as the person answered.
  const resetSliders = () =>
    update((s) => {
      delete s.shared.gasRegular;
      delete s.shared.gasPremium;
      for (const c of s.columns) {
        delete c.overrides.apr;
        delete c.overrides.leaseRate;
        delete c.overrides.insurancePerYear;
        delete c.overrides.retentionYearly;
        delete c.overrides.downPayment;
      }
      return s;
    });
  const summary = needCharging
    ? ""
    : summarySentence(
        cols.map((c, i) => ({ fullName: displayName(c.v), shortName: short[i], result: c.result })),
        shared.years,
        lowest?.basis ?? "net",
        monthly,
      );

  return (
    <div>
      <div className="grain relative isolate overflow-hidden border-b border-line">
      <div aria-hidden="true" className="absolute left-1/2 top-0 -z-10 h-[520px] w-[1400px] -translate-x-1/2 bg-[radial-gradient(ellipse_at_center_top,rgba(125,101,72,0.07),transparent_65%)] print:hidden" />
      <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="label text-accent">Alberta · {shared.years}-year cost</p>
            <h1 className="title mt-4 text-4xl sm:text-5xl">{savedName || "Your comparison"}</h1>
            <p className="mt-4 max-w-xl text-sm text-muted">
              Pre-filled numbers are estimates. Click any number to change it.
            </p>
          </div>
          <details ref={shareMenu} className="no-print relative text-sm sm:hidden">
            <summary className="btn-line label cursor-pointer list-none px-5 py-2.5 [&::-webkit-details-marker]:hidden">Save or share</summary>
            <div className="glass absolute left-0 z-40 mt-2 flex w-56 flex-col gap-1 rounded-sm p-2 shadow-[0_20px_60px_rgba(34,31,28,0.15)]">
              <button type="button" onClick={save} disabled={!cols.length} className="rounded-lg px-3 py-2 text-left font-medium text-accent hover:bg-accent-soft disabled:opacity-40">
                {session ? (savedId ? "Save changes" : "Save") : "Sign in to save"}
              </button>
              <button type="button" onClick={copyLink} disabled={!cols.length} className="rounded-lg px-3 py-2 text-left hover:bg-soft disabled:opacity-40">
                Share this comparison
              </button>
              <button type="button" onClick={() => window.print()} disabled={!cols.length} className="rounded-lg px-3 py-2 text-left hover:bg-soft disabled:opacity-40">
                Print / PDF
              </button>
            </div>
          </details>
          <div className="no-print hidden flex-wrap items-center gap-2 text-sm sm:flex">
            <button type="button" onClick={copyLink} disabled={!cols.length} className="btn-line label px-5 py-3 disabled:opacity-40">
              Share link
            </button>
            <button type="button" onClick={() => window.print()} disabled={!cols.length} className="btn-line label px-5 py-3 disabled:opacity-40">
              Print / PDF
            </button>
            <button type="button" onClick={save} disabled={!cols.length} className="btn-gold label px-6 py-3 disabled:opacity-40">
              {session ? (savedId ? "Save changes" : "Save") : "Sign in to save"}
            </button>
          </div>
        </div>
        {/* Printed copies say what the numbers are based on */}
        <div className="hidden text-xs leading-relaxed print:block">
          <p suppressHydrationWarning>
            {`Printed ${new Date().toLocaleDateString("en-CA")} from Fairdrive — ${typeof window !== "undefined" ? window.location.host : ""}. Estimates only, not financial advice.`}
          </p>
          <p>
            Your driving: {Math.round(shared.kmMode === "yearly" ? shared.kmPerYear : shared.kmPerDay * shared.daysPerWeek * 52).toLocaleString("en-CA")} km a
            year, {Math.round(shared.cityShare * 100)}% city, {shared.years} years, {shared.winterMonths} winter months, home charging{" "}
            {shared.homeCharging ? `yes (${Math.round(shared.homeChargeShare * 100)}% at home)` : "no"}. Gas ${shared.gasRegular.toFixed(2)}/L regular, $
            {shared.gasPremium.toFixed(2)}/L premium; electricity ${shared.electricityHome.toFixed(3)}/kWh home, ${shared.electricityPublic.toFixed(2)}/kWh
            public; parking ${shared.parkingPerMonth}/month. Cash purchase price {shared.includeCashPrice ? "included" : "not included"}.
          </p>
        </div>
        <p role="status" aria-live="polite" className="no-print mt-2 min-h-5 text-sm text-accent">
          {message}
        </p>
      </div>

      {loading && <p className="mx-auto max-w-7xl px-4 text-sm text-muted sm:px-6">Loading vehicles…</p>}

      {lostColumns && (
        <div className="no-print mx-auto max-w-7xl px-4 pb-3 sm:px-6" role="alert">
          <div className="flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 rounded-sm border border-accent/40 bg-accent-soft px-5 py-4 text-[15px]">
            <span>We couldn&apos;t find one of these cars. Remove it or pick it again.</span>
            <button type="button" onClick={() => removeLost(false)} className="btn-line min-h-11 px-4 py-2 text-fg">
              Remove it
            </button>
            <button type="button" onClick={() => removeLost(true)} className="btn-line min-h-11 px-4 py-2 text-fg">
              Pick it again
            </button>
          </div>
        </div>
      )}

      {previous && (
        <div className="no-print mx-auto max-w-7xl px-4 pb-3 sm:px-6" role="status">
          <div className="flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-2 rounded-sm border border-accent/40 bg-accent-soft px-5 py-4 text-[15px]">
            <span>
              This is an example or a comparison someone shared. <strong className="font-medium">Your own comparison ({previous.columns.length}{" "}
              {previous.columns.length === 1 ? "car" : "cars"}) is still saved.</strong>
            </span>
            <button type="button" onClick={restorePrevious} className="btn-line min-h-11 px-4 py-2 text-fg">
              Go back to mine
            </button>
            <button type="button" onClick={() => setPrevious(null)} className="min-h-11 px-2 text-sm text-muted underline">
              Keep this one
            </button>
          </div>
        </div>
      )}

      {/* Asked as soon as an electric or plug-in car is in the comparison. Nothing is assumed until it is answered. */}
      {needCharging && (
        <div className="no-print mx-auto max-w-7xl px-4 pb-4 pt-2 sm:px-6">
          <div className="max-w-4xl rounded-sm border border-accent bg-accent-soft px-5 py-5" role="group" aria-labelledby="charge-q">
            <p className="label text-accent">One more question</p>
            <p id="charge-q" className="title mt-2 text-xl sm:text-2xl">
              Can you charge at home?
            </p>
            <p className="mt-2 text-[15px] leading-snug text-fg">
              Charging at home costs much less than public fast charging. We won&rsquo;t guess, because it can change an electric car&rsquo;s cost by thousands of
              dollars. Electric cars show no total until you answer.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {CHARGING.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => applyAnswers(o.homeCharging ? { homeCharging: true, homeChargeShare: o.homeChargeShare } : { homeCharging: false })}
                  className="btn-line min-h-11 px-5 py-2.5 text-left text-[15px] text-fg"
                >
                  <span className="block font-medium">{o.label}</span>
                  <span className="block text-xs text-muted">{o.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* The answer first (two or more cars): the verdict card, and the sliders that could change it */}
      {pair && verdictText && sure && lowest ? (
        <div className="mx-auto grid max-w-7xl items-start gap-6 px-4 pb-6 pt-2 sm:px-6 lg:grid-cols-2">
          <Verdict cols={cols} names={short} fullNames={fullNames} text={verdictText} confidence={sure.level} why={sure.why} lowest={lowest} years={shared.years} />
          <TryChanging
            cols={cols}
            names={short}
            shared={shared}
            defaults={defaults}
            basis={basis}
            pair={pair}
            setDistance={setDistance}
            setGas={setGas}
            setRates={setRates}
            setDownPayment={setDownPayment}
            onReset={resetSliders}
            footnote={
              // Each car is costed as if it did all the driving, which is not how a two-car household works
              hasPlugIn && cols.some((c) => c.v.fuelType !== "ev" && c.v.fuelType !== "phev") ? (
                <>
                  Two cars at home? Each car here is costed as if it did all your driving. If the electric car would do the city trips and another car the road
                  trips, enter only the kilometres each would really drive.
                </>
              ) : undefined
            }
          />
        </div>
      ) : (
        summary && (
          <div className="mx-auto max-w-7xl px-4 pb-4 pt-2 sm:px-6">
            <p aria-live="polite" className="max-w-4xl border-l border-accent pl-5 prose-serif text-xl leading-snug sm:pl-6 sm:text-2xl">
              {summary}
            </p>
          </div>
        )
      )}

      {/* Fine-tune: the driving answers and shared prices, at the top so changes are easy to find */}
      <SharedPanel shared={shared} changed={state.shared} set={setShared} reset={resetShared} open={fineTune} setOpen={setFineTune} summary={drivingLine} />
      </div>

      {/* Where the money goes, then the cost over time, right under the answer and the settings */}
      {cols.length > 0 && !needCharging && <MoneyChart cars={money} years={shared.years} />}
      {cols.length > 1 && !needCharging && <CostChart names={names} labels={short} cumulative={cols.map((c) => c.result.cumulative)} />}


      <CompareGrid
        cols={cols}
        shared={shared}
        lowest={lowest}
        onAdd={() => setAdding(true)}
        monthly={monthly}
        setMonthly={setMonthly}
        controls={
          // Cash prices are counted by default. The switch only appears on older links that left them out,
          // so those can be put on the same footing as the other cars.
          shared.includeCashPrice ? undefined : (
            <Toggle checked={shared.includeCashPrice} onChange={(v) => setShared("includeCashPrice", v)} label="Include purchase price for cash" />
          )
        }
      />

      {/* Next steps: questions to take to the dealer, and a printable summary */}
      {questions.length > 0 && (
        <section aria-labelledby="dealer-title" className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
          <div className="rounded-sm bg-soft p-5 sm:p-7">
            <h2 id="dealer-title" className="title text-2xl">
              Questions to ask the dealer
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-snug">
              {questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ol>
            <div className="no-print mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={() => window.print()} className="btn-gold label min-h-11 px-5 py-3">
                Download summary (PDF)
              </button>
              <button type="button" onClick={copyLink} className="btn-line label min-h-11 px-5 py-3">
                Share link
              </button>
            </div>
            <p className="no-print mt-2 text-xs text-muted">Choose &ldquo;Save as PDF&rdquo; in the print window.</p>
          </div>
        </section>
      )}

      <p className="mx-auto max-w-7xl px-4 pt-8 text-xs text-muted sm:px-6">
        How every number is worked out: <Link href="/how-we-calculate" className="text-accent underline underline-offset-2">How we calculate</Link>.
      </p>

      {removed && (
        <div className="no-print fixed inset-x-0 bottom-4 z-50 flex justify-center px-4" role="status" aria-live="polite">
          <div className="flex items-center gap-4 rounded-sm bg-fg px-5 py-3 text-[15px] text-white shadow-[0_20px_60px_rgba(34,31,28,0.35)]">
            <span>Removed the {removed.name}.</span>
            <button type="button" onClick={undoRemove} className="min-h-11 rounded-sm border border-white/60 px-4 py-2 font-medium">
              Undo
            </button>
          </div>
        </div>
      )}

      <AddVehicle open={adding} onClose={() => setAdding(false)} onAdd={addVehicle} initialQuery={startQuery} budget={state.answers?.budget} />
      <Questionnaire
        open={asking}
        onClose={closeQuestions}
        shared={shared}
        changed={state.shared}
        region={state.answers?.region}
        budget={state.answers?.budget}
        askCharging={hasPlugIn}
        apply={applyAnswers}
      />
    </div>
  );
}

function decodeStateObject(s: unknown): ComparisonState {
  const st = s as ComparisonState;
  return st && st.v === 1 && Array.isArray(st.columns) ? { v: 1, shared: st.shared ?? {}, columns: st.columns.slice(0, MAX_COLUMNS), ...(st.answers ? { answers: st.answers } : {}) } : emptyState();
}
