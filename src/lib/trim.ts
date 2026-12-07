// A fuel-rating row can carry several official trims (e.g. Prologue EX, EX-L). The column stores the trim name
// the user picked; this swaps in that trim's MSRP and freight before the maths runs.
import type { Trim } from "./calc";

export function withTrim<T extends { msrp: number; freight?: number | null; trims?: Trim[] }>(v: T, name: string | undefined): T {
  if (!v.trims?.length) return v;
  const t = v.trims.find((x) => x.name === name) ?? v.trims[0];
  return { ...v, msrp: t.msrp, freight: t.freight ?? v.freight };
}

/** The trim actually in use (the chosen one, or the cheapest). */
export function currentTrim(trims: Trim[] | undefined, name: string | undefined): Trim | undefined {
  if (!trims?.length) return undefined;
  return trims.find((x) => x.name === name) ?? trims[0];
}
