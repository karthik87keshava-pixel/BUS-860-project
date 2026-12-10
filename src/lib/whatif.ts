// "Try changing" sliders and the verdict's "How sure is this?" rating.
// Everything here re-runs the existing calculation with one input changed; no cost rule is added or changed.
import { calculateColumn, resolveColumn, type ColumnResult, type Overrides, type Payment, type SharedInputs, type VehicleFacts } from "./calc";
import type { breakEvenKm, resaleBreakEven } from "./breakeven";
import { TOO_CLOSE } from "./summary";

export interface WhatIfCar {
  v: VehicleFacts;
  payment: Payment;
  overrides: Overrides;
}

export type Basis = "net" | "running";

/** The amount that decides "Lowest cost": net cost (after resale), or running costs when a cash price is left out. */
export function costOf(r: ColumnResult, basis: Basis): number {
  return basis === "net" ? r.netCost : r.runningCost;
}

/** One car's result with changed shared inputs and/or changed overrides. */
export function resultWith(c: WhatIfCar, s: SharedInputs, ov: Overrides = c.overrides): ColumnResult {
  return calculateColumn(c.v, s, resolveColumn(c.v, s, c.payment, ov));
}

/** Indexes of the cheapest car and the next cheapest (the pair the verdict compares). */
export function rankPair(results: ColumnResult[], basis: Basis): { winner: number; rival: number } | null {
  if (results.length < 2) return null;
  const order = results.map((r, i) => i).sort((a, b) => costOf(results[a], basis) - costOf(results[b], basis));
  return { winner: order[0], rival: order[1] };
}

/**
 * Where `gap(x)` changes sign between `lo` and `hi` (bisection to within `tol`), or null if it keeps one sign.
 * `gap` > 0 means the current winner is still cheaper.
 */
export function findTip(gap: (x: number) => number, lo: number, hi: number, tol: number): number | null {
  const gLo = gap(lo);
  const gHi = gap(hi);
  if (Math.sign(gLo) === Math.sign(gHi) || gLo === 0 || gHi === 0) return null;
  let a = lo;
  let b = hi;
  for (let i = 0; i < 40 && b - a > tol; i++) {
    const m = (a + b) / 2;
    if (Math.sign(gap(m)) === Math.sign(gLo)) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

/** Share of the price a car sells for at the end (the number the resale slider shows). Null when it has no resale. */
export function resaleShare(r: ColumnResult, price: number): number | null {
  if (r.resaleValue <= 0 || price <= 0 || r.payment === "lease" || r.priceExcluded) return null;
  return r.resaleValue / price;
}

/**
 * The "value kept each later year" that makes the car sell for `share` of its price at the end. Resale rises with
 * that rate, so a bisection finds it. Null when no rate between 50% and 100% a year gets there.
 */
export function yearlyForShare(c: WhatIfCar, s: SharedInputs, price: number, share: number): number | null {
  const at = (y: number) => resultWith(c, s, { ...c.overrides, retentionYearly: y }).resaleValue / price;
  const lo = 0.5;
  const hi = 1;
  if (share < at(lo) - 1e-9 || share > at(hi) + 1e-9) return null;
  let a = lo;
  let b = hi;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (at(m) < share) a = m;
    else b = m;
  }
  return Math.round(((a + b) / 2) * 10000) / 10000;
}

/** The resale shares a car can reach by changing "value kept each later year" (50% to 100% a year). */
export function resaleRange(c: WhatIfCar, s: SharedInputs, price: number): [number, number] {
  const at = (y: number) => resultWith(c, s, { ...c.overrides, retentionYearly: y }).resaleValue / price;
  return [at(0.5), at(1)];
}

/**
 * Resale enters the cost one-for-one, so the share at which `car` ties with `other` is exact:
 * the car's resale would have to change by the cost gap between them.
 */
export function resaleTieShare(car: ColumnResult, other: ColumnResult, price: number): number {
  return (car.resaleValue + (car.netCost - other.netCost)) / price;
}

export type Confidence = "High" | "Medium" | "Low";

/**
 * "How sure is this?" High when the winner stays cheaper at any distance from 1,000 to 100,000 km a year AND the
 * runner-up would need a resale value more than 20 points above what we assume; Medium when one of the two holds;
 * Low when neither does, or when the two cars are too close to call.
 * A runner-up with no resale value (lease, or a cash price left out) can't win on resale, so that check passes.
 */
export function confidence(km: ReturnType<typeof breakEvenKm>, resale: ReturnType<typeof resaleBreakEven>, gap: number, winnerCost: number): Confidence {
  if (gap < TOO_CLOSE * Math.max(1, winnerCost)) return "Low";
  const distanceOk = km === null;
  const resaleOk = !resale || resale.neededShare - resale.currentShare > 0.2;
  const n = Number(distanceOk) + Number(resaleOk);
  return n === 2 ? "High" : n === 1 ? "Medium" : "Low";
}
