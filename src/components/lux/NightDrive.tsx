"use client";
// "Night drive": the looping cinematic scene behind the home page. A road at night runs to the horizon
// under a dusk sky and a faint Rocky Mountain ridge; headlights glide toward you and tail-lights drift away,
// drawn as long-exposure streaks. It pauses off-screen or in a hidden tab, uses fewer lights on phones,
// and shows one still frame to people who ask their device to reduce motion.
import { useEffect, useRef } from "react";
import { makeLights, project, stepLights, type Light } from "@/lib/lux/scene";

type Props = {
  className?: string;
  /** "lite" halves the number of lights (used behind the questionnaire). */
  density?: "full" | "lite";
  /** Draw one frame and stop. */
  still?: boolean;
};

declare global {
  interface Window {
    __nightDriveFrames?: number;
  }
}

function glowSprite(r: number, g: number, b: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(255,255,255,1)`);
  grad.addColorStop(0.12, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(0.4, `rgba(${r},${g},${b},0.25)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, 64, 64);
  return c;
}

/** A fixed, hand-shaped ridge line (fractions of width, height above the horizon in fractions of height). */
const RIDGE_FAR = [0, 0.05, 0.08, 0.11, 0.14, 0.09, 0.18, 0.13, 0.22, 0.16, 0.12, 0.2, 0.26, 0.17, 0.1, 0.15, 0.21, 0.12, 0.07, 0.1, 0.04];
const RIDGE_NEAR = [0.03, 0.06, 0.04, 0.09, 0.07, 0.12, 0.08, 0.05, 0.1, 0.14, 0.09, 0.06, 0.08, 0.11, 0.07, 0.05, 0.09, 0.06, 0.04, 0.07, 0.02];

export function NightDrive({ className = "", density = "full", still = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frozen = still || reduce;
    const head = glowSprite(255, 236, 200);
    const tail = glowSprite(255, 40, 30);
    const amber = glowSprite(255, 190, 110);

    let w = 0;
    let h = 0;
    let lights: Light[] = [];
    let stars: { x: number; y: number; r: number; p: number }[] = [];
    let city: { x: number; s: number; p: number }[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const phone = w < 768;
      const n = Math.round((density === "lite" ? 0.5 : 1) * (phone ? 18 : 34));
      lights = makeLights(n, 11);
      let s = 7;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      stars = Array.from({ length: phone ? 50 : 110 }, () => ({ x: rnd(), y: rnd() * 0.55, r: rnd() * 0.9 + 0.2, p: rnd() * 6.28 }));
      city = Array.from({ length: phone ? 40 : 90 }, () => ({ x: 0.3 + rnd() * 0.4, s: rnd(), p: rnd() * 6.28 }));
    };

    const ridge = (pts: number[], horizon: number, height: number, fill: string, rim: string) => {
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      pts.forEach((v, i) => ctx.lineTo((i / (pts.length - 1)) * w, horizon - v * height));
      ctx.lineTo(w, horizon);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1;
      ctx.beginPath();
      pts.forEach((v, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, (i / (pts.length - 1)) * w, horizon - v * height));
      ctx.stroke();
    };

    const draw = (t: number) => {
      const sway = frozen ? 0 : Math.sin(t * 0.00012) * 0.02;
      const horizon = h * (0.52 + Math.sin(t * 0.00009) * (frozen ? 0 : 0.006));
      ctx.globalCompositeOperation = "source-over";

      // Sky: deep night overhead, warm dusk glow at the horizon
      const sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, "#040406");
      sky.addColorStop(0.55, "#0b0a10");
      sky.addColorStop(0.85, "#1d1410");
      sky.addColorStop(1, "#3a2414");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizon + 1);

      // Stars
      for (const st of stars) {
        const a = 0.25 + 0.35 * (frozen ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.0012 + st.p));
        ctx.fillStyle = `rgba(243,239,231,${a * (1 - st.y)})`;
        ctx.fillRect(st.x * w, st.y * horizon, st.r, st.r);
      }

      // Horizon haze
      const haze = ctx.createRadialGradient(w / 2, horizon, 0, w / 2, horizon, w * 0.6);
      haze.addColorStop(0, "rgba(201,140,80,0.35)");
      haze.addColorStop(1, "rgba(201,140,80,0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, horizon + 1);

      // Rocky Mountain ridges
      ridge(RIDGE_FAR, horizon, h * 0.42, "#0e0c0e", "rgba(201,169,110,0.18)");
      ridge(RIDGE_NEAR, horizon, h * 0.4, "#070608", "rgba(201,169,110,0.10)");

      // Distant city lights on the horizon
      ctx.globalCompositeOperation = "lighter";
      for (const c of city) {
        const a = 0.25 + 0.3 * (frozen ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.002 + c.p));
        const sz = 4 + c.s * 6;
        ctx.globalAlpha = a;
        ctx.drawImage(amber, c.x * w - sz / 2, horizon - 2 - c.s * 4 - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // Road
      const L0 = project(-1.15 + sway, 0, w, h, horizon);
      const R0 = project(1.15 + sway, 0, w, h, horizon);
      const vanish = project(sway, 1, w, h, horizon);
      const road = ctx.createLinearGradient(0, horizon, 0, h);
      road.addColorStop(0, "#0b0a0c");
      road.addColorStop(1, "#141317");
      ctx.fillStyle = road;
      ctx.beginPath();
      ctx.moveTo(vanish.sx, horizon);
      ctx.lineTo(R0.sx, h);
      ctx.lineTo(L0.sx, h);
      ctx.closePath();
      ctx.fill();
      // Ground on both sides
      ctx.fillStyle = "#060507";
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      ctx.lineTo(vanish.sx, horizon);
      ctx.lineTo(L0.sx, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.moveTo(w, horizon);
      ctx.lineTo(vanish.sx, horizon);
      ctx.lineTo(R0.sx, h);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Edge lines
      ctx.strokeStyle = "rgba(243,239,231,0.16)";
      ctx.lineWidth = 1.2;
      for (const edge of [-1, 1]) {
        const a = project(edge + sway, 0, w, h, horizon);
        ctx.beginPath();
        ctx.moveTo(vanish.sx, horizon);
        ctx.lineTo(a.sx, h);
        ctx.stroke();
      }
      // Moving centre dashes (gold, like road paint under headlights)
      const offset = frozen ? 0.3 : ((t * 0.00006) % 0.1) / 0.1;
      for (let i = 0; i < 24; i++) {
        const z0 = ((i + 1 - offset) / 24) ** 1.6;
        const z1 = Math.min(1, z0 + 0.012);
        const a = project(sway, z0, w, h, horizon);
        const b = project(sway, z1, w, h, horizon);
        ctx.strokeStyle = `rgba(201,169,110,${0.45 * a.scale + 0.05})`;
        ctx.lineWidth = Math.max(0.6, 5 * a.scale);
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      // Car lights: long-exposure streaks plus glowing pairs
      ctx.globalCompositeOperation = "lighter";
      for (const l of lights) {
        const p = project(l.lane + sway, l.z, w, h, horizon);
        const trailZ = Math.min(1, Math.max(0, l.z + (l.kind === "head" ? 0.035 : -0.025)));
        const q = project(l.lane + sway, trailZ, w, h, horizon);
        const col = l.kind === "head" ? "255,232,190" : "255,50,40";
        const fade = Math.min(1, (1 - l.z) * 3) * Math.min(1, l.z * 12 + 0.2);
        const gap = 0.045 * w * p.scale;
        for (const side of [-1, 1]) {
          const grad = ctx.createLinearGradient(p.sx, p.sy, q.sx, q.sy);
          grad.addColorStop(0, `rgba(${col},${0.35 * fade})`);
          grad.addColorStop(1, `rgba(${col},0)`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(0.5, 2.2 * p.scale);
          ctx.beginPath();
          ctx.moveTo(p.sx + side * gap, p.sy);
          ctx.lineTo(q.sx + side * gap * (q.scale / Math.max(p.scale, 0.0001)), q.sy);
          ctx.stroke();
          const size = Math.max(3, 70 * p.scale) * (l.kind === "head" ? 1.15 : 0.85);
          ctx.globalAlpha = fade;
          ctx.drawImage(l.kind === "head" ? head : tail, p.sx + side * gap - size / 2, p.sy - size * 0.55, size, size);
          ctx.globalAlpha = 1;
        }
      }
      ctx.globalCompositeOperation = "source-over";

      // Vignette
      const v = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.25, w / 2, h * 0.55, Math.max(w, h) * 0.8);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(1, "rgba(0,0,0,0.75)");
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);
    };

    resize();
    let raf = 0;
    let last = 0;
    let visible = true;
    let running = false;

    const frame = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      lights = stepLights(lights, dt);
      draw(t);
      window.__nightDriveFrames = (window.__nightDriveFrames ?? 0) + 1;
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running || frozen || !visible || document.hidden) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    // Advance the lights so the still frame looks natural, then draw once
    lights = stepLights(lights, 0.4);
    draw(20000);
    canvas.dataset.ready = "1";

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(canvas);
    start();

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [density, still]);

  return (
    <div aria-hidden="true" className={`absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_50%_55%,#3a2414_0%,#0b0a10_45%,#040406_80%)] ${className}`}>
      <canvas ref={ref} className="h-full w-full" />
    </div>
  );
}
