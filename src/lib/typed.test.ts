import { describe, expect, it } from "vitest";
import { readTyped } from "./typed";

describe("readTyped: what a number box should do with what the user typed", () => {
  it("applies a finished number while typing", () => {
    expect(readTyped("2.50", {})).toBe(2.5);
    expect(readTyped("$1,200", {})).toBe(1200);
  });
  it("waits while the text is not a number yet", () => {
    expect(readTyped("", {})).toBeNull();
    expect(readTyped("-", {})).toBeNull();
    expect(readTyped("abc", {})).toBeNull();
  });
  it("turns percent boxes into fractions", () => {
    expect(readTyped("35", { percent: true })).toBe(0.35);
  });
  it("waits while typing if the number is still outside the limits", () => {
    // typing 15 in a box with min 10 goes through "1" first: don't jump to 10
    expect(readTyped("1", { min: 10, max: 100 })).toBeNull();
    expect(readTyped("150", { min: 10, max: 100 })).toBeNull();
    expect(readTyped("15", { min: 10, max: 100 })).toBe(15);
  });
  it("clamps to the limits when the user leaves the box", () => {
    expect(readTyped("1", { min: 10, max: 100, final: true })).toBe(10);
    expect(readTyped("150", { min: 10, max: 100, final: true })).toBe(100);
  });
});
