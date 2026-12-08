import { describe, expect, it } from "vitest";
import { closestWord, editDistance, parseQuery } from "./search-query";

describe("reading a search the way people type it", () => {
  it("turns nicknames into makes", () => {
    expect(parseQuery("chevy truck")).toMatchObject({ words: ["chevrolet"], bodies: ["truck"] });
    expect(parseQuery("vw").words).toEqual(["volkswagen"]);
  });
  it("understands kinds of vehicle, used, cheap and a price limit", () => {
    expect(parseQuery("minivan")).toMatchObject({ words: [], bodies: ["van"] });
    expect(parseQuery("used civic")).toMatchObject({ words: ["civic"], used: true });
    expect(parseQuery("SUV under 30,000")).toMatchObject({ words: [], bodies: ["suv"], maxPrice: 30000 });
    expect(parseQuery("cheap car")).toMatchObject({ cheapest: true, bodies: ["sedan", "hatchback", "coupe", "wagon", "convertible"] });
    expect(parseQuery("hybrid suv 30k")).toMatchObject({ fuels: ["hybrid", "phev"], bodies: ["suv"], maxPrice: 30000 });
  });
  it("keeps model years and model numbers apart", () => {
    expect(parseQuery("2012 corolla")).toMatchObject({ year: 2012, words: ["corolla"] });
    expect(parseQuery("f-150").words).toEqual(["f", "150"]);
    expect(parseQuery("ram 1500").words).toEqual(["ram", "1500"]);
  });
});

describe("spelling slips", () => {
  const known = new Map([["corolla", 400], ["civic", 500], ["toyota", 2000], ["camry", 300], ["sierra", 300], ["sienna", 100]]);
  it("finds the word that was meant", () => {
    expect(closestWord("corola", known)).toBe("corolla");
    expect(closestWord("civc", known)).toBe("civic");
    expect(closestWord("toyta", known)).toBe("toyota");
    expect(closestWord("camery", known)).toBe("camry");
  });
  it("does not guess at short words, numbers or far-off words", () => {
    expect(closestWord("kia", known)).toBeNull();
    expect(closestWord("f150", known)).toBeNull();
    expect(closestWord("journey", known)).toBeNull();
    expect(editDistance("sienna", "sierra")).toBe(2); // too far for a six-letter word, so neither replaces the other
  });
});
