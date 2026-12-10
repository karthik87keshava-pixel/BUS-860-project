import { describe, expect, it } from "vitest";
import type { ColumnResult } from "./calc";
import { breakEvenLines, roundGap, summarySentence, verdict } from "./summary";

// Only the fields the sentence reads
const r = (o: Partial<ColumnResult>): ColumnResult =>
  ({ payment: "loan", netCost: 0, runningCost: 0, ownershipCost: 0, interestPaid: 0, resaleValue: 0, perMonth: 0, priceExcluded: false, ...o }) as ColumnResult;

describe("summary sentence", () => {
  it("one car: net cost and cost per month", () => {
    expect(summarySentence([{ fullName: "2025 Toyota RAV4 Hybrid AWD", shortName: "Toyota RAV4", result: r({ netCost: 56240.4, perMonth: 937.34 }) }], 5, "net")).toBe(
      "Over 5 years, the 2025 Toyota RAV4 Hybrid AWD has a real cost of about $56,200 once you sell it, or about $940 a month.",
    );
  });
  it("names the cheapest car, the saving, and why a cheaper-to-run car loses", () => {
    const rav4 = { fullName: "2025 Toyota RAV4 Hybrid AWD", shortName: "Toyota RAV4", result: r({ netCost: 56000, runningCost: 27000, ownershipCost: 50000, interestPaid: 7000, resaleValue: 21000 }) };
    // Model Y: $1,853 cheaper to run, but $14,000 more to buy and $3,000 more interest
    const tesla = { fullName: "2025 Tesla Model Y Long Range AWD", shortName: "Tesla Model Y", result: r({ netCost: 67152, runningCost: 25147, ownershipCost: 67000, interestPaid: 10000, resaleValue: 24995 }) };
    expect(summarySentence([tesla, rav4], 5, "net")).toBe(
      "The 2025 Toyota RAV4 Hybrid AWD saves you about $11,200 over 5 years compared with the Tesla Model Y. The Tesla Model Y is about $1,900 cheaper to run, but its higher price and interest cancel that out.",
    );
  });
  it("uses running costs when a cash price is left out", () => {
    const a = { fullName: "A car", shortName: "A", result: r({ runningCost: 20000, priceExcluded: true }) };
    const b = { fullName: "B car", shortName: "B", result: r({ runningCost: 25000 }) };
    expect(summarySentence([a, b], 5, "running")).toMatch(/running costs only: the A car costs about \$5,000 less to run over 5 years than the B\./);
  });
  it("with three or more cars, says the comparison car is the next cheapest", () => {
    const a = { fullName: "A car", shortName: "A", result: r({ netCost: 30000, runningCost: 20000 }) };
    const b = { fullName: "B car", shortName: "B", result: r({ netCost: 35000, runningCost: 21000 }) };
    const c = { fullName: "C car", shortName: "C", result: r({ netCost: 40000, runningCost: 22000 }) };
    expect(summarySentence([c, b, a], 8, "net")).toBe("The A car saves you about $5,000 over 8 years compared with the B, the next cheapest of your 3 cars.");
  });
});

describe("summary sentence after the user review", () => {
  const civic = { fullName: "2027 Honda Civic", shortName: "Honda Civic", result: r({ payment: "loan", netCost: 54023, runningCost: 30372, ownershipCost: 40071, interestPaid: 6350, resaleValue: 16420 }) };
  const tesla = { fullName: "2027 Tesla Model 3", shortName: "Tesla Model 3", result: r({ payment: "lease", netCost: 58870, runningCost: 26292, ownershipCost: 32578, interestPaid: 0, resaleValue: 0 }) };
  it("a leased car loses because of its lease payments, never 'lower resale value'", () => {
    const text = summarySentence([civic, tesla], 5, "net");
    expect(text).toContain("The Tesla Model 3 is about $4,100 cheaper to run, but its lease payments cancel that out.");
    expect(text).not.toContain("resale value");
  });
  it("says who owns the car at the end when a lease is compared with a purchase", () => {
    expect(summarySentence([civic, tesla], 5, "net")).toContain("With a loan or cash you own the car at the end; with a lease you hand it back.");
    expect(summarySentence([civic, { ...civic, shortName: "Honda Civic (cash)" }], 5, "net")).not.toContain("hand it back");
  });
  it("names lease charges for driving past the limit", () => {
    const far = { ...tesla, result: r({ ...tesla.result, excessKmCharge: 14918 }) };
    expect(summarySentence([civic, far], 5, "net")).toContain("The Tesla Model 3 lease includes $14,918 in charges for driving more than the lease allows.");
  });
  it("explains how a car you already own is counted", () => {
    const mine = { fullName: "2012 Toyota Corolla", shortName: "Toyota Corolla", result: r({ payment: "cash", owned: true, netCost: 31417, runningCost: 29978, ownershipCost: 5300, resaleValue: 3860 }) };
    expect(summarySentence([civic, mine], 5, "net")).toContain("You already own the Toyota Corolla, so nothing is paid to get it; we count the value it loses while you keep it.");
  });
  it("says 'too close to call' when the gap is inside the margin of the estimates", () => {
    const a = { fullName: "A car", shortName: "A", result: r({ netCost: 50000, runningCost: 20000 }) };
    const b = { fullName: "B car", shortName: "B", result: r({ netCost: 50900, runningCost: 21000 }) }; // 1.8% apart
    expect(summarySentence([a, b], 5, "net")).toBe("Too close to call: the A car comes out about $900 cheaper over 5 years than the B, and a gap that small is within the margin of these estimates.");
    const c = { fullName: "C car", shortName: "C", result: r({ netCost: 52000, runningCost: 21000 }) }; // 4% apart
    expect(summarySentence([a, c], 5, "net")).toBe("The A car saves you about $2,000 over 5 years compared with the C.");
  });
  it("in the per-month view the sentence is in monthly terms", () => {
    const a = { fullName: "A car", shortName: "A", result: r({ netCost: 30000, runningCost: 20000 }) };
    const b = { fullName: "B car", shortName: "B", result: r({ netCost: 36000, runningCost: 21000 }) };
    expect(summarySentence([a, b], 5, "net", true)).toBe("The A car saves you about $100 a month compared with the B.");
  });
});

describe("break-even lines", () => {
  it("names the distance at which the rival wins, against the person's own distance", () => {
    expect(breakEvenLines("Toyota RAV4", "Honda CR-V", { km: 23400, rivalWinsAbove: true }, null, 10000, 8)).toEqual([
      "The Toyota RAV4 would come out ahead if you drove more than 23,400 km a year (you drive 10,000).",
    ]);
    expect(breakEvenLines("Toyota RAV4", "Honda CR-V", { km: 6200, rivalWinsAbove: false }, null, 10000, 8)[0]).toBe(
      "The Toyota RAV4 would come out ahead if you drove less than 6,200 km a year (you drive 10,000).",
    );
  });
  it("says when distance does not change the answer", () => {
    expect(breakEvenLines("Toyota RAV4", "Honda CR-V", null, null, 10000, 8)[0]).toBe(
      "Distance doesn't change this: the Honda CR-V stays cheaper anywhere from 1,000 to 100,000 km a year.",
    );
  });
  it("explains how much resale matters", () => {
    const lines = breakEvenLines("Toyota RAV4", "Honda CR-V", null, { currentShare: 0.42, neededShare: 0.613, perFivePoints: 2438 }, 10000, 8);
    expect(lines[1]).toBe(
      "Resale matters: we assume the Toyota RAV4 sells for 42% of its price after 8 years. It would need to sell for 61% to tie. Each 5 points of resale is worth $2,438.",
    );
    const never = breakEvenLines("Toyota RAV4", "Honda CR-V", null, { currentShare: 0.42, neededShare: 1.3, perFivePoints: 2438 }, 10000, 8);
    expect(never[1]).toBe(
      "Resale can't change this: we assume the Toyota RAV4 sells for 42% of its price after 8 years, and even selling for its full price wouldn't be enough. Each 5 points of resale is worth $2,438.",
    );
  });
});

describe("verdict card", () => {
  const rav4 = { fullName: "2026 Toyota RAV4 AWD XLE", shortName: "Toyota RAV4", result: r({ netCost: 58986, runningCost: 27356, ownershipCost: 54854, interestPaid: 8711, resaleValue: 23224 }) };
  const tesla = { fullName: "2026 Tesla Model Y Long Range AWD", shortName: "Tesla Model Y", result: r({ netCost: 76197, runningCost: 26925, ownershipCost: 70343, interestPaid: 11107, resaleValue: 21071 }) };
  it("leads with the monthly saving, then the rounded total and the reason", () => {
    const v = verdict([tesla, rav4], 5, "net")!;
    expect(v.headline).toBe("The 2026 Toyota RAV4 AWD XLE costs $287 less a month.");
    expect(v.detail).toBe(
      "That's $17,200 over 5 years compared with the Tesla Model Y. The Tesla Model Y is about $400 cheaper to run, but its higher price and interest cancel that out.",
    );
    expect(v.gap).toBe(17200);
    expect(v.tooClose).toBe(false);
  });
  it("rounds the gap once: the monthly figure is the rounded total spread over the months", () => {
    expect(roundGap(17211)).toBe(17200);
    expect(verdict([tesla, rav4], 5, "net")!.headline).toContain(`$${Math.round(17200 / 60)}`);
  });
  it("says too close to call within 3%", () => {
    const near = { ...tesla, result: r({ netCost: 60000, runningCost: 27000 }) };
    expect(verdict([near, rav4], 5, "net")!.headline).toMatch(/^Too close to call: the 2026 Toyota RAV4 AWD XLE costs \$\d+ less a month\.$/);
  });
  it("needs at least two cars", () => {
    expect(verdict([rav4], 5, "net")).toBeNull();
  });
});
