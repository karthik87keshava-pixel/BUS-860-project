import { describe, expect, it } from "vitest";
import { electricityFromCents, gasFromTyped } from "./units-guard";

describe("electricity typed in cents per kWh", () => {
  it("reads cents as cents", () => {
    expect(electricityFromCents(23)).toEqual({ dollars: 0.23, note: null });
    expect(electricityFromCents(60)).toEqual({ dollars: 0.6, note: null });
  });
  it("reads a dollar amount typed by mistake as dollars, and says so", () => {
    const r = electricityFromCents(0.23);
    expect(r.dollars).toBeCloseTo(0.23);
    expect(r.note).toBe("Read as 23¢/kWh");
  });
});

describe("gas typed in dollars per litre", () => {
  it("reads dollars as dollars", () => {
    expect(gasFromTyped(1.55)).toEqual({ dollars: 1.55, note: null });
  });
  it("reads cents typed by mistake (155) as $1.55, and says so", () => {
    const r = gasFromTyped(155);
    expect(r.dollars).toBeCloseTo(1.55);
    expect(r.note).toBe("Read as $1.55/L");
  });
});
