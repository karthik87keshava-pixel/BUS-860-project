import { describe, expect, it } from "vitest";
import { withTrim } from "./trim";

const base = {
  id: "x", year: 2026, make: "Honda", model: "Prologue AWD Elite", family: "Prologue", fuelType: "ev" as const,
  fuelGrade: "electricity" as const, classBucket: "suv-large" as const, msrp: 59990, freight: 2000,
  trims: [
    { name: "EX", msrp: 59990, freight: 2000 },
    { name: "EX-L", msrp: 64990, freight: 2100 },
  ],
};

describe("withTrim", () => {
  it("uses the chosen trim's price and freight", () => {
    const v = withTrim(base, "EX-L");
    expect(v.msrp).toBe(64990);
    expect(v.freight).toBe(2100);
  });
  it("falls back to the cheapest trim when the name is unknown or missing", () => {
    expect(withTrim(base, "Elite").msrp).toBe(59990);
    expect(withTrim(base, undefined).msrp).toBe(59990);
  });
  it("leaves rows without trims unchanged", () => {
    const plain = { ...base, trims: undefined, msrp: 41000 };
    expect(withTrim(plain, "EX")).toBe(plain);
  });
});
