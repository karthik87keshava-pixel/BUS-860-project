// "What would change the answer?" Break-even points between the cheapest car and its closest rival.
// These re-run the existing calculation with a different yearly distance; they add no new cost rules.
import { calculateColumn, resolveColumn, type ColumnResult, type Overrides, type Payment, type SharedInputs, type VehicleFacts } from "./calc";

export interface BreakCar {
  v: VehicleFacts;
  payment: Payment;
  overrides: Overrides;
}

/** Net cost (everything paid, less resale) if the person drove `km` a year, all other inputs unchanged. */
function netAt(c: BreakCar, s: SharedInputs, km: number): number {
  const at: SharedInputs = { ...s, kmMode: "yearly", kmPerYear: km };
  return calculateColumn(c.v, at, resolveColumn(c.v, at, c.payment, c.overrides)).netCost;
}

/**
 * The yearly distance at which `rival` costs the same as `winner` (rounded to 100 km), and whether the rival
 * wins above or below it. Null when the answer is the same everywhere from `min` to `max` km a year.
 */
export function breakEvenKm(winner: BreakCar, rival: BreakCar, s: SharedInputs, min = 1000, max = 100000): { km: number; rivalWinsAbove: boolean } | null {
  const gap = (km: number) => netAt(rival, s, km) - netAt(winner, s, km); // > 0: winner cheaper
  let lo = min;
  let hi = max;
  const gLo = gap(lo);
  const gHi = gap(hi);
  if (Math.sign(gLo) === Math.sign(gHi)) return null;
  for (let i = 0; i < 30 && hi - lo > 50; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(gap(mid)) === Math.sign(gLo)) lo = mid;
    else hi = mid;
  }
  return { km: Math.round((lo + hi) / 2 / 100) * 100, rivalWinsAbove: gHi < 0 };
}

/**
 * Resale value enters the net cost one-for-one, so the rival ties with the winner if it sells for the gap more.
 * Shares are of the rival's purchase price. Null when the rival has no resale value in the comparison.
 */
export function resaleBreakEven(winner: ColumnResult, rival: ColumnResult, rivalPrice: number): { currentShare: number; neededShare: number; perFivePoints: number } | null {
  if (rival.resaleValue <= 0 || rivalPrice <= 0) return null;
  const gap = rival.netCost - winner.netCost;
  return {
    currentShare: rival.resaleValue / rivalPrice,
    neededShare: (rival.resaleValue + gap) / rivalPrice,
    perFivePoints: Math.round(0.05 * rivalPrice),
  };
}
