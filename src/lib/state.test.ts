import { compressToEncodedURIComponent } from "lz-string";
import { describe, expect, it } from "vitest";
import { decodeState, encodeState, type ComparisonState } from "./state";

const state: ComparisonState = {
  v: 1,
  shared: { kmMode: "daily", kmPerDay: 35, daysPerWeek: 5, homeCharging: true, homeChargeShare: 0.85 },
  columns: [
    { vehicleId: "zkbQ8jTsEe", payment: "loan", overrides: { downPayment: 8000 }, trim: "LX" },
    { vehicleId: "SIE8wsiiLD", payment: "cash", overrides: { owned: true } },
    { vehicleId: "ys6kawvVdJ", payment: "lease", overrides: { rebateExpected: true } },
  ],
  answers: { region: "edmonton", budget: 45000 },
};

describe("share links", () => {
  it("a comparison survives being packed into a link and opened again", () => {
    expect(decodeState(encodeState(state))).toEqual(state);
    const empty: ComparisonState = { v: 1, shared: {}, columns: [{ vehicleId: "abc", payment: "loan", overrides: {} }] };
    expect(decodeState(encodeState(empty))).toEqual(empty);
  });
  it("links made before the short form still open", () => {
    expect(decodeState(compressToEncodedURIComponent(JSON.stringify(state)))).toEqual(state);
  });
  it("the short form is clearly shorter", () => {
    const old = compressToEncodedURIComponent(JSON.stringify({ v: 1, shared: {}, columns: state.columns.map((c) => ({ vehicleId: c.vehicleId, payment: c.payment, overrides: {} })) }));
    const now = encodeState({ v: 1, shared: {}, columns: state.columns.map((c) => ({ vehicleId: c.vehicleId, payment: c.payment, overrides: {} })) });
    expect(now.length).toBeLessThan(old.length * 0.7);
  });
  it("rubbish is refused, not crashed on", () => {
    expect(decodeState("not-a-link")).toBeNull();
    expect(decodeState(compressToEncodedURIComponent(JSON.stringify({ c: [["x", "zz"]] })))?.columns).toEqual([]);
  });
});
