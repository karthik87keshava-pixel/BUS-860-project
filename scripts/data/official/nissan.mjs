// Collects Nissan Canada trims and their MSRP from the trim lists that nissan.ca's own model pages show
// (each page carries its trims, versions and prices). Freight is not on these pages, so our default applies.
// Run: NODE_USE_ENV_PROXY=1 node scripts/data/official/nissan.mjs
import { saveBrand } from "./common.mjs";

// Infiniti Canada's pages work the same way: node scripts/data/official/nissan.mjs infiniti
const INFINITI = process.argv[2] === "infiniti";
const SITE = INFINITI ? "https://www.infiniti.ca" : "https://www.nissan.ca";
const MAKE = INFINITI ? "Infiniti" : "Nissan";
const headers = { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36", "accept-language": "en-CA" };
const get = async (url) => {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  await new Promise((ok) => setTimeout(ok, 300));
  return r.text();
};
const unescape = (s) => s.replace(/&#34;|&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const home = await get(`${SITE}/`);
const pages = [...new Set([...home.matchAll(/href="(\/vehicles\/[a-z-]+\/[a-z0-9-]+\.html)"/g)].map((m) => m[1]))];
// These pages show only their top trims (the Pathfinder page starts at Rock Creek), so their cheapest listed price
// is not the model's starting price: left to the estimate until the full trim list can be read
const PARTIAL = /\/(pathfinder|frontier|murano)\.html$/;
const rows = [];
const seen = new Set();
for (const page of pages.filter((p) => !PARTIAL.test(p))) {
  const html = await get(`${SITE}${page}`).catch((e) => (console.warn(e.message), ""));
  for (const m of html.matchAll(/data-vehicle-json="([^"]+)"/g)) {
    let list;
    try {
      list = JSON.parse(unescape(m[1]));
    } catch {
      continue;
    }
    for (const v of list) {
      const price = Number(v.price);
      const year = Number(String(v.modelName).match(/^(\d{4})/)?.[1]);
      if (!price || !year || seen.has(v.versionCode ?? `${v.modelName}|${v.trimName}|${v.versionName}`)) continue;
      seen.add(v.versionCode ?? `${v.modelName}|${v.trimName}|${v.versionName}`);
      const model = String(v.modelName).replace(/^\d{4}\s+/, "").replace(/[®™]/g, "").replace(/^(Nissan|INFINITI)\s+/i, "").trim();
      // Infiniti repeats the model in the trim and version ("QX60 LUXE")
      const strip = (x) => String(x ?? "").replace(new RegExp(`^${model}\\s+`, "i"), "").trim();
      const trim = strip(v.trimName);
      const version = strip(v.versionName).toLowerCase() === trim.toLowerCase() ? "" : strip(v.versionName);
      rows.push({
        make: MAKE,
        year,
        model,
        // Nissan writes trims in capitals ("SV MOONROOF"); the version is the drive or battery ("AWD", "e-4ORCE")
        trim: trim.replace(/\b([A-Z])([A-Z]+)\b/g, (w, a, b) => (/^(SV|SL|SR|PRO|LE|XE|NISMO|AWD|FWD|RWD|4WD|4X4|E)$/.test(w) ? w : a + b.toLowerCase())),
        package: version && !/^(AWD|FWD|2WD|4WD|4X4|4X2|RWD)$/i.test(version) ? version : null,
        drive: /AWD|4WD|4X4|e-4ORCE/i.test(version) ? "AWD" : /FWD|2WD|4X2|RWD/i.test(version) ? "2WD" : null,
        code: v.versionCode ?? null,
        msrp: Math.round(price),
        url: `${SITE}${page}`,
      });
    }
  }
}
saveBrand(INFINITI ? "infiniti" : "nissan", rows);
