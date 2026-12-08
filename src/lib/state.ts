// The comparison "state": everything needed to rebuild a comparison. It is saved as-is in the database
// and packed into share links, so opening either later recalculates with exactly the same settings.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import type { Overrides, Payment, SharedInputs } from "./calc";

export interface ColumnState {
  vehicleId: string;
  payment: Payment;
  overrides: Overrides; // only the numbers the user changed
  trim?: string; // official trim name picked by the user (cheapest when missing)
}

export interface Answers {
  region?: string; // display only
  budget?: number | null; // most the person wants to pay; limits the "Add a vehicle" list (null = no limit)
}

export interface ComparisonState {
  v: 1;
  shared: Partial<SharedInputs>; // only the shared inputs the user changed
  columns: ColumnState[];
  answers?: Answers; // questionnaire answers that are not calculation inputs
}

export const MAX_COLUMNS = 4;

export const emptyState = (): ComparisonState => ({ v: 1, shared: {}, columns: [] });

// ---------- share links ----------
// A link carries the whole comparison. To keep it short enough to paste into a text message, the state is written
// in a compact form before it is compressed: short keys, one letter for the way of paying, and nothing for empty
// parts. Links made before this (the plain form) still open.
type Compact = { c: [string, string, Record<string, unknown>?, string?][]; s?: Partial<SharedInputs>; a?: Answers };
const PAY: Record<Payment, string> = { loan: "l", lease: "s", cash: "c" };
const PAY_BACK: Record<string, Payment> = { l: "loan", s: "lease", c: "cash" };
const some = (o: object | undefined) => !!o && Object.keys(o).length > 0;

export function encodeState(s: ComparisonState): string {
  const compact: Compact = {
    c: s.columns.map((col) => {
      const row: Compact["c"][number] = [col.vehicleId, PAY[col.payment]];
      if (some(col.overrides) || col.trim) row.push(col.overrides);
      if (col.trim) row.push(col.trim);
      return row;
    }),
  };
  if (some(s.shared)) compact.s = s.shared;
  if (some(s.answers)) compact.a = s.answers;
  return compressToEncodedURIComponent(JSON.stringify(compact));
}

export function decodeState(text: string | null | undefined): ComparisonState | null {
  if (!text) return null;
  try {
    const s = JSON.parse(decompressFromEncodedURIComponent(text) ?? "");
    // the plain form used by links made before December 2026
    if (s && s.v === 1 && Array.isArray(s.columns)) {
      return { v: 1, shared: s.shared ?? {}, columns: s.columns.slice(0, MAX_COLUMNS), ...(s.answers ? { answers: s.answers } : {}) };
    }
    if (s && Array.isArray(s.c)) {
      const columns: ColumnState[] = (s as Compact).c
        .filter((r) => Array.isArray(r) && typeof r[0] === "string" && PAY_BACK[r[1]])
        .slice(0, MAX_COLUMNS)
        .map((r) => ({ vehicleId: r[0], payment: PAY_BACK[r[1]], overrides: (r[2] ?? {}) as Overrides, ...(r[3] ? { trim: r[3] } : {}) }));
      return { v: 1, shared: s.s ?? {}, columns, ...(s.a ? { answers: s.a } : {}) };
    }
  } catch {
    // fall through
  }
  return null;
}
