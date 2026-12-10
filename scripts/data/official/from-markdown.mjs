// Turns the price tables collected by hand in Chrome (scripts/data/official/manual/*.md, one "## Brand" section
// with a Markdown table per brand) into out/<brand>.json files, the same format the automatic collectors write.
// apply-official.mjs then matches them to the fuel-rating rows like any other brand.
//
// Rows are left out, not guessed, when:
// - the price is blank (all-in, dealer-offer or "see dealer" prices were left blank by the collector);
// - the site did not show a model year (most BMW rows, Tesla);
// - only some trims of a model were found and the cheapest one is missing, so the row's starting price would be
//   too high (see PARTIAL below).
import fs from "node:fs";
import path from "node:path";
import { saveBrand } from "./common.mjs";

const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), "manual");

// Models where the list is known to be incomplete at the bottom end: make|year|model as written in the file
const PARTIAL = [
  /^Nissan\|/, // Pathfinder, Frontier and Murano pages show only their top trims
  /^MINI\|/, // only three trims of one body style; the JCW and 4-door would take the Cooper S price
  /^Land Rover\|2026\|/, // one upper trim per model (Velar Autobiography, Evoque Hoxton, Discovery Sport Landmark)
  /^Porsche\|2026\|911$/, // only the Spirit 70 special edition
  /^Volvo\|2027\|EX60$/, // "Plus" and "Ultra" without saying which motor (P6 or P10)
];

// Lists that start above the cheapest trim: rows naming a trim that isn't listed keep their estimate
const INCOMPLETE = new Set(["Porsche|2027|Taycan", "BMW|2027|i5 Sedan", "BMW|2027|i7 Sedan", "BMW|2027|iX3"]);

// The carmaker's model name → our model family (plus words the matcher needs: body, powertrain)
const MODEL = {
  "Chevrolet|Silverado 1500": "Silverado",
  "Chevrolet|Corvette Stingray": "Corvette",
  "Chevrolet|Corvette E-Ray": "Corvette E-Ray Hybrid",
  "Chevrolet|Corvette ZR1X": "Corvette ZR1X Hybrid",
  "Chevrolet|Corvette Grand Sport X": "Corvette Grand Sport X Hybrid",
  "GMC|Sierra 1500": "Sierra",
  "Mercedes-Benz|SL Roadster": "SL-Class",
  "Mercedes-Benz|Mercedes-Maybach GLS": "Maybach",
  "Mercedes-Benz|Mercedes-Maybach S-Class": "Maybach",
  "Porsche|Macan (gas)": "Macan",
};

const num = (s) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : null);
const ascii = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function convert(make, year, rawModel, rawTrim, rawDrive) {
  let model = ascii(MODEL[`${make}|${rawModel}`] ?? rawModel).replace(/\s+SUV$/, "");
  let trim = ascii(rawTrim);
  let pkg = null;
  let desc;
  let variant;
  // A trim named like the model is the base version ("Cayenne" / "Cayenne Electric")
  if (trim === ascii(rawModel) || trim === model) trim = "Base";
  else if (make !== "Mercedes-Benz" && trim.startsWith(`${ascii(rawModel)} `)) trim = `Base ${trim.slice(rawModel.length + 1)}`; // "BRZ (manual)"
  // Packages that don't change the price class ("Turbo GT with Weissach Package")
  const w = trim.match(/^(.*?) with (.*(?:Package|Pkg))$/);
  if (w) [trim, pkg] = [w[1], w[2]];
  // Volkswagen's AWD name; the drive column says it already ("Trendline" and "Trendline 4MOTION" are one trim)
  if (make === "Volkswagen") trim = trim.replace(/\s*4MOTION\b/, "");
  // Cadillac V-Series is its own model in the fuel ratings ("Escalade-V", "LYRIQ-V")
  if (make === "Cadillac" && /^V-Series/.test(trim) && !/-V$/.test(model)) model += "-V";
  // Volvo "B5 Mild hybrid" is a gas car with a small helper battery, not a hybrid
  trim = trim.replace(/\bMild hybrid\b/i, "MHEV");
  // Porsche E-Hybrids plug in
  if (make === "Porsche" && /E-Hybrid/.test(trim)) model += " Plug-in Hybrid";
  // Mercedes trims repeat the model letters ("GLE 450 4MATIC"); the fuel-rating rows don't ("GLE450 4matic")
  if (make === "Mercedes-Benz") {
    const fam = model.replace(/\s+(Coupe|Cabriolet|Sedan|Wagon|Electric)$/, "");
    desc = trim;
    if (/^(AMG GT|[A-Z]{2,3})$/.test(fam)) trim = trim.replace(new RegExp(`\\b${esc(fam)}\\b\\s*`), "").trim();
    // The S-Class is long-wheelbase only in Canada
    trim = trim.replace(/\s+LWB$/, "");
    // Engine number ("GLE 450"): a row named "GLE 450" only takes that engine's trims, and the menu shows the full name
    variant = desc.match(/\b(\d{3}[a-z]?)\b/)?.[1];
  }
  // Land Rover writes the powertrain in brackets ("Dynamic SE (P460e PHEV)", "Autobiography (EV550 Electric)")
  if (make === "Land Rover" && /PHEV/.test(trim)) model += " Plug-in Hybrid";
  else if (make === "Land Rover" && /Electric/.test(trim)) model += " Electric";
  // Land Rover "SV SWB (4.4L V8)": trim SV, package "SWB (4.4L V8)"; a paint colour in brackets is not a package
  if (make === "Land Rover") {
    const m = trim.match(/^(.*?)\s*((?:SWB|LWB)?\s*\(.*\))$/);
    if (m) {
      trim = m[1];
      pkg = /Yellow|Black\)|Grey|White|Red|Blue/.test(m[2]) ? null : m[2].trim();
    }
  }
  // GM trucks: "LT Crew Cab Short Bed" → trim LT, package "Crew Cab Short Bed"
  const cab = trim.match(/^(.*?)\s+((?:Regular|Double|Crew) Cab.*)$/);
  if (cab) [trim, pkg] = [cab[1], cab[2]];
  const drive = /AWD|4WD/.test(rawDrive) ? "AWD" : /FWD|RWD|2WD/.test(rawDrive) ? "2WD" : null;
  if (make === "BMW") {
    // The fuel ratings write "xDrive60" where BMW Canada writes "60 xDrive" (i7); the i3 and iX3 rows use BMW's order
    if (/^i7\b/.test(model)) trim = trim.replace(/^(\d+) xDrive$/, "xDrive$1");
    // The fuel ratings put the iX3, iX4 and iX5 in one "iX" family; keep the number so only "iX3 50 xDrive" rows match
    const ix = model.match(/^iX(\d)$/);
    if (ix) [model, trim, desc, variant] = ["iX", `${ix[1]} ${trim}`, `iX${ix[1]} ${trim}`, ix[1]];
  }
  return { make, year, model, trim, package: pkg, drive, ...(desc ? { desc } : {}), ...(variant ? { variant } : {}) };
}

for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".md"))) {
  const text = fs.readFileSync(path.join(DIR, f), "utf8");
  const brands = new Map();
  const skipped = { noYear: 0, noPrice: 0, partial: 0 };
  let make = null;
  for (const line of text.split("\n")) {
    const h = line.match(/^## (.+)$/);
    if (h) make = h[1].trim();
    if (!make || !/^\|/.test(line) || /^\|\s*(Year|---)/.test(line)) continue;
    const c = line.split("|").slice(1, -1).map((s) => s.trim());
    const [y, model, trim, drv, msrp, freight, admin, url] = c;
    const year = num(y);
    if (!year) { skipped.noYear++; continue; }
    if (!num(msrp) || !trim) { skipped.noPrice++; continue; }
    if (PARTIAL.some((re) => re.test(`${make}|${year}|${model}`))) { skipped.partial++; continue; }
    const row = { ...convert(make, year, model, trim, drv), ...(INCOMPLETE.has(`${make}|${year}|${model}`) ? { incomplete: true } : {}), code: "", msrp: num(msrp), freight: num(freight), dealerFee: num(admin), url };
    if (!brands.has(make)) brands.set(make, []);
    brands.get(make).push(row);
  }
  for (const [m, rows] of brands) saveBrand(m.toLowerCase().replace(/[^a-z]+/g, "-"), rows);
  console.log(`${f}: left out ${skipped.noYear} rows with no model year, ${skipped.noPrice} with no price, ${skipped.partial} from partial lists`);
}
