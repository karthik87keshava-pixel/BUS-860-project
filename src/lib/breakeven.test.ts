import { describe, expect, it } from "vitest";
import { breakEvenKm, resaleBreakEven, type BreakCar } from "./breakeven";
import { calculateColumn, defaultShared, resolveColumn, type SharedInputs, type VehicleFacts } from "./calc";

const shared: SharedInputs = { ...defaultShared(2026), kmMode: "yearly", kmPerYear: 10000, years: 8, includeCashPrice: true };
const base = { year: 2026, make: "Example", classBucket: "suv-small" as const, latestFamilyYear: 2026 };
const gas: VehicleFacts = { ...base, id: "g", model: "Gas", family: "Gas", fuelType: "gas", fuelGrade: "regular", cityL: 9, hwyL: 7.5, msrp: 35000 };
const ev: VehicleFacts = { ...base, id: "e", model: "EV", family: "EV", fuelType: "ev", fuelGrade: "electricity", cityKwh: 18, hwyKwh: 21, msrp: 52000 };
const car = (v: VehicleFacts): BreakCar => ({ v, payment: "cash", overrides: {} });
const net = (c: BreakCar, km: number) => {
  const s = { ...shared, kmPerYear: km };
  return calculateColumn(c.v, s, resolveColumn(c.v, s, c.payment, c.overrides)).netCost;
};

describe("breakEvenKm", () => {
  it("finds the yearly distance where the dearer, cheaper-to-run car catches up", () => {
    const r = breakEvenKm(car(gas), car(ev), shared);
    expect(r).not.toBeNull();
    expect(r!.rivalWinsAbove).toBe(true);
    // at the break-even distance the two totals are within a few dollars of each other (it is rounded to 100 km)
    expect(Math.abs(net(car(gas), r!.km) - net(car(ev), r!.km))).toBeLessThan(150);
    // and the answer flips either side of it
    expect(net(car(gas), r!.km - 3000)).toBeLessThan(net(car(ev), r!.km - 3000));
    expect(net(car(gas), r!.km + 3000)).toBeGreaterThan(net(car(ev), r!.km + 3000));
  });
  it("says null when no distance between 1,000 and 100,000 km a year changes the answer", () => {
    const pricey = { ...gas, id: "p", msrp: 90000 };
    expect(breakEvenKm(car(gas), car(pricey), shared)).toBeNull();
  });
});

describe("resaleBreakEven", () => {
  it("gives the resale share the rival would need to tie, and what 5 points of resale is worth", () => {
    const w = calculateColumn(gas, shared, resolveColumn(gas, shared, "cash"));
    const rc = resolveColumn(ev, shared, "cash");
    const r = calculateColumn(ev, shared, rc);
    const out = resaleBreakEven(w, r, rc.price)!;
    const gap = r.netCost - w.netCost;
    expect(out.currentShare).toBeCloseTo(r.resaleValue / rc.price, 6);
    expect(out.neededShare).toBeCloseTo((r.resaleValue + gap) / rc.price, 6);
    expect(out.perFivePoints).toBe(Math.round(0.05 * rc.price));
  });
  it("is null when the rival has no resale (a lease, or cash with the price left out)", () => {
    const w = calculateColumn(gas, shared, resolveColumn(gas, shared, "cash"));
    const lease = calculateColumn(ev, shared, resolveColumn(ev, shared, "lease"));
    expect(resaleBreakEven(w, lease, 52000)).toBeNull();
  });
});
