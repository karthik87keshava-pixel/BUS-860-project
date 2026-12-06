import { describe, expect, it } from "vitest";
import { dialMax, needleAngle } from "./dial";

describe("needleAngle", () => {
  it("points to -135° at zero", () => expect(needleAngle(0, 1)).toBe(-135));
  it("points to +135° at the maximum", () => expect(needleAngle(1, 1)).toBe(135));
  it("stops at the maximum for bigger values", () => expect(needleAngle(2, 1)).toBe(135));
  it("stops at zero for negative values", () => expect(needleAngle(-1, 1)).toBe(-135));
  it("points straight up half way", () => expect(needleAngle(0.5, 1)).toBe(0));
});

describe("dialMax", () => {
  it("rounds up to the next 10 cents above the largest value", () => expect(dialMax([0.41, 0.62])).toBeCloseTo(0.7));
  it("leaves room when the largest value is already round", () => expect(dialMax([0.5])).toBeCloseTo(0.6));
  it("has a sensible floor with no values", () => expect(dialMax([])).toBeCloseTo(0.1));
});
