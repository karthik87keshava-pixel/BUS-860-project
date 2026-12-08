import { describe, expect, it } from "vitest";
import { fixClass } from "./class-fixes";

const row = (make: string, family: string, model: string, classBucket: string, body: string) => ({ make, family, model, classBucket, body }) as Parameters<typeof fixClass>[0];

describe("crossovers NRCan files as cars", () => {
  it("are moved to the SUV class", () => {
    expect(fixClass(row("Honda", "HR-V", "HR-V FWD", "car-compact", "sedan"))).toMatchObject({ classBucket: "suv-small", body: "suv" });
    expect(fixClass(row("Honda", "CR-V", "CR-V FWD", "car-mid", "sedan"))).toMatchObject({ classBucket: "suv-small", body: "suv" });
    expect(fixClass(row("Nissan", "Murano", "Murano AWD", "car-mid", "sedan"))).toMatchObject({ classBucket: "suv-large", body: "suv" });
    expect(fixClass(row("Mercedes-Benz", "EQE", "EQE 350 4MATIC SUV", "car-mid", "sedan"))).toMatchObject({ classBucket: "suv-small", body: "suv" });
  });
  it("leaves real cars and rows already classed as SUVs alone", () => {
    expect(fixClass(row("Honda", "Civic", "Civic 4Dr", "car-mid", "sedan"))).toMatchObject({ classBucket: "car-mid", body: "sedan" });
    expect(fixClass(row("Mercedes-Benz", "EQE", "EQE 350 4MATIC Sedan", "car-mid", "sedan"))).toMatchObject({ classBucket: "car-mid", body: "sedan" });
    expect(fixClass(row("Honda", "CR-V", "CR-V AWD", "suv-small", "suv"))).toMatchObject({ classBucket: "suv-small", body: "suv" });
  });
});
