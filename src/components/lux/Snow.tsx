"use client";
// Slow falling snow for the "Made for Alberta" section. Pauses off-screen; still with "reduce motion".
import { useEffect, useRef } from "react";

export function Snow({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let s = 3;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let flakes: { x: number; y: number; r: number; v: number; d: number }[] = [];
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: w < 768 ? 60 : 140 }, () => ({ x: rnd() * w, y: rnd() * h, r: rnd() * 1.8 + 0.4, v: rnd() * 18 + 10, d: rnd() * 6.28 }));
    };
    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.v * dt;
        f.x += Math.sin(t * 0.0006 + f.d) * 6 * dt;
        if (f.y > h + 4) {
          f.y = -4;
          f.x = rnd() * w;
        }
        ctx.fillStyle = `rgba(243,239,231,${0.18 + f.r * 0.14})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.283);
        ctx.fill();
      }
    };
    resize();
    draw(0, 0);
    if (reduce) return;
    let raf = 0;
    let last = 0;
    let on = false;
    const loop = (t: number) => {
      draw(t, last ? Math.min(0.05, (t - last) / 1000) : 0);
      last = t;
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) {
        on = true;
        last = 0;
        raf = requestAnimationFrame(loop);
      } else if (!e.isIntersecting && on) {
        on = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(c);
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
