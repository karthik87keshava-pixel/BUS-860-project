// Collects every Hyundai Canada trim and package with its official Alberta MSRP and freight, from the data
// hyundaicanada.com's own Build & Price uses. Run: NODE_USE_ENV_PROXY=1 node scripts/data/official/hyundai.mjs
import { fetchJson, saveBrand } from "./common.mjs";

const SITE = "https://www.hyundaicanada.com";
const API = `${SITE}/api/backendservice/buildandprice`;
// The service fails on Node's default "accept-language: *", so name a language
const headers = { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36", "accept-language": "en-CA" };

const groups = (await fetchJson(`${API}/GetShowroomsModelJson?language=en&prov=AB`, { headers })).data.models;
const modelIds = [...new Set(groups.flat().map((m) => m.modelId))];
const rows = [];
const seen = new Set();
for (const id of modelIds) {
  const trims = (await fetchJson(`${API}/getShowroomModelTrimsJson?modelId=${id}&prov=AB&language=en`, { headers })).data?.trims ?? [];
  for (const t of trims) {
    // Each trim lists its versions ("Preferred AWD", "Preferred AWD with Trend Package", "Ultimate Plug-in Hybrid AWD")
    const versions = t.subTrims?.length ? t.subTrims.map((s) => ({ id: s.trimID, name: s[" trimName_En"] ?? s.trimName })) : [{ id: t.trimId, name: t.trimNameEn }];
    for (const v of versions) {
      if (!v.id || seen.has(v.id)) continue;
      seen.add(v.id);
      const p = await fetchJson(`${API}/trimallpurchaseOptions?trimId=${v.id.toLowerCase()}&prov=AB&lang=en`, { headers }).catch(() => null);
      if (!p?.msrp) continue;
      const name = String(v.name ?? "").trim();
      const pkg = name.match(/\bwith (.+)$/i)?.[1] ?? null;
      rows.push({
        make: "Hyundai",
        year: Number(t.vehicleYear),
        model: String(t.vehicleName).replace(/\b([A-Z])([A-Z]+)\b/g, (w, a, b) => (/^(IONIQ|N)$/.test(w) ? w : a + b.toLowerCase())),
        trim: pkg ? name.replace(/\s*\bwith .+$/i, "") : name,
        package: pkg,
        drive: /\bAWD\b|HTRAC/i.test(name) ? "AWD" : null,
        code: v.id,
        msrp: Math.round(p.msrp),
        freight: p.delivery ? Math.round(p.delivery) : null,
        url: `${SITE}/en/shopping-tools/buildandprice`,
      });
    }
  }
}
// Hyundai only names the drive on AWD trims: when a model year has AWD trims, the unnamed ones are 2WD
for (const r of rows) {
  if (!r.drive && rows.some((x) => x.model === r.model && x.year === r.year && x.drive === "AWD")) r.drive = "2WD";
}
saveBrand("hyundai", rows);
