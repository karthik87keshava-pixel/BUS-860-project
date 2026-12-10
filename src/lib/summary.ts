// The one-line, plain-English summary above the results. It only reads results the calculation module already
// produced (net cost, running costs, interest, resale); it does not calculate anything new.
import type { ColumnResult } from "./calc";
import type { breakEvenKm, resaleBreakEven } from "./breakeven";
import { money } from "./format";

export interface SummaryCar {
  fullName: string; // "2025 Toyota RAV4 Hybrid AWD"
  shortName: string; // "Toyota RAV4"
  result: ColumnResult;
}

/** What makes up a car's net cost, apart from running costs. Display grouping only. */
function parts(r: ColumnResult) {
  const interest = r.interestPaid;
  const resale = r.resaleValue;
  const buying = r.ownershipCost - interest; // price, fees, GST, rebate (or lease payments)
  return { interest, resale, buying };
}

function joinWords(words: string[]) {
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/**
 * Plain facts a first-time buyer needs beside the headline: who owns the car at the end, lease charges for driving
 * past the limit, and how a car the person already owns is counted. One sentence each, only when they apply.
 */
function dealNotes(cars: SummaryCar[]): string {
  let text = "";
  const leased = cars.filter((c) => c.result.payment === "lease");
  if (leased.length && leased.length < cars.length) text += " With a loan or cash you own the car at the end; with a lease you hand it back.";
  for (const c of leased) {
    if (c.result.excessKmCharge > 0) text += ` The ${c.shortName} lease includes ${money(c.result.excessKmCharge)} in charges for driving more than the lease allows.`;
  }
  for (const c of cars) {
    if (c.result.owned) text += ` You already own the ${c.shortName}, so nothing is paid to get it; we count the value it loses while you keep it.`;
  }
  return text;
}

/**
 * Two cars closer than this share of the cheaper one's cost are "too close to call": estimated prices alone can be
 * off by 10 to 20%, so a gap this small could go either way.
 */
export const TOO_CLOSE = 0.03;

export function summarySentence(cars: SummaryCar[], years: number, basis: "net" | "running", monthly = false): string {
  if (!cars.length) return "";
  const period = `${years} year${years > 1 ? "s" : ""}`;
  // The sentence gives round figures ("about $23,100"): these are estimates, and the exact numbers are in the table.
  // "Per month" view: the same gaps, spread over the months, so the sentence matches the numbers below it.
  const amount = (x: number) => (monthly ? `about ${money(Math.round(x / (years * 12) / 10) * 10)} a month` : `about ${money(Math.round(x / 100) * 100)}`);
  const over = monthly ? "" : ` over ${period}`;
  if (cars.length === 1) {
    const c = cars[0];
    return (
      (c.result.priceExcluded
        ? `Over ${period}, the ${c.fullName} costs about ${money(Math.round(c.result.netCost / 100) * 100)} to run, or about ${money(Math.round(c.result.perMonth / 10) * 10)} a month (purchase price not included).`
        : `Over ${period}, the ${c.fullName} has a real cost of about ${money(Math.round(c.result.netCost / 100) * 100)} once you sell it, or about ${money(Math.round(c.result.perMonth / 10) * 10)} a month.`) + dealNotes(cars)
    );
  }

  const value = (c: SummaryCar) => (basis === "net" ? c.result.netCost : c.result.runningCost);
  const ranked = [...cars].sort((a, b) => value(a) - value(b));
  const [best, next] = ranked;
  const saving = value(next) - value(best);

  if (basis === "running") {
    return `A cash purchase price is left out, so this compares running costs only: the ${best.fullName} costs ${amount(saving)} less to run${over} than the ${next.shortName}.`;
  }

  const tooClose = saving < TOO_CLOSE * Math.max(1, value(best));
  let text =
    saving < 50
      ? `The ${best.fullName} and the ${next.shortName} cost about the same over ${period}.`
      : tooClose
        ? `Too close to call: the ${best.fullName} comes out ${amount(saving)} cheaper${over} than the ${next.shortName}, and a gap that small is within the margin of these estimates.`
      : `The ${best.fullName} saves you ${amount(saving)}${over} compared with the ${next.shortName}${cars.length > 2 ? `, the next cheapest of your ${cars.length} cars` : ""}.`;

  text += reasonText(best, ranked, amount);
  return text + dealNotes(cars);
}


/** The rounded gap used everywhere a saving is shown (headline, verdict, table and chart), so they all agree. */
export const roundGap = (x: number) => Math.round(x / 100) * 100;
/** The same gap spread over the months, to the dollar. */
export const roundGapMonth = (x: number, months: number) => Math.round(roundGap(x) / Math.max(1, months));

/**
 * Why a car that is cheaper to run still costs more overall, naming the biggest differences
 * (" The Tesla Model Y is about $400 cheaper to run, but its higher price and interest cancel that out.").
 * Empty when no car is cheaper to run than the winner.
 */
function reasonText(best: SummaryCar, ranked: SummaryCar[], amount: (x: number) => string): string {
  let text = "";
  // Is another car cheaper to run but dearer overall? Explain why, using the biggest differences.
  const rival = ranked
    .slice(1)
    .filter((c) => c.result.runningCost < best.result.runningCost)
    .sort((a, b) => a.result.runningCost - b.result.runningCost)[0];
  if (rival) {
    const runGap = best.result.runningCost - rival.result.runningCost;
    const p = parts(rival.result);
    const q = parts(best.result);
    // A leased car is handed back, so it has no resale value and no loan interest: its lease payments are the reason.
    // (Counting "resale $0" as a lower resale value blamed the wrong thing.)
    const rivalLeased = rival.result.payment === "lease";
    const reasons = (
      rivalLeased
        ? [{ word: "lease payments", gap: p.buying - (q.buying - q.resale) }]
        : [
            { word: "higher price", gap: p.buying - q.buying },
            { word: "interest", gap: p.interest - q.interest },
            { word: "lower resale value", gap: best.result.payment === "lease" ? 0 : q.resale - p.resale },
          ]
    )
      .filter((r) => r.gap > 0)
      .sort((a, b) => b.gap - a.gap);
    // Name the biggest reason, plus a second one if it is also large (at least half the running-cost gap)
    const named = reasons.filter((r, i) => i === 0 || (i === 1 && r.gap >= runGap / 2)).map((r) => r.word);
    if (named.length) {
      const plural = named.length > 1 || named[0] === "lease payments";
      text += ` The ${rival.shortName} is ${amount(runGap)} cheaper to run, but its ${joinWords(named)} cancel${plural ? "" : "s"} that out.`;
    }
  }
  return text;
}

export interface Verdict {
  headline: string; // "The 2026 Toyota RAV4 AWD XLE costs $287 less a month."
  detail: string; // "That's about $17,200 over 5 years compared with the Tesla Model Y. The Tesla … cancel that out."
  gap: number; // the rounded gap over the whole period (roundGap)
  tooClose: boolean;
}

/**
 * The verdict card: the cheapest car and how much less it costs a month than the next cheapest, then the gap over
 * the whole period and why. Only re-words results the calculation already produced.
 */
export function verdict(cars: SummaryCar[], years: number, basis: "net" | "running"): Verdict | null {
  if (cars.length < 2) return null;
  const months = years * 12;
  const period = `${years} year${years > 1 ? "s" : ""}`;
  const value = (c: SummaryCar) => (basis === "net" ? c.result.netCost : c.result.runningCost);
  const ranked = [...cars].sort((a, b) => value(a) - value(b));
  const [best, next] = ranked;
  const exact = value(next) - value(best);
  const gap = roundGap(exact);
  const perMonth = money(roundGapMonth(exact, months));
  const amount = (x: number) => `about ${money(roundGap(x))}`;
  const among = cars.length > 2 ? `, the next cheapest of your ${cars.length} cars` : "";
  const tooClose = exact < TOO_CLOSE * Math.max(1, value(best));
  if (basis === "running") {
    return {
      headline: `The ${best.fullName} costs ${perMonth} less a month to run.`,
      detail: `That's ${money(gap)} over ${period} compared with the ${next.shortName}${among}. A cash purchase price is left out, so this compares running costs only.`,
      gap,
      tooClose,
    };
  }
  if (exact < 50) {
    return { headline: `The ${best.fullName} and the ${next.shortName} cost about the same.`, detail: `Over ${period} they are within ${money(50)} of each other.${dealNotes(cars)}`, gap, tooClose: true };
  }
  if (tooClose) {
    return {
      headline: `Too close to call: the ${best.fullName} costs ${perMonth} less a month.`,
      detail: `That's ${money(gap)} over ${period} compared with the ${next.shortName}${among}, which is within the margin of these estimates.${reasonText(best, ranked, amount)}${dealNotes(cars)}`,
      gap,
      tooClose,
    };
  }
  return {
    headline: `The ${best.fullName} costs ${perMonth} less a month.`,
    detail: `That's ${money(gap)} over ${period} compared with the ${next.shortName}${among}.${reasonText(best, ranked, amount)}${dealNotes(cars)}`,
    gap,
    tooClose,
  };
}

const pctText = (x: number) => `${Math.round(x * 100)}%`;

/**
 * "What would change the answer?" in plain words: the yearly distance at which the rival would win, and how much
 * resale value matters. `km` and `resale` come from breakeven.ts.
 */
export function breakEvenLines(
  rival: string,
  winner: string,
  km: ReturnType<typeof breakEvenKm>,
  resale: ReturnType<typeof resaleBreakEven>,
  kmYear: number,
  years: number,
): string[] {
  const n = (x: number) => Math.round(x).toLocaleString("en-CA");
  const lines = [
    km
      ? `The ${rival} would come out ahead if you drove ${km.rivalWinsAbove ? "more" : "less"} than ${n(km.km)} km a year (you drive ${n(kmYear)}).`
      : `Distance doesn't change this: the ${winner} stays cheaper anywhere from 1,000 to 100,000 km a year.`,
  ];
  if (resale) {
    const after = `after ${years} year${years > 1 ? "s" : ""}`;
    const worth = `Each 5 points of resale is worth ${money(resale.perFivePoints)}.`;
    lines.push(
      resale.neededShare > 1
        ? `Resale can't change this: we assume the ${rival} sells for ${pctText(resale.currentShare)} of its price ${after}, and even selling for its full price wouldn't be enough. ${worth}`
        : `Resale matters: we assume the ${rival} sells for ${pctText(resale.currentShare)} of its price ${after}. It would need to sell for ${pctText(resale.neededShare)} to tie. ${worth}`,
    );
  }
  return lines;
}
