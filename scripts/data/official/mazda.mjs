// Collects every Mazda Canada trim (and factory package) with its official MSRP and freight/PDE, for Alberta,
// from the price service that mazda.ca's own Build & Price tool calls. Run: node scripts/data/official/mazda.mjs
import { fetchJson, saveBrand } from "./common.mjs";

const API = "https://n8xgyscaa3.execute-api.ca-central-1.amazonaws.com/prod/api";
const Q = "prov_code=AB&lang_code=en";
const SITE = "https://www.mazda.ca/en/shopping/build-and-price/";

/** "2026 MAZDA CX-70 PLUG-IN HYBRID" + engine → a model name in the style of the fuel-rating rows. */
function modelName(title, engine) {
  let t = title.replace(/^\d{4}\s+/, "").replace(/^MAZDA\s+/i, "");
  t = t.replace(/\bMILD HYBRID\b.*$/i, "").trim(); // mild hybrids are rated as gas cars
  t = t.replace(/PLUG-IN HYBRID/i, "Plug-in Hybrid").replace(/\bHYBRID\b/, "Hybrid");
  t = t.replace(/^Mazda3 Sport$/i, "Mazda3 5-Door").replace(/^Mazda3$/i, "Mazda3 4-Door");
  t = t.replace(/^MX-5 RF$/i, "MX-5 RF").replace(/\bSOFT TOP\b/i, "").trim();
  // Turbo and high-output engines are separate fuel-rating rows, so they are separate models here
  if (/high output/i.test(engine)) t += " High Power";
  else if (/turbo/i.test(engine) && !/CX-70|CX-90/.test(t)) t += " Turbo";
  return t;
}

const years = (await fetchJson(`${API}/ModelYears?${Q}`)).data.model_years;
const rows = [];
for (const my of years) {
  const year = Number(my.year.url_slug);
  const carline = my.carline.url_slug;
  const trims = (await fetchJson(`${API}/Trims/${year}/${carline}/?${Q}`).catch(() => null))?.data?.trims ?? [];
  // The same carline/year can list one powertrain only (e.g. CX-70 PHEV vs mild hybrid): keep the trims of this title
  for (const t of trims) {
    const slug = t.trim_type?.url_slug;
    if (!slug) continue;
    const models = (await fetchJson(`${API}/EngineModels/${year}/${carline}/${slug}/?${Q}`).catch(() => null))?.data?.models ?? [];
    for (const m of models) {
      const fees = m.financial?.fees ?? [];
      const fee = (re) => fees.filter((f) => re.test(f.title)).reduce((a, f) => a + f.price, 0);
      const base = {
        make: "Mazda",
        year,
        // CX-70 / CX-90 GT-P and Signature use the 340 hp high-output inline 6 (Mazda Canada spec sheets),
        // which NRCan rates separately as "(High Power)"
        model: modelName(my.title, m.engine?.short_description ?? "") + (/^\d{4} MAZDA CX-[79]0 MILD/i.test(my.title) && /^(GT-P|Signature)$/.test(t.trim_type.name) ? " High Power" : ""),
        trim: t.trim_type.name,
        drive: /AWD|4WD/i.test(m.drivetrain?.label ?? "") ? "AWD" : "FWD",
        engine: m.engine?.short_description ?? null,
        title: m.title, // full version name, kept for reference (too long for a menu label)
        freight: Math.round(fee(/^Freight$|^PDE$/i)) || null,
        dealerFee: Math.round(fee(/Administration/i)) || null,
        url: SITE,
      };
      if (!m.financial?.msrp) continue;
      rows.push({ ...base, package: null, code: `${m.model_code}-${m.option_code}`, msrp: Math.round(m.financial.msrp) });
      // Factory packages (e.g. "Premium Package") are priced as whole cars
      const pk = (await fetchJson(`${API}/Packages/${m.model_code}/${m.option_code}/?${Q}`).catch(() => null))?.data?.packages ?? [];
      for (const p of pk) {
        if (!p.financial?.msrp || p.financial.msrp === m.financial.msrp) continue;
        const name = p.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
        rows.push({ ...base, package: name, code: `${m.model_code}-${p.option_code}`, msrp: Math.round(p.financial.msrp) });
      }
    }
  }
}
// One row per code (a code can show under two titles)
const seen = new Set();
saveBrand("mazda", rows.filter((r) => !seen.has(`${r.year}${r.code}`) && seen.add(`${r.year}${r.code}`)));
