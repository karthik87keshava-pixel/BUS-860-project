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
const SOURCE_NAME = { Toyota: "Toyota Canada Build & Price", Honda: "Honda Canada Build & Price", Ford: "Ford Canada model pages", Acura: "Acura Canada Build & Price", Mazda: "Mazda Canada Build & Price" };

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
const BODY_WORDS = { sedan: "sedan", hatchback: "hatchback", coupe: "coupe", convertible: "convertible", wagon: "wagon" };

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

/** Official trims of the right model for row v (before powertrain / drive / trim-name filters). */
function sameModel(v, pool) {
  const fam = norm(v.family);
  const model = words(v.model).split(" ");
  // Whole words only: "CX-50" is not "CX-5", "Mazda3 5-Door" is not "4-Door"
  const fw = words(v.family);
  const candidates = pool.filter((o) => {
    const ow = words(o.model);
    return ow === fw || ow.startsWith(`${fw} `) || fw.startsWith(`${ow} `) || norm(o.model) === fam;
  });
  // Official model names can carry extra words ("Civic Hatchback", "RAV4 Plug-in Hybrid", "Civic Si Sedan").
  // Keep a model only if each extra word is in the row's own name, is a powertrain word, or matches the body.
  const PT = /^(plug|in|hybrid|electric|phev|ev)$/;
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
  for (const [v, list] of options) {
    const claimed = new Set(list.map((o) => powertrain(`${o.model} ${o.trim}`)).filter(Boolean));
    options.set(
      v,
      list.filter((o) => {
        const p = powertrain(`${o.model} ${o.trim}`);
        return p ? p === v.fuelType : !claimed.has(v.fuelType);
      }),
    );
  }
  // Menu label: the carmaker's own version name when it has one ("CrewMax Limited L"), else the trim
  const label = (o) => {
    const d = (o.desc ?? "").replace(new RegExp(`^${o.model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "").trim();
    if (!d) return o.trim;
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
  // Performance versions are their own price class (see below)
  const PERF = /\b(Type R|Type S|Raptor R|TRD Pro|GR(?! SPORT)\b|Nismo|NISMO|SRT|Hellcat|AMG|RS ?\d?|Z06|ZL1|SS|Shelby|Dark Horse|Trackhawk|V-Series|Blackwing)\b/;
  // Trim named in the row's own name
  const claimedTrims = new Set();
  const named = new Map();
  for (const [v, list] of options) {
    const m = norm(v.model.replace(new RegExp(v.family.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " "));
    const key = (o) => norm(o.trim.replace(/\b(hybrid|plug-in|electric)\b/gi, ""));
    // A performance row ("MDX Type S") also takes trims that carry that name ("Type S Ultra")
    const pm = v.model.replace(new RegExp(v.family.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ").match(PERF);
    const hits = list.filter((o) => (key(o).length >= 2 && m.includes(key(o))) || (pm && norm(o.trim).includes(norm(pm[0]))));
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
    if (perf && !named.has(v)) continue;
    if (perf && named.has(v) && !named.get(v).some((o) => norm(o.trim).includes(norm(perf[0])))) continue;
    let final = named.get(v) ?? list.filter((o) => !claimedTrims.has(o.trim));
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
    v.msrpSource = SOURCE_NAME[base.make] ?? `${base.make} Canada website`;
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
