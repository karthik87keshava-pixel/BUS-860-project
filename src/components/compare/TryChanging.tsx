"use client";
// "Try changing": sliders for the numbers most likely to change the answer. Each one edits the same input as the
// boxes in the breakdown (so the share link and the table follow), and says where the answer would flip.
import { useDeferredValue, useMemo } from "react";
import { breakEvenKm } from "@/lib/breakeven";
import { resolveColumn, type SharedInputs } from "@/lib/calc";
import { distance, money } from "@/lib/format";
import { useUnits } from "@/lib/units";
import { costOf, findTip, resaleRange, resaleShare, resaleTieShare, resultWith, yearlyForShare, type Basis, type WhatIfCar } from "@/lib/whatif";
import type { Col } from "./CompareGrid";

const KM_MIN = 2000;
const KM_MAX = 60000;
const GAS_STEP = 0.05;
const GAS_RANGE = 0.4;
const APR_MAX = 0.12;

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
  setLoanRate,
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
  setLoanRate: (apr: number) => void;
  onReset: () => void;
  footnote?: React.ReactNode;
}) {
  const { units } = useUnits();
  // The tipping points re-run the calculation many times; they follow just after the slider moves, so dragging stays smooth
  const later = useDeferredValue({ cols, shared });
  const W = cols[pair.winner];
  const R = cols[pair.rival];
  const win = names[pair.winner];
  const riv = names[pair.rival];
  const kmYear = Math.round(shared.kmMode === "yearly" ? shared.kmPerYear : shared.kmPerDay * shared.daysPerWeek * 52);
  const usesGas = cols.some((c) => c.v.fuelType !== "ev");
  const loans = cols.filter((c) => c.inputs.payment === "loan");
  const gasOffset = shared.gasRegular - defaults.gasRegular;

  // Where each slider would flip the answer. Each re-runs the existing calculation with that one input changed.
  const tips = useMemo(() => {
    const { cols, shared } = later;
    const W = cols[pair.winner];
    const R = cols[pair.rival];
    const loans = cols.filter((c) => c.inputs.payment === "loan");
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
    const withApr = (c: Col, a: number) => (c.inputs.payment === "loan" ? { ...c.overrides, apr: a } : c.overrides);
    const apr = loans.length ? findTip((a) => cost(R, shared, withApr(R, a)) - cost(W, shared, withApr(W, a)), 0, APR_MAX, 0.0005) : null;
    const aprHigher = apr !== null && cost(R, shared, withApr(R, APR_MAX)) < cost(W, shared, withApr(W, APR_MAX));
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
    tips.gas !== null ? `The ${riv} wins if regular gas is ${tips.gasHigher ? "above" : "below"} $${tips.gas.toFixed(2)} a litre.` : stays;
  const aprNote = tips.apr !== null ? `The ${riv} wins if the loan rate is ${tips.aprHigher ? "above" : "below"} ${(tips.apr * 100).toFixed(2)}%.` : stays;
  const aprNow = loans.length ? loans[0].inputs.apr : 0;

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
      <p className="mt-1 text-sm text-muted">Drag a slider and every number on the page updates. Your distance stays as you answered when you reset.</p>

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
        {usesGas && (
          <Slider
            label="Gas price (regular and premium)"
            value={`$${shared.gasRegular.toFixed(2)}/L regular${Math.abs(gasOffset) >= 0.005 ? ` (${gasOffset > 0 ? "+" : "−"}$${Math.abs(gasOffset).toFixed(2)})` : ""}`}
            min={-GAS_RANGE}
            max={GAS_RANGE}
            step={GAS_STEP}
            at={Math.min(GAS_RANGE, Math.max(-GAS_RANGE, Math.round(gasOffset / GAS_STEP) * GAS_STEP))}
            onChange={setGas}
            ends={[`−$${GAS_RANGE.toFixed(2)}/L`, `+$${GAS_RANGE.toFixed(2)}/L`]}
            note={gasNote}
          />
        )}
        {cols.map((c, i) => {
          const r = perCar.length === cols.length ? perCar[i].resale : null;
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
              label={`${names[i]}: resale after ${shared.years} year${shared.years > 1 ? "s" : ""}`}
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
        {cols.map((c, i) => {
          if (perCar.length !== cols.length) return null;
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
              label={`${names[i]}: insurance a year`}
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
        {loans.length > 0 && (
          <Slider
            label="Loan rate"
            value={`${(aprNow * 100).toFixed(2)}%`}
            min={0}
            max={APR_MAX}
            step={0.0025}
            at={Math.min(APR_MAX, Math.max(0, aprNow))}
            onChange={setLoanRate}
            ends={["0%", `${APR_MAX * 100}%`]}
            note={aprNote}
          />
        )}
      </div>
      {footnote && <p className="mt-4 border-t border-line pt-4 text-sm leading-snug text-muted">{footnote}</p>}
    </section>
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
