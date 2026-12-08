import { describe, expect, it } from "vitest";
import { specInUnits } from "./names";

describe("spec line in the person's units", () => {
  it("leaves kilometres alone", () => {
    expect(specInUnits("Gas · 2 L 4-cyl · CVT · 6.5 L/100 km", "km")).toBe("Gas · 2 L 4-cyl · CVT · 6.5 L/100 km");
  });
  it("shows mpg and miles per kWh when miles are chosen", () => {
    expect(specInUnits("Gas · 2 L 4-cyl · CVT · 6.5 L/100 km", "mi")).toBe("Gas · 2 L 4-cyl · CVT · 36.2 mpg (US)");
    expect(specInUnits("Electric · 225 kW · 15.8 kWh/100 km", "mi")).toBe("Electric · 225 kW · 3.9 mi/kWh");
  });
});
