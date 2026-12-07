// Shared helpers for the official-price collectors. Each brand script saves a list of trims to
// scripts/data/official/out/<brand>.json; build-prices.mjs then matches them to the fuel-rating rows.
import fs from "fs";
import path from "path";

export const CHECKED = new Date().toISOString().slice(0, 10);
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "out");

/** GET a JSON document, politely (one request at a time, with a short pause and a retry). */
export async function fetchJson(url, { headers = {}, tries = 3 } = {}) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json", ...headers } });
      if (r.status === 404) throw Object.assign(new Error(`404 ${url}`), { final: true });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      const j = await r.json();
      await new Promise((ok) => setTimeout(ok, 150));
      return j;
    } catch (e) {
      if (e.final || i === tries - 1) throw e;
      await new Promise((ok) => setTimeout(ok, 1000 * (i + 1)));
    }
  }
}

export function saveBrand(brand, rows) {
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${brand}.json`);
  fs.writeFileSync(file, JSON.stringify({ brand, checked: CHECKED, count: rows.length, rows }, null, 1));
  console.log(`${brand}: ${rows.length} trims → ${path.relative(process.cwd(), file)}`);
}
