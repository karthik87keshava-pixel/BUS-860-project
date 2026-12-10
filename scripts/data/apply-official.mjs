// Puts the official Canadian trims and prices (collected by scripts/data/official/*.mjs from each carmaker's own
// website) onto the matching fuel-rating rows in src/data/vehicles.json. Run after data:prices.
//
// A fuel-rating row (from NRCan / US EPA) is one engine and drive, not one trim. So each row gets a list of the
// official trims it can be: same make, model year and model, the same powertrain (plug-in, hybrid, electric, gas) and,
// when the carmaker names it, the same drive (2WD / AWD). If the row's own name already names a trim
// ("RAV4 Plug-in Hybrid AWD XSE", "F-150 Raptor 4X4"), it gets that trim only; generic rows get the trims that no
// sibling row claims. The row's price becomes its cheapest official trim; the user picks the exact trim on the site.
import fs from "node:fs";
import path from "node:path";

const VEHICLES = path.resolve("src/data/vehicles.json");
const OUT = path.resolve("scripts/data/official/out");
const SOURCE_NAME = { Toyota: "Toyota Canada Build & Price", Honda: "Honda Canada Build & Price", Ford: "Ford Canada model pages", Acura: "Acura Canada Build & Price", Mazda: "Mazda Canada Build & Price", Lexus: "Lexus Canada Build & Price", Kia: "Kia Canada Build & Price", Hyundai: "Hyundai Canada Build & Price", Nissan: "Nissan Canada model pages", Infiniti: "Infiniti Canada model pages" };

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const words = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function powertrain(text) {
  const t = text.toLowerCase();
  if (/plug-?in|phev|prime\b/.test(t)) return "phev";
  if (/hybrid|\bhev\b|powerboost/.test(t)) return "hybrid";
  if (/electric|\bev\b|lightning|mach-e|prologue|e-transit|\bbz\b|bz woodland|mirai/.test(t)) return "ev";
  return null;
}
function drive(text) {
  const t = ` ${text.toLowerCase()} `;
  if (/\b(awd|4wd|4x4|xdrive|4matic|quattro)\b/.test(t)) return "AWD/4WD";
  if (/\b(2wd|fwd|rwd|4x2)\b/.test(t)) return "2WD";
  return null;
}
const BODY_WORDS = { sedan: "sedan", hatchback: "hatchback", coupe: "coupe", convertible: "convertible", cabriolet: "convertible", roadster: "convertible", wagon: "wagon" };

const official = [];
for (const f of fs.existsSync(OUT) ? fs.readdirSync(OUT) : []) {
  if (!f.endsWith(".json")) continue;
  const d = JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8"));
  for (const r of d.rows) official.push({ ...r, checked: d.checked });
}

const vehicles = JSON.parse(fs.readFileSync(VEHICLES, "utf8"));
for (const v of vehicles) delete v.trims;

// Official trims grouped by make + year
const byMakeYear = new Map();
for (const o of official) {
  const k = `${o.make}|${o.year}`;
  if (!byMakeYear.has(k)) byMakeYear.set(k, []);
  byMakeYear.get(k).push(o);
}

// Performance versions are their own price class
const PERF = /\b(N(?! Line)(?=\s|$)|Type R|Type S|Raptor R|TRD Pro|GR(?! SPORT)\b|Nismo|NISMO|SRT|Hellcat|AMG|RS ?\d?|Z06|ZL1|SS|Shelby|Dark Horse|Trackhawk|V-Series|Blackwing|Turbo GT|Maybach|Wilderness|SVR|Bison|AEV)\b/i;
const hasPhrase = (text, phrase) => ` ${words(text)} `.includes(` ${words(phrase)} `);

/** Official trims of the right model for row v (before powertrain / drive / trim-name filters). */
function sameModel(v, pool) {
  const fam = norm(v.family);
  const model = words(v.model).replace(/\bsb\b/, "sportback").split(" "); // Audi writes "Q6 e-tron SB" for Sportback
  // Whole words only: "CX-50" is not "CX-5", "Mazda3 5-Door" is not "4-Door"
  const fw = words(v.family);
  const candidates = pool.filter((o) => {
    const ow = words(o.model);
    // A family named after a performance version ("IONIQ 5 N") is not the regular model ("IONIQ 5")
    if (fw.startsWith(`${ow} `) && PERF.test(v.family.slice(o.model.length))) return false;
    // A shorter official name only fits when the missing words are powertrain words ("Bolt" for "Bolt EV"):
    // "Range Rover" is not the "Range Rover Sport", "Atlas" is not the "Atlas Cross Sport"
    // ...and only when we have no model family of that shorter name ("Sierra" is the gas truck, not the "Sierra EV")
    const shorter = fw.startsWith(`${ow} `) && fw.slice(ow.length).trim().split(" ").every((w) => /^(ev|electric|hybrid|phev)$/.test(w)) && !families.has(`${v.make}|${v.year}|${ow}`);
    return ow === fw || ow.startsWith(`${fw} `) || shorter || norm(o.model) === fam;
  });
  // Official model names can carry extra words ("Civic Hatchback", "RAV4 Plug-in Hybrid", "Civic Si Sedan").
  // Keep a model only if each extra word is in the row's own name, is a powertrain word, or matches the body.
  const PT = /^(plug|in|hybrid|electric|all|phev|ev)$/; // "all" as in Lexus "RZ All-Electric"
  const extraOf = (o) => words(o.model).replace(words(v.family), " ").split(" ").filter((w) => w && !PT.test(w));
  const fits = candidates.filter((o) => {
    const p = powertrain(o.model);
    if (p && p !== v.fuelType) return false; // "RAV4 Plug-in Hybrid" only fits plug-in rows
    return extraOf(o).every((w) => model.includes(w) || BODY_WORDS[w] === v.body);
  });
  // Keep only the most specific official model names ("Corolla Hatchback" over "Corolla" for a hatchback)
  const score = (o) => extraOf(o).length + (powertrain(o.model) ? 1 : 0);
  const most = Math.max(0, ...fits.map(score));
  return fits.filter((o) => score(o) === most);
}

let matchedRows = 0;
const families = new Set(vehicles.map((v) => `${v.make}|${v.year}|${words(v.family)}`));
const familiesDone = new Set();
const groups = new Map(); // make|family|year → rows
for (const v of vehicles) {
  const k = `${v.make}|${v.family}|${v.year}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(v);
}

for (const rows of groups.values()) {
  const pool = byMakeYear.get(`${rows[0].make}|${rows[0].year}`);
  if (!pool) continue;
  const options = new Map(rows.map((v) => [v, sameModel(v, pool)]));
  // Powertrain: a trim labelled plug-in/hybrid/electric only fits that fuel. An unlabelled trim fits any fuel that
  // no labelled trim of the same model claims (CR-V "Sport" is the gas one when "Sport Hybrid" exists).
  // An unlabelled trim never fits a hybrid, plug-in or electric row when the same model also has a gas row that year:
  // then it is the gas version (a carmaker that lists no 2026 Sportage Hybrid has not priced one).
  const hasGasRow = rows.some((r) => r.fuelType === "gas" || r.fuelType === "diesel");
  for (const [v, list] of options) {
    const claimed = new Set(list.map((o) => powertrain(`${o.model} ${o.trim}`)).filter(Boolean));
    // A diesel row takes unlabelled trims only when the model has no gas row: GM lists the diesel as an option, so
    // its trims carry the gas engine's price
    const plainFits = !claimed.has(v.fuelType) && (v.fuelType === "gas" || (v.fuelType === "diesel" && !rows.some((r) => r.fuelType === "gas")) || !hasGasRow);
    options.set(
      v,
      list.filter((o) => {
        const p = powertrain(`${o.model} ${o.trim}`);
        return p ? p === v.fuelType : plainFits;
      }),
    );
  }
  // Version numbers (Lexus "RX 350" / "RX 350h" / "RX 450h+" / "RX 500h"): a row whose name has one only takes
  // official trims with the same number, so a 500h is not priced like a 350h
  const VARIANT = /(?:^|\s)(\d{3}[a-z]{0,2}\+?)(?=\s|$)/i;
  const variantOf = (text) => (String(text ?? "").match(VARIANT)?.[1] ?? "").toLowerCase();
  for (const [v, list] of options) {
    const mine = variantOf(v.model);
    if (!mine || !list.some((o) => o.variant)) continue;
    options.set(v, list.filter((o) => !o.variant || o.variant.toLowerCase() === mine));
  }
  // Menu label: the carmaker's own version name when it has one ("CrewMax Limited L"), else the trim
  const label = (o) => {
    const d = (o.desc ?? "").replace(new RegExp(`^${o.model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "").trim();
    if (!d) return o.trim;
    // Keep the model name in front of a bare version number ("NX 350 Luxury", not "350 Luxury")
    if (o.variant && d.toLowerCase().startsWith(o.variant.toLowerCase())) return o.desc.trim();
    // descriptions that only give cab, drive and gearbox ("4X4 Double Cab 6M") still need the trim name
    return /^(4X[24]|AWD|FWD|RWD|2WD|4WD|Double|Access|Crew|CrewMax|Cab|\d+[MA]|\d+ ?ft|\s)+$/i.test(d) ? `${o.trim} ${d}` : d;
  };
  // Drive, when the carmaker names it
  const driveOf = (o) => drive(`${o.trim} ${o.package ?? ""} ${o.drive ?? ""}`);
  for (const [v, list] of options) {
    // When some versions of a model are marked AWD and others aren't, the unmarked ones are 2WD
    const anyAwd = list.some((o) => driveOf(o) === "AWD/4WD");
    options.set(v, list.filter((o) => (driveOf(o) ?? (anyAwd && list.some((x) => x.trim === o.trim && driveOf(x)) ? "2WD" : null)) === null || (driveOf(o) ?? "2WD") === v.drive));
  }
  // Trim named in the row's own name
  const claimedTrims = new Set();
  const named = new Map();
  for (const [v, list] of options) {
    // Whole words only, hyphens kept together: "GT-Line" is not the "GT" trim
    const toks = v.model.replace(new RegExp(v.family.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ").toLowerCase().split(/[\s()/,]+/).map(norm).filter(Boolean);
    const spans = new Set();
    for (let i = 0; i < toks.length; i++) for (let j = i; j < toks.length; j++) spans.add(toks.slice(i, j + 1).join(""));
    const key = (o) => norm(o.trim.replace(/\b(hybrid|plug-in|electric)\b/gi, ""));
    // A performance row ("MDX Type S") also takes trims that carry that name ("Type S Ultra")
    const pm = v.model.replace(new RegExp(v.family.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ").match(PERF);
    // The full trim name counts too ("Turbo E-Hybrid" in "Cayenne Turbo E-Hybrid")
    const hits = list.filter((o) => (key(o).length >= 2 && spans.has(key(o))) || (norm(o.trim).length >= 2 && spans.has(norm(o.trim))) || (pm && hasPhrase(o.trim, pm[0])));
    // Keep each named trim unless its name sits inside a longer match ("TrailSport" wins over "Sport")
    const best = hits.filter((o) => !hits.some((h) => key(h) !== key(o) && key(h).includes(key(o))));
    if (best.length) {
      named.set(v, best);
      best.forEach((o) => claimedTrims.add(o.trim));
    }
  }
  // Performance versions are their own price class: they only take an official trim that names them
  for (const [v, list] of options) {
    const perf = v.model.replace(new RegExp(v.family.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ").match(PERF);
    // ...unless the carmaker lists the performance version as its own model ("Elantra N")
    const ownModel = perf && list.length && list.every((o) => words(o.model).split(" ").includes(words(perf[0])));
    if (perf && !ownModel && !named.has(v)) continue;
    if (perf && !ownModel && named.has(v) && !named.get(v).some((o) => hasPhrase(o.trim, perf[0]))) continue;
    let final = ownModel ? list : (named.get(v) ?? list.filter((o) => !claimedTrims.has(o.trim)));
    // Every listed trim belongs to a sibling row: use them all, unless the list is known to miss the cheapest
    // trims (then this row's own trim simply wasn't found, e.g. a Taycan 4 when only the 4S and up were listed)
    if (!final.length && list.some((o) => o.incomplete)) continue;
    if (!final.length) final = list;
    if (!final.length) continue;
    final = [...final].sort((a, b) => a.msrp - b.msrp);
    // Names shown in the trim menu; if two versions would share a name, add the drive or a number
    let names = final.map((o) => [label(o), o.package && !norm(label(o)).includes(norm(o.package)) ? o.package : null, driveOf(o) === "AWD/4WD" && final.some((x) => x !== o && x.trim === o.trim && !driveOf(x)) ? "AWD" : null].filter(Boolean).join(" · "));
    // Same name and same price (paint or wheel variants of one trim): keep one
    const same = (a, b) => a.msrp === b.msrp && a.trim === b.trim && (a.package ?? "") === (b.package ?? "");
    const keep = final.map((o, i) => final.findIndex((x) => same(x, o)) === i);
    final = final.filter((_, i) => keep[i]);
    names.splice(0, names.length, ...names.filter((_, i) => keep[i]));
    names.forEach((n, i) => {
      const same = names.filter((x) => x === n).length;
      if (same > 1) names[i] = `${n} (${names.slice(0, i + 1).filter((x) => x.startsWith(n)).length})`;
    });
    v.trims = final.map((o, i) => ({
      name: names[i],
      msrp: o.msrp,
      ...(o.freight ? { freight: o.freight } : {}),
      ...(o.startingConfig ? { starting: true } : {}),
      ...(o.albertaMandatory ? { required: { name: o.albertaMandatoryName, amount: o.albertaMandatory } } : {}),
    }));
    const base = final[0];
    v.msrp = base.msrp;
    v.msrpStatus = "official";
    v.msrpBasis = `${base.year} ${base.make} ${base.model} ${base.trim}: official MSRP${base.startingConfig ? " (starting configuration)" : ""}`;
    v.msrpSource = SOURCE_NAME[base.make] ?? `${base.make} Canada Build & Price`;
    v.msrpSourceUrl = base.url;
    v.msrpChecked = base.checked;
    if (base.freight) v.freight = base.freight;
    else delete v.freight;
    matchedRows++;
    familiesDone.add(`${v.make} ${v.family}`);
  }
}

fs.writeFileSync(VEHICLES, JSON.stringify(vehicles));
console.log(`Official trims: ${official.length} collected; ${matchedRows} fuel-rating rows now use official prices (${familiesDone.size} model families).`);
