import { describe, expect, it } from "vitest";
import { makeLights, project, stepLights } from "./scene";

describe("project (road perspective)", () => {
  it("puts the far end of the road on the horizon", () => {
    expect(project(0, 1, 1000, 800, 300).sy).toBeCloseTo(300);
  });
  it("puts the near end of the road at the bottom of the screen", () => {
    expect(project(0, 0, 1000, 800, 300).sy).toBeCloseTo(800);
  });
  it("shrinks things as they get further away", () => {
    const near = project(0.5, 0.1, 1000, 800, 300).scale;
    const far = project(0.5, 0.8, 1000, 800, 300).scale;
    expect(far).toBeLessThan(near);
  });
  it("keeps the road centre in the middle of the screen", () => {
    expect(project(0, 0.5, 1000, 800, 300).sx).toBeCloseTo(500);
  });
});

describe("makeLights", () => {
  it("is the same every time for the same seed", () => {
    expect(makeLights(40, 1)).toEqual(makeLights(40, 1));
  });
  it("makes the number of lights asked for", () => {
    expect(makeLights(40, 1)).toHaveLength(40);
  });
  it("puts oncoming headlights on the left and tail-lights on the right", () => {
    for (const l of makeLights(60, 7)) {
      if (l.kind === "head") expect(l.lane).toBeLessThan(0);
      else expect(l.lane).toBeGreaterThan(0);
    }
  });
});

describe("stepLights", () => {
  it("keeps every light on the visible stretch of road", () => {
    let lights = makeLights(50, 3);
    for (let i = 0; i < 500; i++) lights = stepLights(lights, 0.05);
    for (const l of lights) {
      expect(l.z).toBeGreaterThanOrEqual(0);
      expect(l.z).toBeLessThanOrEqual(1);
    }
  });
  it("moves headlights toward the viewer and tail-lights away", () => {
    const [h] = makeLights(60, 5).filter((l) => l.kind === "head" && l.z > 0.5);
    const [t] = makeLights(60, 5).filter((l) => l.kind === "tail" && l.z < 0.5);
    const [h2] = stepLights([h], 0.01);
    const [t2] = stepLights([t], 0.01);
    expect(h2.z).toBeLessThan(h.z);
    expect(t2.z).toBeGreaterThan(t.z);
  });
});
