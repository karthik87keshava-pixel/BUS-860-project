// Server-only access to the vehicle list (src/data/vehicles.json, built by npm run data:refresh).
// Loaded once per server instance; search runs in memory, which is fast for ~17,600 rows.
import "server-only";
import raw from "@/data/vehicles.json";
import { defaultCondition, defaultShared, resolveColumn } from "./calc";
import { fixClass } from "./class-fixes";
import { closestWord, parseQuery, POPULAR } from "./search-query";
import { currentYear } from "./site";
import type { Vehicle } from "./vehicle-types";

// NRCan files some crossovers under car classes; those are put back with the SUVs (see class-fixes.ts)
const vehicles = (raw as unknown as Vehicle[]).map(fixClass);
const byId = new Map(vehicles.map((v) => [v.id, v]));

// Words we search in, e.g. ["2024","honda","civic","hatchback","2.0","l","4","cyl","cvt","hybrid"]
const words = vehicles.map((v) =>
  `${v.year} ${v.make} ${v.family} ${v.model} ${v.fuelType === "ev" ? "ev electric" : v.fuelType === "phev" ? "phev plug-in hybrid" : v.fuelType === "hybrid" ? "hybrid" : v.fuelType} ${v.body} ${v.body === "truck" ? "pickup" : ""}`
    .toLowerCase()
    .split(/[\s\-/()·]+/)
    .filter(Boolean)
    // also "f150" for "F-150", "cx5" for "CX-5"
    .concat(`${v.family} ${v.model}`.toLowerCase().split(/\s+/).filter((x) => x.includes("-")).map((x) => x.replace(/-/g, ""))),
);

export function getVehicle(id: string): Vehicle | undefined {
  return byId.get(id);
}

export interface SearchHit {
  id: string;
  year: number;
  make: string;
  family: string;
  model: string;
  version: string;
  fuelType: Vehicle["fuelType"];
  msrp: number;
  price: number; // what it costs today: the MSRP if sold new, else the estimated used price
  used: boolean;
}

// Everything below that depends on today's date is rebuilt when the calendar year changes, so a long-running
// server does not keep last year's "new" and "used" or last year's prices.
let year = 0;
let today = defaultShared(currentYear());
let soldNew: boolean[] = [];
const prices: number[] = []; // today's price per vehicle, worked out only when a search needs it
function refreshYear() {
  const y = currentYear();
  if (y === year) return;
  year = y;
  today = defaultShared(y);
  soldNew = vehicles.map((v) => defaultCondition(v, y) === "new");
  prices.length = 0;
}
/** Today's price as the comparison would pre-fill it for a cash purchase. */
function priceToday(v: Vehicle): { price: number; used: boolean } {
  refreshYear();
  const c = resolveColumn(v, today, "cash");
  return { price: c.price, used: c.condition === "used" };
}

const hit = (v: Vehicle): SearchHit => ({
  id: v.id,
  year: v.year,
  make: v.make,
  family: v.family,
  model: v.model,
  version: v.version,
  fuelType: v.fuelType,
  msrp: v.msrp,
  ...priceToday(v),
});

// ---------- search ----------
const rank = new Map(POPULAR.map((k, i) => [k, i]));
const rankOf = (v: Vehicle) => rank.get(`${v.make}|${v.family}`) ?? 1000;
// Every word of four letters or more that appears in a vehicle name, with how many vehicles use it (for spelling slips)
const known = new Map<string, number>();
words.forEach((w) => new Set(w).forEach((x) => x.length >= 4 && !/\d/.test(x) && known.set(x, (known.get(x) ?? 0) + 1)));
const priceAt = (i: number) => (prices[i] ??= priceToday(vehicles[i]).price);

export interface SearchResult {
  results: SearchHit[];
  total: number; // how many vehicles match in all
  corrected: string[]; // words we read differently from how they were typed, e.g. "corolla" for "corola"
}

/**
 * Type-ahead search. Every word typed must start a word in the vehicle's name ("2024 civic hybrid"); kinds of vehicle,
 * fuel, "used", "cheap" and "under 30000" narrow the list; a misspelled word is read as the closest known one.
 * Common cars come first, then newest first.
 */
export function searchVehicles(q: string, limit = 30, maxPrice?: number): SearchResult {
  refreshYear();
  const p = parseQuery(q);
  const corrected: string[] = [];
  // "rav 4", "f 150", "cx 5": a short number or letter typed after a space belongs to the word before it when
  // together they start a real name
  const typed: string[] = [];
  for (const t of p.words) {
    const joined = typed.length ? typed[typed.length - 1] + t : "";
    if (joined && t.length <= 3 && words.some((w) => w.some((x) => x.startsWith(joined)))) typed[typed.length - 1] = joined;
    else typed.push(t);
  }
  const tokens = typed.map((t) => {
    if (words.some((w) => w.some((x) => x.startsWith(t)))) return t;
    const fix = closestWord(t, known);
    if (fix) corrected.push(fix);
    return fix ?? t;
  });
  const cap = Math.min(maxPrice ?? Infinity, p.maxPrice ?? Infinity);
  if (!tokens.length && !p.year && !p.bodies && !p.fuels && p.used === undefined && !p.awd && !p.cheapest && cap === Infinity) return { results: [], total: 0, corrected };
  const found: number[] = [];
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const w = words[i];
    if (p.year && v.year !== p.year) continue;
    if (p.bodies && !p.bodies.includes(v.body)) continue;
    if (p.fuels && !(p.fuels as string[]).includes(v.fuelType)) continue;
    if (p.used !== undefined && p.used === soldNew[i]) continue;
    if (p.awd && v.drive !== "AWD/4WD") continue;
    if (!tokens.every((t) => w.some((x) => x.startsWith(t)))) continue;
    if (cap !== Infinity && priceAt(i) > cap) continue;
    found.push(i);
  }
  // Without a year or new/used word, cars sold new come before older model years of the same search
  const mixAges = !p.year && p.used === undefined;
  found.sort((a, b) =>
    p.cheapest
      ? priceAt(a) - priceAt(b) || rankOf(vehicles[a]) - rankOf(vehicles[b])
      : (mixAges ? Number(soldNew[b]) - Number(soldNew[a]) : 0) || rankOf(vehicles[a]) - rankOf(vehicles[b]) || vehicles[b].year - vehicles[a].year || vehicles[a].msrp - vehicles[b].msrp,
  );
  // A few vehicles appear twice in the source data with the same name, engine and price; show each once
  const seen = new Set<string>();
  const unique = found.filter((i) => {
    const v = vehicles[i];
    const key = `${v.year}|${v.make}|${v.model}|${v.version}|${v.msrp}`;
    return seen.has(key) ? false : (seen.add(key), true);
  });
  return { results: unique.slice(0, limit).map((i) => hit(vehicles[i])), total: unique.length, corrected };
}

/** Options for the step-by-step pickers: Year → Make → Model (family) → Version. */
export function pickerOptions(year?: number, make?: string, family?: string) {
  if (!year) return { years: [...new Set(vehicles.map((v) => v.year))].sort((a, b) => b - a) };
  const inYear = vehicles.filter((v) => v.year === year);
  if (!make) return { makes: [...new Set(inYear.map((v) => v.make))].sort((a, b) => a.localeCompare(b)) };
  const inMake = inYear.filter((v) => v.make === make);
  if (!family) return { families: [...new Set(inMake.map((v) => v.family))].sort((a, b) => a.localeCompare(b)) };
  return {
    versions: inMake
      .filter((v) => v.family === family)
      .sort((a, b) => a.msrp - b.msrp)
      .map(hit),
  };
}

export const DATA_INFO = {
  count: vehicles.length,
  makes: new Set(vehicles.map((v) => v.make)).size,
  families: new Set(vehicles.map((v) => `${v.make}|${v.family}`)).size,
  verifiedPrices: vehicles.filter((v) => v.msrpStatus === "verified").length,
  byFuel: vehicles.reduce<Record<string, number>>((a, v) => ((a[v.fuelType] = (a[v.fuelType] ?? 0) + 1), a), {}),
  firstYear: Math.min(...vehicles.map((v) => v.year)),
  lastYear: Math.max(...vehicles.map((v) => v.year)),
};
