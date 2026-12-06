// Maths for the "Night drive" scene: a road running to the horizon with car lights on it.
// Kept apart from the drawing code so it can be tested.

export type Light = { lane: number; z: number; speed: number; kind: "head" | "tail" };

/** Perspective squash: larger means the road bunches up more toward the horizon. */
const DEPTH = 7;

/**
 * Where a point on the road lands on screen.
 * x: across the road, -1 (left edge) to 1 (right edge). z: 0 (at the viewer) to 1 (on the horizon).
 */
export function project(x: number, z: number, w: number, h: number, horizon: number) {
  const scale = (1 - z) / (1 + DEPTH * z);
  return { sx: w / 2 + x * w * 0.62 * scale, sy: horizon + (h - horizon) * scale, scale };
}

/** Small seeded random number generator, so the scene looks the same on every load. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LANES_HEAD = [-0.78, -0.5, -0.22];
const LANES_TAIL = [0.22, 0.5, 0.78];

export function makeLights(count: number, seed: number): Light[] {
  const rnd = mulberry32(seed);
  return Array.from({ length: count }, (_, i) => {
    const kind = i % 2 === 0 ? "head" : "tail";
    const lanes = kind === "head" ? LANES_HEAD : LANES_TAIL;
    return {
      kind,
      lane: lanes[Math.floor(rnd() * lanes.length)] + (rnd() - 0.5) * 0.03,
      z: (i + rnd() * 0.8) / count,
      speed: 0.035 + rnd() * 0.05,
    } as Light;
  });
}

/** Moves every light along the road by dt seconds; oncoming lights come closer, others drive away. */
export function stepLights(lights: Light[], dt: number): Light[] {
  return lights.map((l) => {
    let z = l.z + (l.kind === "head" ? -1 : 1) * l.speed * dt;
    if (z < 0) z += 1;
    if (z > 1) z -= 1;
    return { ...l, z };
  });
}
