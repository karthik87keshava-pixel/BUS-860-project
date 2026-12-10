// Browser check: a share link with a car the server can't find must ask for it once, say so, and not keep loading.
// Before the fix the compare page asked /api/vehicles/batch about 1,000 times in a few seconds and showed
// "Loading vehicles…" forever.
//
// Run against a running app (npm run build && npm start, or npm run dev):
//   npm run check:missing-car                       (http://localhost:3000)
//   BASE_URL=http://localhost:3123 npm run check:missing-car
// Set CHROMIUM_PATH if Playwright can't find a browser on its own.
import { chromium } from "playwright-core";
import { decodeState, encodeState, type ColumnState } from "../src/lib/state";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const MISSING = "Z8xUp3eHNW"; // not in vehicles.json (the real 2026 Corolla (1-mode) is "z8xUp3eHNW")
const REAL = "z8xUp3eHNW";
const NOTICE = "We couldn't find one of these cars. Remove it or pick it again.";

const col = (vehicleId: string): ColumnState => ({ vehicleId, payment: "cash", overrides: {} });
const link = (ids: string[]) => `${BASE}/compare?s=${encodeState({ v: 1, shared: {}, columns: ids.map(col) })}`;

let failed = 0;
function expect(ok: boolean, what: string) {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) failed++;
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  for (const [name, ids] of [
    ["missing car only", [MISSING]],
    ["missing car next to a real one", [REAL, MISSING]],
  ] as const) {
    console.log(`\n${name}`);
    const page = await browser.newPage();
    let batch = 0;
    page.on("request", (r) => r.url().includes("/api/vehicles/batch") && batch++);
    await page.goto(link([...ids]));
    await page.waitForTimeout(3000); // the old loop made hundreds of requests in this time
    expect(batch === 1, `asked /api/vehicles/batch once (asked ${batch} times)`);
    expect(await page.getByText(NOTICE).isVisible(), "shows the can't-find message");
    expect(!(await page.getByText("Loading vehicles…").isVisible()), "no longer says Loading vehicles…");
    if (ids.length > 1) expect(await page.getByText("Corolla (1-mode)").first().isVisible(), "the real car still shows");

    await page.getByRole("button", { name: "Remove it" }).click();
    expect(!(await page.getByText(NOTICE).isVisible()), "Remove it clears the message");
    const left = decodeState(new URL(page.url()).searchParams.get("s"))?.columns.map((c) => c.vehicleId) ?? [];
    expect(!left.includes(MISSING) && left.length === ids.length - 1 && batch === 1, "the missing car is gone and nothing was fetched again");
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
