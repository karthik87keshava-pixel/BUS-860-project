import { describe, expect, it } from "vitest";
import type { ColumnResult } from "./calc";
import { monthlyMoney } from "./monthly";

describe("monthly money", () => {
  it("splits the payment from the regular bills and leaves one-off costs out", () => {
    const r = {
      monthlyPayment: 520,
      years: [{ year: 1, km: 18000, energy: 1800, insurance: 2400, maintenance: 1200, tires: 1500, repairs: 0, registration: 93, parking: 600, charger: 2000, running: 9593 }],
    } as unknown as ColumnResult;
    const m = monthlyMoney(r);
    expect(m.payment).toBe(520);
    expect(m.biweekly).toBeCloseTo(240, 2); // 520 × 12 ÷ 26
    expect(m.bills).toBeCloseTo((1800 + 2400 + 1200 + 93 + 600) / 12, 6); // tires and charger are not monthly
    expect(m.leavesAccount).toBeCloseTo(520 + 507.75, 6);
  });
  it("a cash car has bills but no payment", () => {
    const r = { monthlyPayment: 0, years: [{ energy: 1200, insurance: 1800, maintenance: 600, registration: 93, parking: 0 }] } as unknown as ColumnResult;
    expect(monthlyMoney(r).payment).toBe(0);
    expect(monthlyMoney(r).leavesAccount).toBeCloseTo(307.75, 6);
  });
});
