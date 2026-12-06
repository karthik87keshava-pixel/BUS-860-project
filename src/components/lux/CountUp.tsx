"use client";
// A number that counts up from zero when it scrolls into view. Screen readers get the final value straight away.
import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import { prefersReducedMotion, useInView } from "./useInView";

const FORMATS = { money, cents: (n: number) => `$${n.toFixed(2)}` };

export function CountUp({
  value,
  format = "money",
  duration = 1400,
  className = "",
}: {
  value: number;
  format?: keyof typeof FORMATS;
  duration?: number;
  className?: string;
}) {
  const fmt = FORMATS[format];
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, 0.4);
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!seen) return;
    if (prefersReducedMotion()) {
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const f = Math.min(1, (t - t0) / duration);
      setShown(value * (1 - Math.pow(1 - f, 4)));
      if (f < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, value, duration]);

  const final = fmt(value);
  return (
    <span ref={ref} className={className} aria-label={final} role="text">
      <span aria-hidden="true">{shown === null ? final : fmt(shown)}</span>
    </span>
  );
}
