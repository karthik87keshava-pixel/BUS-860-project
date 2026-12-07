// Gives every row in src/data/vehicles.json its insurance claim-cost indexes from the Insurance Bureau of Canada's
// "How Cars Measure Up" 2026 (scripts/data/ibc/hcmu-2026.csv, made from IBC's spreadsheet by xlsm-to-csv.py).
// IBC indexes compare each model year's claim cost per insured vehicle with the average (100 = average) for
// collision, comprehensive (incl. theft) and accident benefits (injury).
//
// Matching, per coverage:
//   1. same make and model (whole words, hyphens ignored: "F-150" = "F150", "CX-5" is not "CX-50"), same power
//      type, same drive when IBC splits by drive; the same model year, or the nearest year up to 3 years away
//   2. otherwise IBC's average for the same power type and body style over the 5 model years up to this one
// Run: node scripts/data/apply-ibc.mjs
import fs from "fs";
import path from "path";

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "../..");
const VEHICLES = path.join(ROOT, "src/data/vehicles.json");
const CSV = path.join(ROOT, "scripts/data/ibc/hcmu-2026.csv");

const POWER = { "Gasoline/Diesel": ["gas", "diesel"], Hybrid: ["hybrid"], "Plug-In Hybrid": ["phev"], "Battery Electric": ["ev"], "Electric+Gasoline Generator": ["phev"] };
const BODY = { sedan: "4D", hatchback: "4D", wagon: "WGN", coupe: "2D", convertible: "2D", suv: "SUV", truck: "PU", van: "VAN" };
const FUEL_LABEL = { gas: "gas", diesel: "diesel", hybrid: "hybrid", phev: "plug-in hybrid", ev: "electric" };
const BODY_LABEL = { "4D": "cars", "2D": "coupes", WGN: "wagons", SUV: "SUVs", PU: "pickups", VAN: "vans" };
const COVERAGES = ["collision", "comprehensive", "ab"];

const tokens = (s) => String(s).toUpperCase().replace(/-/g, "").split(/[\s/]+/).filter(Boolean);

const lines = fs.readFileSync(CSV, "utf8").trim().split("\n");
const head = lines.shift().split(",");
const ibc = lines.map((l) => {
  const c = l.split(",");
  const r = Object.fromEntries(head.map((h, i) => [h, c[i]]));
  const num = (x) => (x === "" || x === undefined ? null : Number(x));
  const t = tokens(r.model);
  return {
    make: r.make.toUpperCase(),
    tokens: t,
    drive: t.some((x) => /^(AWD|4WD|4X4)$/.test(x)) ? "AWD/4WD" : t.some((x) => /^(2WD|FWD|RWD)$/.test(x)) ? "2WD" : null,
    body: r.body,
    year: Number(r.year),
    fuels: POWER[r.power] ?? [],
    collision: num(r.collision),
    comprehensive: num(r.comprehensive),
    ab: num(r.ab),
    label: `${r.year} ${r.make} ${r.model}`,
  };
});
const byMake = new Map();
for (const r of ibc) {
  if (!byMake.has(r.make)) byMake.set(r.make, []);
  byMake.get(r.make).push(r);
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** IBC rows of the same model and power type as vehicle v, any year: [same drive, any drive] or [any drive]. */
function sameModel(v) {
  const make = v.make.toUpperCase();
  let fam = tokens(v.family);
  if (fam[0] === tokens(v.make)[0] && fam.length > 1) fam = fam.slice(1); // "Ram 1500" → "1500"
  const list = (byMake.get(make) ?? []).filter((r) => fam.every((t, i) => r.tokens[i] === t) && r.fuels.includes(v.fuelType));
  // Same drive first (when IBC splits the model by drive); any drive if that gives no recent data
  const drives = new Set(list.map((r) => r.drive ?? "none"));
  return drives.size > 1 ? [list.filter((r) => (r.drive ?? "2WD") === v.drive), list] : [list];
}

const groupCache = new Map();
function groupAverage(fuel, body, year, cov) {
  const k = `${fuel}|${body}|${year}|${cov}`;
  if (!groupCache.has(k)) {
    const xs = ibc.filter((r) => r.fuels.includes(fuel) && r.body === body && r.year <= year && r.year > year - 5 && r[cov] !== null).map((r) => r[cov]);
    groupCache.set(k, xs.length >= 3 ? mean(xs) : null);
  }
  return groupCache.get(k);
}

const vehicles = JSON.parse(fs.readFileSync(VEHICLES, "utf8"));
const count = { exact: 0, near: 0, group: 0, none: 0 };
for (const v of vehicles) {
  delete v.ins;
  const lists = sameModel(v);
  const out = {};
  let basis = null;
  for (const cov of COVERAGES) {
    const recent = (rows) => rows.filter((r) => r[cov] !== null && Math.abs(r.year - v.year) <= 3);
    const withData = lists.map(recent).find((x) => x.length) ?? [];
    if (withData.length) {
      const gap = Math.min(...withData.map((r) => Math.abs(r.year - v.year)));
      // nearest year; when two years are equally near, prefer the older one (it has more claims behind it)
      const yr = withData.filter((r) => Math.abs(r.year - v.year) === gap).map((r) => r.year).sort((a, b) => a - b)[0];
      const pick = withData.filter((r) => r.year === yr);
      out[cov] = Math.round(mean(pick.map((r) => r[cov])));
      basis ??= gap === 0 ? `IBC ${pick[0].label}` : `IBC ${pick[0].label} (nearest model year with data)`;
      continue;
    }
    const body = BODY[v.body] ?? "4D";
    const g = groupAverage(v.fuelType, body, v.year, cov) ?? groupAverage(v.fuelType === "diesel" ? "gas" : v.fuelType, body, Math.max(v.year, 2015), cov);
    if (g !== null) {
      out[cov] = Math.round(g);
      basis ??= `IBC average for ${FUEL_LABEL[v.fuelType]} ${BODY_LABEL[body]}, model years ${Math.max(v.year, 2015) - 4}–${Math.max(v.year, 2015)}`;
    }
  }
  if (COVERAGES.every((c) => out[c] !== undefined)) {
    v.ins = { col: out.collision, comp: out.comprehensive, ab: out.ab, basis };
    count[basis.includes("average") ? "group" : basis.includes("nearest") ? "near" : "exact"]++;
  } else count.none++;
}
fs.writeFileSync(VEHICLES, JSON.stringify(vehicles));
console.log("Insurance indexes:", count);
