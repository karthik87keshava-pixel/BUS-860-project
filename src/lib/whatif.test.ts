import { describe, expect, it } from "vitest";
import { calculateColumn, defaultShared, resolveColumn, type SharedInputs, type VehicleFacts } from "./calc";
import { confidence, findTip, rankPair, resaleRange, resaleTieShare, resultWith, yearlyForShare, type WhatIfCar } from "./whatif";

const shared: SharedInputs = { ...defaultShared(2026), kmMode: "yearly", kmPerYear: 15000, years: 5, includeCashPrice: true, homeCharging: true };
const base = { year: 2026, make: "Example", classBucket: "suv-small" as const, latestFamilyYear: 2026 };
const gas: VehicleFacts = { ...base, id: "g", model: "Gas", family: "Gas", fuelType: "gas", fuelGrade: "regular", cityL: 9, hwyL: 7.5, msrp: 35000 };
const ev: VehicleFacts = { ...base, id: "e", model: "EV", family: "EV", fuelType: "ev", fuelGrade: "electricity", cityKwh: 18, hwyKwh: 21, msrp: 52000 };
const car = (v: VehicleFacts): WhatIfCar => ({ v, payment: "loan", overrides: {} });

describe("rankPair", () => {
  it("names the cheapest car and the next cheapest", () => {
    const rs = [ev, gas].map((v) => resultWith(car(v), shared));
    expect(rankPair(rs, "net")).toEqual({ winner: 1, rival: 0 });
    expect(rankPair(rs.slice(0, 1), "net")).toBeNull();
  });
});

describe("findTip", () => {
  it("finds where the gap changes sign, or null when it never does", () => {
    expect(findTip((x) => 10 - x, 0, 40, 0.01)).toBeCloseTo(10, 1);
    expect(findTip((x) => 10 + x, 0, 40, 0.01)).toBeNull();
  });
  it("finds the gas price at which a gas car loses its lead over an EV", () => {
    const g = car(gas);
    const e = car(ev);
    const gap = (p: number) => {
      const s = { ...shared, gasRegular: p };
      return resultWith(e, s).netCost - resultWith(g, s).netCost;
    };
    const tip = findTip(gap, 1, 6, 0.001);
    expect(tip).not.toBeNull();
    expect(Math.abs(gap(tip!))).toBeLessThan(20);
  });
});

describe("resale slider", () => {
  it("finds the yearly rate that makes the car sell for a given share of its price", () => {
    const c = car(gas);
    const price = resolveColumn(gas, shared, "loan").price;
    const y = yearlyForShare(c, shared, price, 0.5)!;
    expect(y).toBeGreaterThan(0.5);
    expect(resultWith(c, shared, { retentionYearly: y }).resaleValue / price).toBeCloseTo(0.5, 2);
  });
  it("says null for a share no yearly rate can reach", () => {
    const price = resolveColumn(gas, shared, "loan").price;
    const [lo, hi] = resaleRange(car(gas), shared, price);
    expect(lo).toBeLessThan(hi);
    expect(yearlyForShare(car(gas), shared, price, hi + 0.05)).toBeNull();
  });
  it("gives the exact share at which a car ties with another (resale counts one-for-one)", () => {
    const w = calculateColumn(gas, shared, resolveColumn(gas, shared, "loan"));
    const rc = resolveColumn(ev, shared, "loan");
    const r = calculateColumn(ev, shared, rc);
    const tie = resaleTieShare(r, w, rc.price);
    const y = yearlyForShare(car(ev), shared, rc.price, tie);
    if (y !== null) expect(Math.abs(resultWith(car(ev), shared, { retentionYearly: y }).netCost - w.netCost)).toBeLessThan(25);
    expect(tie).toBeCloseTo((r.resaleValue + r.netCost - w.netCost) / rc.price, 9);
  });
});

describe("confidence", () => {
  const resale = (current: number, needed: number) => ({ currentShare: current, neededShare: needed, perFivePoints: 2500 });
  it("is High when neither distance nor a plausible resale changes the answer", () => {
    expect(confidence(null, resale(0.4, 0.75), 10000, 50000)).toBe("High");
    expect(confidence(null, null, 10000, 50000)).toBe("High"); // rival has no resale (lease)
  });
  it("is Medium when one of the two checks fails", () => {
    expect(confidence({ km: 65000, rivalWinsAbove: true }, resale(0.39, 0.72), 17000, 59000)).toBe("Medium");
    expect(confidence(null, resale(0.4, 0.55), 10000, 50000)).toBe("Medium");
  });
  it("is Low when both fail, or the cars are too close to call", () => {
    expect(confidence({ km: 20000, rivalWinsAbove: true }, resale(0.4, 0.5), 5000, 50000)).toBe("Low");
    expect(confidence(null, null, 1000, 50000)).toBe("Low");
  });
});
