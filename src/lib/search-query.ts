// Reads a search the way a person types it: nicknames ("chevy", "vw"), kinds of vehicle ("minivan", "truck"),
// "used", "cheap", "under 30000", and small spelling slips ("corola"). No vehicle data here, so it can be tested alone.

export type BodyWord = "sedan" | "suv" | "truck" | "hatchback" | "van" | "wagon" | "coupe" | "convertible";
export type FuelWord = "gas" | "hybrid" | "phev" | "ev" | "diesel";

export interface ParsedQuery {
  words: string[]; // what is left to match against vehicle names (lower case)
  year?: number;
  bodies?: BodyWord[];
  fuels?: FuelWord[];
  used?: boolean; // true: only model years no longer sold new; false: only new
  awd?: boolean;
  cheapest?: boolean; // "cheap", "budget": lowest price first
  maxPrice?: number; // "under 30000", "30k"
}

const NICKNAMES: Record<string, string[]> = {
  chevy: ["chevrolet"], chev: ["chevrolet"], chevvy: ["chevrolet"], vw: ["volkswagen"], volks: ["volkswagen"],
  merc: ["mercedes"], benz: ["mercedes"], beemer: ["bmw"], bimmer: ["bmw"], caddy: ["cadillac"], lambo: ["lamborghini"],
  landrover: ["land", "rover"], rangerover: ["range", "rover"],
};
const BODIES: Record<string, BodyWord[]> = {
  suv: ["suv"], suvs: ["suv"], crossover: ["suv"], crossovers: ["suv"],
  truck: ["truck"], trucks: ["truck"], pickup: ["truck"], pickups: ["truck"],
  van: ["van"], vans: ["van"], minivan: ["van"], minivans: ["van"],
  car: ["sedan", "hatchback", "coupe", "wagon", "convertible"], cars: ["sedan", "hatchback", "coupe", "wagon", "convertible"],
  sedan: ["sedan"], sedans: ["sedan"], hatchback: ["hatchback"], hatch: ["hatchback"], coupe: ["coupe"], wagon: ["wagon"], convertible: ["convertible"],
};
const FUELS: Record<string, FuelWord[]> = {
  electric: ["ev"], ev: ["ev"], evs: ["ev"], hybrid: ["hybrid", "phev"], hybrids: ["hybrid", "phev"],
  phev: ["phev"], plugin: ["phev"], gas: ["gas"], gasoline: ["gas"], diesel: ["diesel"],
};
// Words people add that say nothing about which car they mean
const FILLER = new Set(["a", "an", "the", "for", "me", "my", "i", "want", "need", "with", "and", "or", "vehicle", "vehicles", "auto", "than", "dollars", "price", "good", "best", "family", "small", "big"]);

export function parseQuery(text: string): ParsedQuery {
  const raw = text
    .toLowerCase()
    .replace(/\$/g, "")
    .replace(/(\d),(\d{3})/g, "$1$2") // "30,000" → "30000"
    .replace(/plug[\s-]?in/g, "plugin")
    .replace(/(\d+)\s*k\b/g, (_, d: string) => String(Number(d) * 1000)) // "30k" → "30000"
    .split(/[\s/()·]+/)
    .filter(Boolean);
  const out: ParsedQuery = { words: [] };
  let capNext = false;
  for (const w of raw) {
    if (/^(under|below|less|max|maximum|upto)$/.test(w)) {
      capNext = true;
      continue;
    }
    if (/^\d+$/.test(w)) {
      const n = Number(w);
      if (!capNext && n >= 1990 && n <= 2035) {
        out.year = n;
        continue;
      }
      if (n >= 3000) {
        out.maxPrice = n;
        capNext = false;
        continue;
      }
    }
    if (BODIES[w]) out.bodies = BODIES[w];
    else if (FUELS[w]) out.fuels = FUELS[w];
    else if (/^(used|old|older|secondhand)$/.test(w)) out.used = true;
    else if (w === "new") out.used = false;
    else if (/^(cheap|cheapest|cheaper|affordable|budget|inexpensive)$/.test(w)) out.cheapest = true;
    else if (/^(awd|4wd|4x4)$/.test(w)) out.awd = true;
    else if (FILLER.has(w)) continue;
    else if (NICKNAMES[w]) out.words.push(...NICKNAMES[w]);
    else out.words.push(w);
  }
  // "f-150" and "cr-v" are matched as typed and as their parts
  out.words = out.words.flatMap((w) => (w.includes("-") ? w.split("-").filter(Boolean) : [w]));
  return out;
}

/** Edit distance, stopping early once it is clearly more than 2. */
export function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/**
 * The known word a misspelled one most likely meant ("corola" → "corolla"), or null. One slip is allowed in words of
 * four to six letters, two in longer ones; shorter words and numbers are never guessed. `known` maps each word to how
 * many vehicles use it, so a common name wins a tie.
 */
export function closestWord(word: string, known: Map<string, number>): string | null {
  if (word.length < 4 || /\d/.test(word)) return null;
  const limit = word.length >= 7 ? 2 : 1;
  let best: string | null = null;
  let bestD = limit + 1;
  let bestN = 0;
  for (const [k, n] of known) {
    const d = editDistance(word, k);
    if (d < bestD || (d === bestD && d <= limit && n > bestN)) {
      best = k;
      bestD = d;
      bestN = n;
    }
  }
  return bestD <= limit ? best : null;
}

/**
 * Model families Albertans most often shop for, most common first (2025 Canadian sales rankings, rounded out with
 * common used cars). Search results list these before rarer cars; everything else follows in its usual order.
 */
export const POPULAR: string[] = [
  "Ford|F-150", "Ram|1500", "Toyota|RAV4", "Chevrolet|Silverado", "GMC|Sierra", "Honda|CR-V", "Honda|Civic", "Toyota|Corolla", "Hyundai|Kona",
  "Hyundai|Tucson", "Nissan|Rogue", "Mazda|CX-5", "Toyota|Tacoma", "Subaru|Crosstrek", "Kia|Sportage", "Ford|Escape", "Hyundai|Elantra", "Toyota|Camry",
  "Tesla|Model Y", "Tesla|Model 3", "Toyota|Highlander", "Subaru|Outback", "Subaru|Forester", "Volkswagen|Tiguan", "Volkswagen|Jetta", "Jeep|Wrangler",
  "Jeep|Grand Cherokee", "Honda|HR-V", "Honda|Accord", "Honda|Pilot", "Honda|Odyssey", "Toyota|Sienna", "Chrysler|Pacifica", "Dodge|Grand Caravan",
  "Kia|Carnival", "Kia|Seltos", "Kia|Sorento", "Kia|K4", "Kia|Forte", "Hyundai|Santa Fe", "Hyundai|IONIQ 5", "Chevrolet|Equinox", "Chevrolet|Trax",
  "Chevrolet|Bolt EV", "Chevrolet|Malibu", "Chevrolet|Cruze", "Ford|Explorer", "Ford|Maverick", "Ford|Bronco Sport", "Ford|Mustang Mach-E", "Ford|Ranger",
  "Ford|Focus", "Toyota|Prius", "Toyota|Corolla Cross", "Toyota|Tundra", "Toyota|4Runner", "Nissan|Kicks", "Nissan|Sentra", "Nissan|LEAF", "Mazda|Mazda3",
  "Mazda|CX-30", "Mitsubishi|Outlander", "Mitsubishi|RVR", "Volkswagen|ID.4", "Kia|EV6", "GMC|Terrain", "BMW|3 Series", "BMW|X3", "Mercedes-Benz|GLC",
  "Audi|Q5", "Lexus|RX",
];
