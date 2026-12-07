// Collects the official starting MSRP of every Ford Canada trim, from the trim data embedded in ford.ca's model pages.
// Ford's configurator (cab, box, engine options) loads through a protected service we do not use, so each trim has
// its starting price (the base configuration); options cost extra. Run: node scripts/data/official/ford.mjs
import { execFileSync } from "child_process";
import { saveBrand } from "./common.mjs";

// ford.ca answers plain curl but refuses Node's built-in fetch, so pages are read with curl
function get(url) {
  try {
    return execFileSync("curl", ["-s", "-L", "--max-time", "40", "-w", "\n%{http_code}", url], { encoding: "utf8", maxBuffer: 50e6 });
  } catch {
    return "\n000";
  }
}

const SITE = "https://www.ford.ca";
const PATHS = [
  "/trucks/f150/", "/trucks/f150-lightning/", "/trucks/maverick/", "/trucks/ranger/", "/trucks/super-duty/",
  "/suvs/bronco-sport/", "/suvs/bronco/", "/suvs/escape/", "/suvs/explorer/", "/suvs/expedition/", "/suvs/mach-e/",
  "/cars/mustang/", "/trucks/transit-passenger-van-wagon/", "/commercial-trucks/transit-cargo-van/", "/commercial-trucks/e-transit/",
];
const MODEL = {
  "/trucks/f150/": "F-150", "/trucks/f150-lightning/": "F-150 Lightning", "/trucks/maverick/": "Maverick", "/trucks/ranger/": "Ranger",
  "/trucks/super-duty/": "Super Duty", "/suvs/bronco-sport/": "Bronco Sport", "/suvs/bronco/": "Bronco", "/suvs/escape/": "Escape",
  "/suvs/explorer/": "Explorer", "/suvs/expedition/": "Expedition", "/suvs/mach-e/": "Mustang Mach-E", "/cars/mustang/": "Mustang",
  "/trucks/transit-passenger-van-wagon/": "Transit", "/commercial-trucks/transit-cargo-van/": "Transit", "/commercial-trucks/e-transit/": "E-Transit",
};
const clean = (s) => s.replace(/[®™]/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

const rows = [];
const seen = new Set();
for (const path of PATHS) {
  for (const page of [`${path}models/`, path]) {
    const out = get(SITE + page);
    if (!out.endsWith("\n200")) continue;
    const html = out.replace(/\\"/g, '"');
    let found = 0;
    for (const m of html.matchAll(/\{"trimName":"([^"]+)"[\s\S]{0,8000}?"displayName":"([^"]+)"[\s\S]{0,4000}?"baseMsrp":"([\d.]+)","startingAtPrice":"([\d.]+)"/g)) {
      const [, trimRaw, display, base, starting] = m;
      const name = clean(display); // "2026 F-150 XLT"
      const year = Number(name.slice(0, 4));
      let trim = clean(trimRaw);
      let model = MODEL[path];
      // Super Duty trims are named "F-250 XL": the F-number is the model
      const sd = trim.match(/^(F-\d{3})\s+(.+)$/);
      if (sd) [model, trim] = [`${sd[1]} Super Duty`, sd[2]];
      if (model === "E-Transit" || trim.startsWith("E-Transit")) [model, trim] = ["E-Transit", trim.replace(/^E-Transit\s*/, "") || "Cargo Van"];
      const key = `${year}|${model}|${trim}`;
      if (!year || seen.has(key)) continue;
      seen.add(key);
      found++;
      rows.push({
        make: "Ford",
        year,
        model,
        trim,
        package: null,
        code: key,
        msrp: Math.round(Number(base)),
        // starting price = MSRP + freight; when a rebate is already taken off, the difference is not freight
        freight: Number(starting) - Number(base) > 0 ? Math.round(Number(starting) - Number(base)) : null,
        dealerFee: null,
        startingConfig: true, // the cheapest configuration of this trim; cab, box and engine options cost extra
        url: SITE + page,
      });
    }
    if (found) break;
  }
  await new Promise((ok) => setTimeout(ok, 300));
}
saveBrand("ford", rows);
