// Natural Resources Canada files some crossovers under car classes ("Compact", "Mid-size", "Station wagon"), so they
// came through as cars: a Honda HR-V was not found by searching "suv", was drawn with a sedan outline, and got a
// car's tire and maintenance estimates. These families are SUVs in every model year, so rows NRCan put in a car class
// are moved to the SUV class the rest of the family uses (small SUV when the family has no other rows).
import type { ClassBucket } from "./calc";
import type { Vehicle } from "./vehicle-types";

const SUV_FAMILIES = new Set([
  "Honda|CR-V", "Honda|HR-V", "Chevrolet|Trax", "Nissan|Kicks", "Nissan|Murano", "Hyundai|Venue", "Hyundai|IONIQ 5", "Kia|Niro", "Kia|Niro EV", "Kia|EV6",
  "Toyota|C-HR", "MINI|Countryman", "Ford|Mustang Mach-E", "Genesis|GV60", "BMW|X2", "Mercedes-Benz|GLA", "Mercedes-Benz|GLB", "Mercedes-Benz|GLC",
  "Lamborghini|Urus", "Rolls-Royce|Cullinan", "Ferrari|Purosangue",
]);
const LARGE = new Set(["Nissan|Murano", "Lamborghini|Urus", "Rolls-Royce|Cullinan", "Ferrari|Purosangue"]);

export function fixClass<T extends Pick<Vehicle, "make" | "family" | "model" | "classBucket" | "body">>(v: T): T {
  if (!v.classBucket.startsWith("car")) return v;
  const key = `${v.make}|${v.family}`;
  // also any model whose own name says SUV (e.g. "EQE 350 4MATIC SUV")
  if (!SUV_FAMILIES.has(key) && !/\bSUV\b/.test(v.model)) return v;
  const classBucket: ClassBucket = LARGE.has(key) ? "suv-large" : "suv-small";
  return { ...v, classBucket, body: "suv" };
}
