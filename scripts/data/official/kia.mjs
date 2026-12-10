// Collects every Kia Canada trim with its official Alberta MSRP and freight, from the vehicle list that kia.ca's own
// Build & Price page carries. The Alberta "msrp" there is the price before freight, fees and tax. Run:
// NODE_USE_ENV_PROXY=1 node scripts/data/official/kia.mjs
import { saveBrand } from "./common.mjs";

const URL = "https://www.kia.ca/en/shopping-tools/build-and-price";
const res = await fetch(URL, { headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36" } });
if (!res.ok) throw new Error(`${res.status} ${URL}`);
const html = await res.text();
const attr = html.match(/vehicle-list="([^"]+)"/)?.[1];
if (!attr) throw new Error("Kia vehicle list not found on the Build & Price page");
const unescape = (s) => s.replace(/&#34;/g, '"').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const list = JSON.parse(unescape(attr));

// Kia's engine types, written the way the fuel-rating names are ("Sorento Hybrid", "Sportage Plug-in Hybrid")
const SUFFIX = { HEV: " Hybrid", PHEV: " Plug-in Hybrid" };
const rows = [];
for (const fam of list.vehicles.vehicleFamiliesList) {
  for (const m of fam.models) {
    const year = Number(m.year);
    // Kia's own model names can already carry the engine type ("Carnival HEV", "Niro EV")
    const base = m.model.replace(/\s+(HEV|PHEV|EV)$/i, "");
    const ev = m.engineType === "EV" && !/^EV|^PV/.test(base);
    const model = `${base}${SUFFIX[m.engineType] ?? ""}${ev ? " EV" : ""}`;
    const trims = m.trims.flatMap((t) => [t, ...(t.packages ?? []).map((p) => ({ ...p, isPackage: true, parent: t }))]);
    for (const t of trims) {
      const ab = t.priceDetails?.AB;
      if (!ab?.msrp) continue;
      const name = (t.trimNameEN ?? t.packageTrimNameEN ?? t.trim ?? "").trim();
      const pkg = t.isPackage ? t.packageName : null;
      const driveText = t.performance?.drivetrain ?? t.parent?.performance?.drivetrain ?? "";
      rows.push({
        make: "Kia",
        year,
        model,
        trim: /^[a-z]/.test(name) ? name.toUpperCase() : name,
        package: pkg && !name.includes(pkg) ? pkg : null,
        drive: /AWD|4WD/i.test(`${driveText} ${pkg ?? ""} ${name}`) ? "AWD" : /FWD|RWD/i.test(driveText) ? "2WD" : null,
        code: t.trimCode ?? null,
        msrp: Math.round(ab.msrp),
        freight: ab.dnd ? Math.round(ab.dnd) : null,
        dealerFee: ab.adminFee ? Math.round(ab.adminFee) : null,
        url: URL,
      });
    }
  }
}
saveBrand("kia", rows);
