// Collects every Toyota (or Lexus) Canada trim and package with its official MSRP, from toyota.ca's own Build & Price data.
// Alberta prices on toyota.ca include freight and dealer fees; we subtract the Alberta fees toyota.ca lists for the
// same series, so the result is the MSRP the brochure shows. Run: node scripts/data/official/toyota.mjs
import { fetchJson, saveBrand } from "./common.mjs";

// Lexus Canada runs on the same system: node scripts/data/official/toyota.mjs lexus
const LEXUS = process.argv[2] === "lexus";
const SITE = LEXUS ? "https://www.lexus.ca" : "https://www.toyota.ca";
const B = LEXUS ? { slug: "lexus", code: "LEX", dam: "LEXUS", make: "Lexus" } : { slug: "toyota", code: "TOY", dam: "TOYOTA", make: "Toyota" };
const GQL = `${SITE}/graphql/execute.json/tcidigital`;
const enc = (s) => encodeURIComponent(s).replace(/%2F/g, "%2F");
const YEARS = [2025, 2026, 2027];

const series = (await fetchJson(`${GQL}/BnP-get-series-${B.slug}%3b.json`)).data.brandV2ByPath.item.seriesFragmentPath;
const rows = [];
for (const s of series) {
  const name = s.tciSeriesDescriptionEn?.plaintext;
  for (const year of YEARS) {
    const priced = await fetchJson(`${SITE}/bin/api/price_calculation/${B.slug}/prices.json?brand=${B.code}&series=${s.seriesCode}&year=${year}&province=AB`).catch(() => null);
    const models = priced?.AB?.[year]?.[s.seriesCode];
    if (!models || !Object.keys(models).length) continue;
    const pop = await fetchJson(`${SITE}/bin/api/price_calculation/pop_up_prices.json?brand=${B.code}&series=${s.seriesCode}&year=${year}`).catch(() => null);
    const ab = pop?.prices?.find((p) => p.provinceCode === "AB");
    const fees = ab?.taxes ?? [];
    // Some Alberta models come with a mandatory accessory (a block heater), included in the all-in price
    const mandatory = (ab?.mandatoryAccessory ?? []).reduce((a, m) => a + (m.amount || 0) + (m.nonResidualizableAmount || 0), 0);
    const mandatoryName = (ab?.mandatoryAccessory ?? []).filter((m) => (m.amount || 0) + (m.nonResidualizableAmount || 0) > 0).map((m) => m.nameEn).join(", ") || null;
    const fee = (code) => fees.find((f) => f.code === code)?.amount ?? 0;
    // Every listed Alberta fee is inside the all-in price except the $4 PPSA service fee
    const allFees = fees.reduce((a, f) => a + (f.type === "price" && f.code !== "PPSASF" ? f.amount : 0), 0);
    for (const [modelCode, packages] of Object.entries(models)) {
      const m = (await fetchJson(`${GQL}/BnP-get-models%3BmodelPath%3D${enc(`/content/dam/tcidigital/vehicle-fragments/${B.dam}/${s.seriesCode}/${year}-${modelCode.toLowerCase()}-models`)}%3b.json`).catch(() => null))?.data?.modelV2ByPath?.item;
      for (const pk of packages) {
        // Use the package address the model itself lists; fall back to the usual naming
        const listed = (m?.packagesFragmentPath ?? []).find((x) => x.packageSuffixCode === pk.packageCode)?._path;
        const pkgPath = listed ?? `/content/dam/tcidigital/vehicle-fragments/${B.dam}/${s.seriesCode}/${modelCode}/${year}/packages-${pk.packageCode.toLowerCase()}-${modelCode.toLowerCase()}`;
        const pkg = pk.basePackage
          ? null
          : (await fetchJson(`${GQL}/BnP-get-package%3BpackagePath%3D${enc(pkgPath)}%3b.json`).catch(() => null))?.data?.packageV2ByPath?.item;
        const allIn = pk.vehicleStartPrice?.amount;
        if (!allIn) continue;
        const pkgName = pkg?.packageSuffixDescriptionEn?.plaintext ?? (pk.basePackage ? null : `Package ${pk.packageCode}`);
        // Lexus grades are internal codes ("STD", "LUXURY"); its packages are the names buyers see ("F SPORT 2")
        const lexName = LEXUS ? [m?.modelDescriptionEn?.plaintext, pkgName].filter(Boolean).join(" ") : null;
        rows.push({
          make: B.make,
          year,
          model: name,
          trim: LEXUS ? (pkgName ?? "Base") : (m?.grade ?? modelCode),
          package: LEXUS ? null : pkgName,
          // Toyota lists the drive in each model's key features ("Electronic On-Demand All-wheel Drive")
          drive: /all-wheel drive|\bAWD\b|\b4WD\b|4x4|four-wheel drive/i.test(m?.keyFeaturesFragmentPath?.keyFeatureEn?.html ?? "") || /4X4|AWD/.test(name) ? "AWD" : null,
          body: m?.bodyType ?? null,
          // Toyota's own full name of this version, e.g. "Tacoma SR5 4x4 Double Cab 6ft" (used for menu labels)
          desc: lexName ?? m?.modelDescriptionEn?.plaintext ?? null,
          ...(LEXUS ? { variant: (m?.modelDescriptionEn?.plaintext ?? "").match(/(?:^|\s)(\d{3}[a-z]{0,2}\+?)(?=\s|$)/i)?.[1] ?? null } : {}),
          transmission: m?.transmission ?? null,
          engine: m?.engine ?? null,
          code: `${modelCode}-${pk.packageCode}`,
          msrp: Math.round(allIn - allFees - mandatory),
          ...(mandatory ? { albertaMandatory: Math.round(mandatory * 100) / 100, albertaMandatoryName: mandatoryName } : {}),
          freight: fee("FPD") || null,
          dealerFee: fee("DRF") || null,
          url: `${SITE}/en/build-price/`,
        });
      }
    }
  }
}
saveBrand(B.slug, rows);
