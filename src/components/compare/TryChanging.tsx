"use client";
// "Try changing": sliders for the numbers most likely to change the answer. Each one edits the same input as the
// boxes in the breakdown (so the share link and the table follow), and says where the answer would flip.
import { useDeferredValue, useMemo, useState } from "react";
import { breakEvenKm } from "@/lib/breakeven";
import { resolveColumn, type SharedInputs } from "@/lib/calc";
import { distance, money } from "@/lib/format";
import { useUnits } from "@/lib/units";
import { gasFromTyped } from "@/lib/units-guard";
import { costOf, findTip, resaleRange, resaleShare, resaleTieShare, resultWith, yearlyForShare, type Basis, type WhatIfCar } from "@/lib/whatif";
import type { Col } from "./CompareGrid";
import { NumberField } from "./controls";

const KM_MIN = 2000;
const KM_MAX = 60000;
const GAS_STEP = 0.05;
const GAS_RANGE = 0.4;
const RATE_DOWN = -0.04; // the interest-rate slider moves every rate from 4 points lower...
const RATE_UP = 0.05; // ...to 5 points higher than our estimates (never below 0%)
const RATE_STEP = 0.0025;

const car = (c: Col): WhatIfCar => ({ v: c.v, payment: c.inputs.payment, overrides: c.overrides });
const pctText = (x: number) => `${Math.round(x * 100)}%`;
const n0 = (x: number) => Math.round(x).toLocaleString("en-CA");

export function TryChanging({
  cols,
  names,
  shared,
  defaults,
  basis,
  pair,
  setDistance,
  setGas,
  setElectricity,
  setRates,
  setDownPayment,
  onReset,
  footnote,
}: {
  cols: Col[];
  names: string[];
  shared: SharedInputs;
  defaults: SharedInputs; // the pre-filled values, before anything was changed
  basis: Basis;
  pair: { winner: number; rival: number };
  setDistance: (kmYear: number) => void;
  setGas: (offset: number) => void;
  setElectricity: (dollarsPerKwh: number | null) => void;
  setRates: (rates: (number | null)[]) => void;
  setDownPayment: (amount: number | null) => void;
  onReset: () => void;
  footnote?: React.ReactNode;
}) {
  const { units } = useUnits();
  const [gasTypedNote, setGasNote] = useState<string | null>(null);
  const [elecTypedNote, setElecNote] = useState<string | null>(null);
  // The tipping points re-run the calculation many times; they follow just after the slider moves, so dragging stays smooth
  const later = useDeferredValue({ cols, shared });
  const W = cols[pair.winner];
  const R = cols[pair.rival];
  const win = names[pair.winner];
  const riv = names[pair.rival];
  const kmYear = Math.round(shared.kmMode === "yearly" ? shared.kmPerYear : shared.kmPerDay * shared.daysPerWeek * 52);
  const usesGas = cols.some((c) => c.v.fuelType !== "ev");
  const gasOffset = shared.gasRegular - defaults.gasRegular;

  // Where each slider would flip the answer. Each re-runs the existing calculation with that one input changed.
  const tips = useMemo(() => {
    const { cols, shared } = later;
    const W = cols[pair.winner];
    const R = cols[pair.rival];
    const cost = (c: Col, s: SharedInputs, ov = c.overrides) => costOf(resultWith(car(c), s, ov), basis);
    const km = breakEvenKm(car(W), car(R), shared);
    const gas = usesGas
      ? findTip(
          (p) => {
            const s = { ...shared, gasRegular: p, gasPremium: p + (defaults.gasPremium - defaults.gasRegular) };
            return cost(R, s) - cost(W, s);
          },
          defaults.gasRegular - GAS_RANGE,
          defaults.gasRegular + GAS_RANGE,
          0.002,
        )
      : null;
    const gasHigher = gas !== null && cost(R, { ...shared, gasRegular: defaults.gasRegular + GAS_RANGE, gasPremium: defaults.gasPremium + GAS_RANGE }) < cost(W, { ...shared, gasRegular: defaults.gasRegular + GAS_RANGE, gasPremium: defaults.gasPremium + GAS_RANGE });
    const base = rateBases(cols, shared);
    const withRate = (i: number, off: number) => rateOverrides(cols[i], base[i], off);
    const financed = base.some((b) => b !== null);
    const apr = financed
      ? findTip((o) => cost(R, shared, withRate(pair.rival, o)) - cost(W, shared, withRate(pair.winner, o)), RATE_DOWN, RATE_UP, 0.0005)
      : null;
    const aprHigher = apr !== null && cost(R, shared, withRate(pair.rival, RATE_UP)) < cost(W, shared, withRate(pair.winner, RATE_UP));
    return { km, gas, gasHigher, apr, aprHigher };
  }, [later, basis, pair.winner, pair.rival, usesGas, defaults]);

  // Per-car sliders: insurance (50% to 200% of our estimate) and resale (share of the price kept at the end)
  const perCar = useMemo(() => {
    const { cols, shared } = later;
    const W = cols[pair.winner];
    const R = cols[pair.rival];
    return cols.map((c, i) => {
        const { insurancePerYear: _drop, ...noIns } = c.overrides;
        void _drop;
        const insBase = resolveColumn(c.v, shared, c.inputs.payment, noIns).insurancePerYear;
        const other = i === pair.winner ? R : W;
        const g = (ins: number) => {
          const mine = costOf(resultWith(car(c), shared, { ...c.overrides, insurancePerYear: ins }), basis);
          const theirs = costOf(other.result, basis);
          return i === pair.winner ? theirs - mine : mine - theirs; // > 0: the current winner is still cheaper
        };
        const insTip = insBase > 0 ? findTip(g, insBase * 0.5, insBase * 2, 5) : null;
        const share = basis === "net" ? resaleShare(c.result, c.inputs.price) : null;
        let resale: { share: number; lo: number; hi: number; tie: number } | null = null;
        if (share !== null) {
          const [a, b] = resaleRange(car(c), shared, c.inputs.price);
          const lo = Math.max(0.2, Math.ceil(a * 20) / 20);
          const hi = Math.min(0.9, Math.floor(b * 20) / 20);
          if (hi > lo) resale = { share, lo, hi, tie: resaleTieShare(c.result, other.result, c.inputs.price) };
        }
        return { insBase, insTip, resale };
      });
  }, [later, basis, pair.winner, pair.rival]);

  const stays = `The ${win} stays cheaper across this whole range.`;
  const kmNote = tips.km
    ? `The ${riv} wins if you drive ${tips.km.rivalWinsAbove ? "more" : "less"} than ${distance(tips.km.km, units)} a year.`
    : `The ${win} stays cheaper anywhere from ${distance(1000, units)} to ${distance(100000, units)} a year.`;
  const gasNote =
    tips.gas !== null
      ? `The ${riv} wins if regular gas is ${tips.gasHigher ? "above" : "below"} $${tips.gas.toFixed(2)} a litre.`
      : `The ${win} stays cheaper with regular gas anywhere from $${(defaults.gasRegular - GAS_RANGE).toFixed(2)} to $${(defaults.gasRegular + GAS_RANGE).toFixed(2)} a litre.`;
  // Interest rate: one slider for every loan and lease, as a shift from our estimates
  const bases = rateBases(cols, shared);
  const firstFin = bases.findIndex((b) => b !== null);
  const rateNow = (i: number) => (cols[i].inputs.payment === "loan" ? cols[i].inputs.apr : cols[i].inputs.leaseRate);
  const rateOffset = firstFin >= 0 ? rateNow(firstFin) - (bases[firstFin] as number) : 0;
  const kinds = [...new Set(cols.filter((c, i) => bases[i] !== null).map((c) => c.inputs.payment))];
  const pct2 = (x: number) => `${(x * 100).toFixed(2)}%`;
  const rateValue = kinds
    .map((k) => {
      const i = cols.findIndex((c, j) => bases[j] !== null && c.inputs.payment === k);
      return kinds.length === 2 ? `${pct2(rateNow(i))} ${k}` : pct2(rateNow(i));
    })
    .join(", ");
  const rateLabel = kinds.length === 2 ? "Interest rate (loan and lease)" : kinds[0] === "lease" ? "Lease rate" : "Loan rate";
  const aprNote =
    tips.apr === null
      ? stays
      : kinds.length === 1
        ? `The ${riv} wins if the ${kinds[0]} rate is ${tips.aprHigher ? "above" : "below"} ${pct2(Math.max(0, (bases[firstFin] as number) + tips.apr))}.`
        : `The ${riv} wins if rates go ${tips.apr > 0 ? "up" : "down"} by more than ${Math.abs(tips.apr * 100).toFixed(2)} points.`;
  const setRateOffset = (off: number) => setRates(bases.map((b) => (b === null ? null : Math.max(0, b + off))));

  // Insurance and resale: one slider per car, folded away under a heading
  const ready = perCar.length === cols.length;
  const insFlips = ready && perCar.some((p) => p.insTip !== null);
  const resaleRows = ready ? cols.map((c, i) => ({ c, i, r: perCar[i].resale })).filter((x) => x.r) : [];
  const resaleFlips = resaleRows.some(({ r }) => r && r.tie >= r.lo && r.tie <= r.hi);
  // Down payment: one amount for every loan and lease (owner's request, 2026-12-10)
  const financedCols = cols.map((c, i) => ({ c, i })).filter(({ c }) => c.inputs.payment === "loan" || c.inputs.payment === "lease");
  const downs = financedCols.map(({ c }) => c.inputs.downPayment);
  const sameDown = downs.every((d) => d === downs[0]);
  const downTyped = financedCols.length > 0 && sameDown && financedCols.every(({ c }) => "downPayment" in c.overrides);
  const downNote = !financedCols.length
    ? "Every car here is paid in cash, so there's no down payment."
    : downTyped
      ? `Used for every loan and lease.${financedCols.length < cols.length ? " Cars paid in cash are paid in full." : ""}`
      : sameDown && financedCols.every(({ c }) => c.inputs.payment === "lease")
        ? "Our default for a lease is nothing down. Type an amount to use it for every car."
        : `Our default: 10% of the price on a loan, nothing down on a lease (now ${financedCols.map(({ c, i }) => `${names[i]} ${money(c.inputs.downPayment)}`).join(", ")}). Type an amount to use it for every loan and lease.`;
  const flipHint = (flips: boolean) => (flips ? "Can change the answer. Open to see where." : "Doesn't change the answer in this range.");

  return (
    <section aria-labelledby="try-title" className="no-print rounded-sm border border-line-strong bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="try-title" className="label text-accent">
          Try changing
        </h2>
        <button type="button" onClick={onReset} className="min-h-9 text-xs text-muted underline underline-offset-2 hover:text-fg">
          Reset to defaults
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">Drag a slider or type a price, and every number on the page updates. Your distance stays as you answered when you reset.</p>

      <div className="mt-4 border-b border-line pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="font-semibold">Down payment</span>
          {financedCols.length > 0 && (
            <NumberField
              label="Down payment for every loan and lease"
              value={downs[0]}
              changed={downTyped}
              onChange={(x) => setDownPayment(x)}
              onReset={() => setDownPayment(null)}
              prefix="$"
              min={0}
              max={Math.max(0, Math.min(...financedCols.map(({ c }) => Math.round(c.inputs.price))))}
              step={500}
            />
          )}
        </div>
        <p className="mt-1 text-sm leading-snug text-muted">{downNote}</p>
      </div>

      <div className="mt-4">
        <Slider
          label={units === "km" ? "Kilometres a year" : "Miles a year"}
          value={distance(kmYear, units)}
          min={KM_MIN}
          max={KM_MAX}
          step={1000}
          at={Math.min(KM_MAX, Math.max(KM_MIN, kmYear))}
          onChange={setDistance}
          ends={[distance(KM_MIN, units), distance(KM_MAX, units)]}
          note={kmNote}
        />
      </div>
      <div className="mt-4 border-b border-line pb-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <span className="block font-semibold">Gas price</span>
            <NumberField
              label="Gas price, regular, dollars a litre"
              value={shared.gasRegular}
              changed={Math.abs(gasOffset) >= 0.0005}
              onChange={(x) => {
                const r = gasFromTyped(x);
                setGasNote(r.note);
                setGas(r.dollars - defaults.gasRegular);
              }}
              onReset={() => {
                setGasNote(null);
                setGas(0);
              }}
              prefix="$"
              suffix="/L"
              decimals={3}
              min={0}
              max={20}
            />
            {gasTypedNote && <span className="mt-0.5 block text-xs text-accent-strong" role="status">{gasTypedNote}</span>}
          </div>
          <div>
            <span className="block font-semibold">Electricity price</span>
            <NumberField
              label="Home electricity price, dollars a kWh"
              value={shared.electricityHome}
              changed={Math.abs(shared.electricityHome - defaults.electricityHome) >= 0.00005}
              onChange={(x) => {
                // Someone who types 18 means 18¢, not $18 a kWh
                const r = x >= 2 ? { dollars: Math.round(x * 100) / 10000, note: `Read as $${(x / 100).toFixed(3)}/kWh` } : { dollars: x, note: null };
                setElecNote(r.note);
                setElectricity(r.dollars);
              }}
              onReset={() => {
                setElecNote(null);
                setElectricity(null);
              }}
              prefix="$"
              suffix="/kWh"
              decimals={3}
              min={0}
              max={200}
            />
            {elecTypedNote && <span className="mt-0.5 block text-xs text-accent-strong" role="status">{elecTypedNote}</span>}
          </div>
        </div>
        <p className="mt-1 text-sm leading-snug text-muted">
          {usesGas ? gasNote : "No car here uses gas."} Premium gas moves by the same amount. Electricity is the all-in home price
          {cols.some((c) => c.v.fuelType === "ev" || c.v.fuelType === "phev") ? "." : "; no car here plugs in."}
        </p>
      </div>
      <div className="mt-4">
        {firstFin >= 0 && (
          <Slider
            label={rateLabel}
            value={rateValue}
            min={RATE_DOWN}
            max={RATE_UP}
            step={RATE_STEP}
            at={Math.min(RATE_UP, Math.max(RATE_DOWN, Math.round(rateOffset / RATE_STEP) * RATE_STEP))}
            onChange={setRateOffset}
            ends={["4 points lower", "5 points higher"]}
            note={aprNote}
          />
        )}
        {ready && cols.some((c, i) => perCar[i].insBase > 0) && (
          <Group title="Insurance, per car" hint={flipHint(insFlips)}>
            {cols.map((c, i) => {
              const { insBase, insTip } = perCar[i];
              if (!(insBase > 0)) return null;
              const ratio = c.inputs.insurancePerYear / insBase;
              const note =
                insTip === null
                  ? stays
                  : i === pair.winner
                    ? `The ${names[i]} loses its lead if its insurance is above ${money(Math.round(insTip / 10) * 10)} a year.`
                    : `The ${names[i]} wins if its insurance is below ${money(Math.round(insTip / 10) * 10)} a year.`;
              return (
                <Slider
                  key={`ins-${c.key}`}
                  label={`${names[i]}: a year`}
                  value={`${money(c.inputs.insurancePerYear)} (${pctText(ratio)} of our guess)`}
                  min={0.5}
                  max={2}
                  step={0.05}
                  at={Math.min(2, Math.max(0.5, Math.round(ratio * 20) / 20))}
                  onChange={(x) => c.setOverride("insurancePerYear", Math.round((insBase * x) / 10) * 10)}
                  ends={["50%", "200%"]}
                  note={note}
                />
              );
            })}
          </Group>
        )}
        {resaleRows.length > 0 && (
          <Group title={`Resale after ${shared.years} year${shared.years > 1 ? "s" : ""}, per car`} hint={flipHint(resaleFlips)}>
            {resaleRows.map(({ c, i, r }) => {
              if (!r) return null;
              const tieIn = r.tie >= r.lo && r.tie <= r.hi;
              const note =
                i === pair.winner
                  ? tieIn
                    ? `The ${names[i]} loses its lead if it keeps less than ${pctText(r.tie)} of its value.`
                    : stays
                  : tieIn
                    ? `The ${names[i]} wins if it keeps ${pctText(r.tie)} of its value.`
                    : r.tie > r.hi
                      ? `Even at ${pctText(r.hi)}, the ${names[i]} stays more expensive.`
                      : `The ${names[i]} wins anywhere in this range.`;
              return (
                <Slider
                  key={`resale-${c.key}`}
                  label={`${names[i]}: share of price kept`}
                  value={pctText(r.share)}
                  min={r.lo}
                  max={r.hi}
                  step={0.05}
                  at={Math.min(r.hi, Math.max(r.lo, Math.round(r.share * 20) / 20))}
                  onChange={(x) => {
                    const y = yearlyForShare(car(c), shared, c.inputs.price, x);
                    if (y !== null) c.setOverride("retentionYearly", y);
                  }}
                  ends={[pctText(r.lo), pctText(r.hi)]}
                  note={note}
                />
              );
            })}
          </Group>
        )}
      </div>
      {footnote && <p className="mt-4 border-t border-line pt-4 text-sm leading-snug text-muted">{footnote}</p>}
    </section>
  );
}

// The interest rate each financed column would have with no rate typed in (null: paid in cash)
function rateBases(cols: Col[], shared: SharedInputs): (number | null)[] {
  return cols.map((c) => {
    if (c.inputs.payment !== "loan" && c.inputs.payment !== "lease") return null;
    const { apr: _a, leaseRate: _l, ...rest } = c.overrides;
    void _a;
    void _l;
    const r = resolveColumn(c.v, shared, c.inputs.payment, rest);
    return c.inputs.payment === "loan" ? r.apr : r.leaseRate;
  });
}

function rateOverrides(c: Col, base: number | null, off: number) {
  if (base === null) return c.overrides;
  const r = Math.max(0, base + off);
  return c.inputs.payment === "loan" ? { ...c.overrides, apr: r } : { ...c.overrides, leaseRate: r };
}

// A folded heading with a down arrow; the sliders inside show when it is opened
function Group({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-line py-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center gap-3 text-left hover:text-accent">
        <span className="flex-1">
          <span className="block text-sm font-semibold">{title}</span>
          {!open && <span className="block text-xs text-muted">{hint}</span>}
        </span>
        <svg aria-hidden viewBox="0 0 20 20" className={`h-5 w-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      {open && <div className="pl-1">{children}</div>}
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  at,
  onChange,
  ends,
  note,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  at: number;
  onChange: (x: number) => void;
  ends: [string, string];
  note: string;
}) {
  return (
    <div className="border-t border-line py-4 first:border-0 first:pt-0">
      <label className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="font-semibold text-accent">{value}</span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={at}
          onChange={(e) => onChange(Number(e.target.value))}
          className="mt-2 h-11 w-full cursor-pointer accent-[var(--accent)]"
        />
      </label>
      <div className="-mt-2 flex justify-between text-xs text-muted">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
      <p className="mt-1 text-sm leading-snug" aria-live="polite">
        {note}
      </p>
    </div>
  );
}
