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

export function encodeState(s: ComparisonState): string {
  return compressToEncodedURIComponent(JSON.stringify(s));
}

export function decodeState(text: string | null | undefined): ComparisonState | null {
  if (!text) return null;
  try {
    const s = JSON.parse(decompressFromEncodedURIComponent(text) ?? "");
    if (s && s.v === 1 && Array.isArray(s.columns)) {
      return { v: 1, shared: s.shared ?? {}, columns: s.columns.slice(0, MAX_COLUMNS), ...(s.answers ? { answers: s.answers } : {}) };
    }
  } catch {
    // fall through
  }
  return null;
}
