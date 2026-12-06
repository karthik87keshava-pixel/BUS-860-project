// Maths for the watch-style dial that shows cost per kilometre.

/** Needle angle in degrees: -135 at zero, +135 at the maximum, clamped in between. */
export function needleAngle(value: number, max: number): number {
  const f = Math.min(1, Math.max(0, max > 0 ? value / max : 0));
  return -135 + f * 270;
}

/** Top of the dial scale: the next 10 cents above the largest value, so every needle has room. */
export function dialMax(values: number[]): number {
  const top = Math.max(0, ...values);
  return (Math.floor(top * 10 + 1e-9) + 1) / 10;
}
