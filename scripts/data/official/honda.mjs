// Collects every Honda (and Acura) Canada trim with its official MSRP and freight/PDI, from the price service that
// honda.ca / acura.ca's own Build & Price tool calls. Run: node scripts/data/official/honda.mjs
import { createRequire } from "module";
import { saveBrand } from "./common.mjs";

const req = createRequire(new URL("../../../package.json", import.meta.url));

/** Model keys and years offered in each brand's "build your" tool (read from the tool's own links). */
async function modelList(page) {
  const { chromium } = req("playwright");
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(page, { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(8000);
  for (let i = 0; i < 10; i++) {
    await p.mouse.wheel(0, 1200);
    await p.waitForTimeout(400);
  }
  const links = await p.$$eval("a", (as) => as.map((a) => a.href));
  await b.close();
  const seen = new Set();
  return links
    .map((h) => h.match(/model_key=([^&#]+)&model_year=(\d{4})/))
    .filter(Boolean)
    .map((m) => ({ modelKey: m[1], modelYear: m[2] }))
    .filter((m) => !seen.has(`${m.modelKey}${m.modelYear}`) && seen.add(`${m.modelKey}${m.modelYear}`));
}

const UPPER = new Set(["ex", "lx", "se", "si", "2wd", "awd", "4wd", "a", "spec", "gt", "hev"]);
/** "ex_l_hybrid_10952" → "EX-L Hybrid"; "trailsport_touring_10958" → "TrailSport Touring" */
export function trimName(key) {
  const words = key.replace(/_\d+$/, "").split("_");
  const out = [];
  for (const w of words) {
    if (w === "l" && out.length) out[out.length - 1] += "-L";
    else if (UPPER.has(w)) out.push(w.toUpperCase());
    else if (w === "trailsport") out.push("TrailSport");
    else if (w === "type") out.push("Type");
    else if (w === "mt") out.push("Manual");
    else out.push(w.charAt(0).toUpperCase() + w.slice(1));
  }
  return out.join(" ");
}

const MODEL_NAMES = {
  civic_sedan: "Civic Sedan", civic_sedan_si: "Civic Si Sedan", civic_hatchback: "Civic Hatchback", civic_type_r: "Civic Type R",
  accord_sedan: "Accord", prelude: "Prelude", prologue: "Prologue", hr_v: "HR-V", "cr-v": "CR-V", passport: "Passport",
  pilot: "Pilot", odyssey: "Odyssey", ridgeline: "Ridgeline", integra: "Integra", integra_type_s: "Integra Type S", adx: "ADX", mdx: "MDX",
  mdx_type_s: "MDX Type S", rdx: "RDX", tlx: "TLX", tlx_type_s: "TLX Type S", zdx: "ZDX", rsx: "RSX",
};
const modelName = (k) => MODEL_NAMES[k] ?? k.split(/[_-]/).map((w) => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(" ");

async function brand({ make, letter, site, page }) {
  const models = await modelList(page);
  const r = await fetch(`https://api.honda.ca/financials-worksheets/${letter}/Live/website/price-calculator/AB`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", referer: site },
    body: JSON.stringify(models),
  });
  if (!r.ok) throw new Error(`${make}: ${r.status}`);
  const d = await r.json();
  const rows = [];
  // The service answers in the same order as the request, so each answer's year is the year we asked for
  d.Models.forEach((m, i) => {
    const year = Number(models[i]?.modelYear);
    for (const t of m.Trims) {
      for (const x of t.Transmissions) {
        rows.push({
          make,
          year,
          model: modelName(m.ModelKey),
          // a trim keyed like the model itself ("adx_123") is the base version
          trim: t.Key.replace(/_\d+$/, "") === m.ModelKey ? "Base" : trimName(t.Key),
          package: null,
          transmission: x.Key.replace(/^\d+-/, ""),
          code: `${m.ModelKey}-${t.Key}-${x.Id}`,
          msrp: Math.round(x.Msrp),
          freight: Math.round(t.FreightPdiCost) || null,
          dealerFee: null,
          url: page,
        });
      }
    }
  });
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  saveBrand("honda", await brand({ make: "Honda", letter: "H", site: "https://www.honda.ca/", page: "https://www.honda.ca/en/buildyourhonda" }));
  saveBrand("acura", await brand({ make: "Acura", letter: "A", site: "https://www.acura.ca/", page: "https://www.acura.ca/en/buildyouracura" }));
}
