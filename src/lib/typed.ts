// Reads what someone typed into a number box. While they are still typing ("final" off), a value is applied only
// once it is a complete number inside the limits, so the results update as they type without jumping around.
// When they leave the box ("final" on), the number is clamped to the limits.
export function readTyped(
  text: string,
  { percent = false, min, max, final = false }: { percent?: boolean; min?: number; max?: number; final?: boolean },
): number | null {
  const clean = text.replace(/[,$\s]/g, "");
  if (clean === "" || !/^-?\d*\.?\d*$/.test(clean) || !/\d/.test(clean)) return null;
  let v = Number(clean);
  if (!Number.isFinite(v)) return null;
  if (percent) v = v / 100;
  const low = min !== undefined && v < min;
  const high = max !== undefined && v > max;
  if (!final) return low || high ? null : v;
  if (low) v = min!;
  if (high) v = max!;
  return v;
}
