"use client";
// "Add vehicle" dialog: type-ahead search, or Year → Make → Model → Version, then Loan / Lease / Cash / I own it.
import { useEffect, useRef, useState } from "react";
import type { Payment } from "@/lib/calc";
import { money } from "@/lib/format";
import { displayModel, specLine } from "@/lib/names";
import type { Vehicle } from "@/lib/vehicle-types";

interface Hit {
  id: string;
  year: number;
  make: string;
  family: string;
  model: string;
  version: string;
  fuelType: string;
  msrp: number;
  price?: number; // today's price: MSRP if new, estimated used price if older
  used?: boolean;
}


export function AddVehicle({
  open,
  onClose,
  onAdd,
  initialPayment = "loan",
  initialQuery = "",
  budget,
}: {
  budget?: number | null; // from the optional onboarding question; pre-fills the price limit
  initialQuery?: string; // typed on the home page
  open: boolean;
  onClose: () => void;
  onAdd: (vehicleId: string, payment: Payment, owned?: boolean) => void;
  initialPayment?: Payment;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(initialQuery);
  const [hits, setHits] = useState<Hit[]>([]);
  const [total, setTotal] = useState(0); // how many vehicles match in all
  const [corrected, setCorrected] = useState<string[]>([]); // words read differently from how they were typed
  const [shown, setShown] = useState(30); // "Show more" raises this
  const [searching, setSearching] = useState(false);
  const [years, setYears] = useState<number[]>([]);
  const [showOld, setShowOld] = useState(false);
  const [year, setYear] = useState<number | "">("");
  const [makes, setMakes] = useState<string[]>([]);
  const [make, setMake] = useState("");
  const [families, setFamilies] = useState<string[]>([]);
  const [family, setFamily] = useState("");
  const [versions, setVersions] = useState<Hit[]>([]);
  const [picked, setPicked] = useState<Hit | null>(null);
  // Nothing is chosen for the person: how they pay changes the answer by thousands, so they pick it themselves
  const [payment, setPayment] = useState<Payment | null>(null);
  const [owned, setOwned] = useState(false); // "I already own it" (added as cash, with today's value instead of a purchase)
  const [max, setMax] = useState(budget ? String(budget) : "");
  useEffect(() => setMax(budget ? String(budget) : ""), [budget]);
  const maxNum = Number(max.replace(/[^0-9]/g, "")) || 0;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // showModal() puts the cursor on the first button (Close); typing should go straight into the search box
      searchRef.current?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  // A model year no longer sold new can't be leased, so that choice is cleared if it was made for another car
  const pick = (h: Hit | null) => {
    setPicked(h);
    if (h?.used && payment === "lease") setPayment(null);
  };

  useEffect(() => {
    if (!open || years.length) return;
    fetch("/api/vehicles/options").then((r) => r.json()).then((d) => setYears(d.years ?? []));
  }, [open, years.length]);

  // Type-ahead search (waits 200 ms after typing stops)
  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      setTotal(0);
      setCorrected([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      fetch(`/api/vehicles/search?q=${encodeURIComponent(q)}&limit=${shown}${maxNum ? `&max=${maxNum}` : ""}`)
        .then((r) => r.json())
        .then((d) => {
          setHits(d.results ?? []);
          setTotal(d.total ?? d.results?.length ?? 0);
          setCorrected(d.corrected ?? []);
        })
        .finally(() => setSearching(false));
    }, 200);
    return () => clearTimeout(t);
  }, [q, maxNum, shown]);

  // Two results can share a name and differ only in engine or fuel; those get the difference added to the name
  const nameOf = (h: Hit) => `${h.year} ${h.make} ${displayModel(h.model, h.make)}`;
  const repeated = new Set(hits.map(nameOf).filter((n, i, all) => all.indexOf(n) !== i));

  const chooseYear = (y: number | "") => {
    setYear(y);
    setMake("");
    setFamily("");
    setMakes([]);
    setFamilies([]);
    setVersions([]);
    setPicked(null);
    if (y) fetch(`/api/vehicles/options?year=${y}`).then((r) => r.json()).then((d) => setMakes(d.makes ?? []));
  };
  const chooseMake = (m: string) => {
    setMake(m);
    setFamily("");
    setFamilies([]);
    setVersions([]);
    setPicked(null);
    if (m) fetch(`/api/vehicles/options?year=${year}&make=${encodeURIComponent(m)}`).then((r) => r.json()).then((d) => setFamilies(d.families ?? []));
  };
  const chooseFamily = (f: string) => {
    setFamily(f);
    setVersions([]);
    setPicked(null);
    if (f)
      fetch(`/api/vehicles/options?year=${year}&make=${encodeURIComponent(make)}&family=${encodeURIComponent(f)}`)
        .then((r) => r.json())
        .then((d) => {
          setVersions(d.versions ?? []);
          if (d.versions?.length === 1) pick(d.versions[0]);
        });
  };

  const close = () => {
    onClose();
  };
  const add = () => {
    if (!picked || (!payment && !owned)) return;
    onAdd(picked.id, owned ? "cash" : (payment ?? initialPayment), owned);
    setQ("");
    setHits([]);
    setPicked(null);
    setOwned(false);
    setPayment(null);
    setShown(30);
  };

  const shownYears = showOld ? years : years.filter((y) => y >= 2015);

  return (
    <dialog
      ref={ref}
      onClose={close}
      onCancel={close}
      aria-labelledby="add-vehicle-title"
      className="m-auto w-[min(720px,calc(100vw-2rem))] max-h-[90vh] rounded-sm border border-line-strong bg-panel p-0 text-fg shadow-[0_40px_120px_rgba(34,31,28,0.25)] backdrop:bg-black/40 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] flex-col">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 id="add-vehicle-title" className="title text-2xl">
            Add a vehicle
          </h2>
          <button type="button" onClick={close} aria-label="Close" className="rounded-full p-2 text-2xl leading-none hover:bg-soft">
            ×
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          <label htmlFor="vehicle-search" className="text-sm font-semibold">
            Search
          </label>
          <input
            id="vehicle-search"
            ref={searchRef}
            autoFocus
            type="search"
            placeholder='Try "civic", "f-150", "minivan" or "used suv under 30000"'
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setShown(30);
            }}
            className="mt-2 w-full rounded-lg border border-line px-4 py-3 text-base outline-none focus:border-accent"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="vehicle-max" className="font-semibold">
              Price limit <span className="font-normal text-muted">(optional)</span>
            </label>
            <span className="flex items-center rounded-lg border border-line px-3 focus-within:border-accent">
              <span className="text-muted">Up to $</span>
              <input
                id="vehicle-max"
                inputMode="numeric"
                placeholder="any"
                value={maxNum ? maxNum.toLocaleString("en-CA") : ""}
                onChange={(e) => setMax(e.target.value)}
                className="w-24 bg-transparent py-2 pl-1 outline-none"
              />
            </span>
            {maxNum > 0 && (
              <button type="button" onClick={() => setMax("")} className="text-xs text-muted underline">
                Clear
              </button>
            )}
            <span className="w-full text-xs text-muted">Uses today&apos;s price: the MSRP for new cars, our used-price estimate for older years.</span>
          </div>
          {q.trim().length >= 2 && hits.length > 0 && (
            <p className="mt-3 text-sm text-muted" aria-live="polite">
              {corrected.length > 0 && (
                <>
                  Showing cars for <strong className="font-medium text-fg">{corrected.join(", ")}</strong>.{" "}
                </>
              )}
              {total === 1 ? "1 car matches." : `${total.toLocaleString("en-CA")} cars match, the most common first.`}
            </p>
          )}
          {q.trim().length >= 2 && (
            <ul className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-line" aria-live="polite">
              {searching && hits.length === 0 && <li className="px-4 py-3 text-sm text-muted">Searching…</li>}
              {!searching && hits.length === 0 && (
                <li className="px-4 py-3 text-sm text-muted">
                  {maxNum
                    ? `We couldn't find that car up to ${money(maxNum)}. Check the spelling, raise the limit, or pick the year, make and model from the lists below.`
                    : "We couldn't find that car. Check the spelling, try just the model name (like “Civic”), or pick the year, make and model from the lists below."}
                </li>
              )}
              {hits.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => pick(h)}
                    className={`flex w-full items-baseline justify-between gap-3 border-b border-line px-4 py-2.5 text-left text-sm last:border-0 hover:bg-soft ${picked?.id === h.id ? "bg-accent-soft" : ""}`}
                  >
                    <span>
                      <span className="font-medium">
                        {nameOf(h)}
                        {repeated.has(nameOf(h)) && <span className="font-normal text-muted"> · {specLine(h as Pick<Vehicle, "fuelType" | "version">).split(" · ").slice(0, 2).join(", ")}</span>}
                      </span>
                      <span className="block text-xs text-muted">{specLine(h as Pick<Vehicle, "fuelType" | "version">)}</span>
                    </span>
                    <span className="whitespace-nowrap text-xs text-muted">
                      {money(h.price ?? h.msrp)}
                      {h.used && <span className="block text-right">used, est.</span>}
                    </span>
                  </button>
                </li>
              ))}
              {hits.length < total && (
                <li>
                  <button type="button" onClick={() => setShown(shown + 30)} className="min-h-11 w-full px-4 py-3 text-left text-sm font-medium text-accent underline underline-offset-2 hover:bg-soft">
                    Show {Math.min(30, total - hits.length)} more ({(total - hits.length).toLocaleString("en-CA")} not shown)
                  </button>
                </li>
              )}
            </ul>
          )}

          <p className="my-5 text-center text-xs uppercase tracking-widest text-muted">or choose step by step</p>

          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="1. Year" value={year} onChange={(v) => (v === "__old" ? setShowOld(true) : chooseYear(v ? Number(v) : ""))}>
              <option value="">Choose a year</option>
              {shownYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
              {!showOld && <option value="__old">Show 2010–2014…</option>}
            </Select>
            <Select label="2. Make" value={make} onChange={chooseMake} disabled={!makes.length}>
              <option value="">Choose a make</option>
              {makes.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
            <Select label="3. Model" value={family} onChange={chooseFamily} disabled={!families.length}>
              <option value="">Choose a model</option>
              {families.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
            <Select
              label="4. Version"
              value={picked && versions.some((v) => v.id === picked.id) ? picked.id : ""}
              onChange={(id) => pick(versions.find((v) => v.id === id) ?? null)}
              disabled={!versions.length}
            >
              <option value="">Choose a version</option>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {displayModel(v.model, v.make)} · {specLine(v as Pick<Vehicle, "fuelType" | "version">)} — {money(v.price ?? v.msrp)}
                  {v.used ? " used, est." : ""}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="border-t border-line bg-soft px-6 py-4">
          {picked ? (
            <p className="mb-3 text-sm">
              <span className="font-semibold">
                {picked.year} {picked.make} {displayModel(picked.model, picked.make)}
              </span>
              <span className="block text-xs text-muted">{specLine(picked as Pick<Vehicle, "fuelType" | "version">)}</span>
              <span className="block text-xs text-muted">
                {picked.used ? `About ${money(picked.price ?? picked.msrp)} used today (our estimate)` : `${money(picked.price ?? picked.msrp)} new`}, before fees and GST.
                {picked.used ? ` A ${picked.year} model is sold used, so it can't be leased.` : ""}
              </span>
            </p>
          ) : (
            <p className="mb-3 text-sm text-muted">Pick a vehicle above.</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <fieldset className="flex flex-wrap items-center gap-2">
              <legend className="mb-2 text-sm font-semibold">How will you pay?</legend>
              {(["loan", "lease", "cash"] as const)
                .filter((p) => p !== "lease" || !picked?.used)
                .map((p) => (
                  <label
                    key={p}
                    className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 py-1.5 text-sm capitalize ${payment === p && !owned ? "border-accent bg-accent text-on-accent" : "border-line bg-panel"}`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={p}
                      checked={payment === p && !owned}
                      onChange={() => {
                        setPayment(p);
                        setOwned(false);
                      }}
                      className="sr-only"
                    />
                    {p}
                  </label>
                ))}
              <label className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 py-1.5 text-sm ${owned ? "border-accent bg-accent text-on-accent" : "border-line bg-panel"}`}>
                <input
                  type="radio"
                  name="payment"
                  value="owned"
                  checked={owned}
                  onChange={() => {
                    setOwned(true);
                  }}
                  className="sr-only"
                />
                I already own it
              </label>
            </fieldset>
            <button
              type="button"
              disabled={!picked || (!payment && !owned)}
              onClick={add}
              className="rounded-full bg-accent px-6 py-2.5 text-sm font-medium text-on-accent disabled:cursor-not-allowed disabled:opacity-40"
            >
              {picked && !payment && !owned ? "Choose how you will pay" : "Add to comparison"}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function Select({
  label,
  value,
  onChange,
  disabled,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const id = label.replace(/\W+/g, "-");
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-line bg-panel px-3 py-2.5 text-sm disabled:opacity-40"
      >
        {children}
      </select>
    </div>
  );
}
