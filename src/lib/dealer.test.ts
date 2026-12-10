import { describe, expect, it } from "vitest";
import { calculateColumn, defaultShared, resolveColumn, type SharedInputs, type VehicleFacts } from "./calc";
import { dealerQuestions, type DealerCar } from "./dealer";

const shared: SharedInputs = { ...defaultShared(2026), kmMode: "yearly", kmPerYear: 15000, years: 5, includeCashPrice: true, homeCharging: true };
const base = { year: 2026, make: "Example", classBucket: "suv-small" as const, latestFamilyYear: 2026 };
const gas: VehicleFacts = { ...base, id: "g", model: "Gas", family: "Gas", fuelType: "gas", fuelGrade: "regular", cityL: 9, hwyL: 7.5, msrp: 41300 };
const make = (v: VehicleFacts, payment: "loan" | "lease" | "cash", ov = {}, name = "Gas car"): DealerCar => {
  const inputs = resolveColumn(v, shared, payment, ov);
  return { name, inputs, result: calculateColumn(v, shared, inputs) };
};

describe("dealer questions", () => {
  it("always asks for the all-in price, and about the rate on a loan", () => {
    const qs = dealerQuestions([make(gas, "loan", { loanTermMonths: 60 })], 5);
    expect(qs[0]).toBe("What's the all-in price, including freight, PDI, the documentation fee and levies?");
    expect(qs.some((q) => /Can you match or beat \d/.test(q))).toBe(true);
  });
  it("asks what is still owed when the loan outlasts the ownership period", () => {
    const qs = dealerQuestions([make(gas, "loan", { loanTermMonths: 72 }, "Toyota RAV4")], 5);
    expect(qs.find((q) => q.startsWith("I plan to sell in 5 years, but this is a 6-year loan."))).toMatch(/on the Toyota RAV4\.\)$/);
  });
  it("asks about the luxury tax only for cars over $100,000", () => {
    const pricey = { ...gas, id: "p", msrp: 150000 };
    expect(dealerQuestions([make(gas, "cash")], 5).some((q) => q.includes("luxury tax"))).toBe(false);
    expect(dealerQuestions([make(pricey, "cash", {}, "Big SUV")], 5).some((q) => q === "Is the federal luxury tax included in the price of the Big SUV?")).toBe(true);
  });
  it("asks about the residual and extra-km charge on a lease, and stops at six", () => {
    const qs = dealerQuestions([make(gas, "lease")], 5);
    expect(qs).toContain("What's the residual value, and what's the charge per extra kilometre?");
    expect(qs.length).toBeLessThanOrEqual(6);
  });
});
