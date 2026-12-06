"use client";
// A watch-style dial: 60 fine ticks, a gold inner ring, and a needle that sweeps to the value
// when the dial scrolls into view. The value sits in the gap at the bottom, so the needle never crosses it.
import { useId, useRef } from "react";
import { needleAngle } from "@/lib/lux/dial";
import { useInView } from "./useInView";

const r2 = (n: number) => Math.round(n * 100) / 100;

export function Dial({
  value,
  max,
  label,
  valueText,
  sub,
  highlight = false,
  className = "",
}: {
  value: number;
  max: number;
  label: string;
  valueText: string;
  sub?: string;
  highlight?: boolean;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const face = `dial-face-${useId().replace(/:/g, "")}`;
  const seen = useInView(ref, 0.35);
  const angle = needleAngle(value, max);
  const C = 100;
  const R = 92;
  const ticks = Array.from({ length: 61 }, (_, i) => {
    const deg = -135 + (i / 60) * 270;
    const a = (deg * Math.PI) / 180;
    const major = i % 15 === 0;
    const mid = i % 5 === 0;
    const r1 = R - (major ? 14 : mid ? 9 : 5);
    return { a, major, mid, r1, deg, i };
  });
  const gold = highlight ? "#e2c78f" : "#c9a96e";

  return (
    <figure className={className}>
      <svg ref={ref} viewBox="0 0 200 200" className="w-full" role="img" aria-label={`${label}: ${valueText}${sub ? `, ${sub}` : ""}`}>
        <defs>
          <radialGradient id={face} cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#1b1a1e" />
            <stop offset="100%" stopColor="#0a0a0c" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r={R + 6} fill={`url(#${face})`} stroke="rgba(243,239,231,0.14)" strokeWidth="0.8" />
        <circle cx={C} cy={C} r={R - 20} fill="none" stroke={gold} strokeOpacity="0.45" strokeWidth="0.6" />
        {ticks.map((t) => (
          <line
            key={t.i}
            x1={r2(C + Math.sin(t.a) * t.r1)}
            y1={r2(C - Math.cos(t.a) * t.r1)}
            x2={r2(C + Math.sin(t.a) * R)}
            y2={r2(C - Math.cos(t.a) * R)}
            stroke={t.major ? gold : "rgba(243,239,231,0.55)"}
            strokeWidth={t.major ? 1.6 : t.mid ? 0.9 : 0.45}
          />
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const a = ((-135 + f * 270) * Math.PI) / 180;
          return (
            <text key={f} x={r2(C + Math.sin(a) * (R - 26))} y={r2(C - Math.cos(a) * (R - 26) + 3)} textAnchor="middle" fill="#a8a399" fontSize="8" fontFamily="var(--font-label)">
              {(max * f).toFixed(2).replace(/^0/, "")}
            </text>
          );
        })}
        <text x={C} y={C - 24} textAnchor="middle" fill="#a8a399" fontSize="6.5" letterSpacing="2.2" fontFamily="var(--font-label)">
          {label.toUpperCase()}
        </text>
        <text x={C} y={C + 47} textAnchor="middle" fill="#f3efe7" fontSize="21" fontWeight="300" fontFamily="var(--font-sans)">
          {valueText}
        </text>
        <g
          style={{
            transform: `rotate(${seen ? angle : -135}deg)`,
            transformOrigin: "100px 100px",
            transition: "transform 2.2s cubic-bezier(0.2, 0.9, 0.2, 1)",
          }}
        >
          <line x1={r2(C)} y1={r2(C + 10)} x2={r2(C)} y2={r2(C - R + 18)} stroke={gold} strokeWidth="1.4" strokeLinecap="round" />
          <circle cx={C} cy={C - R + 30} r="2" fill="none" stroke={gold} strokeWidth="0.8" />
        </g>
        <circle cx={C} cy={C} r="4" fill={gold} />
        <circle cx={C} cy={C} r="1.5" fill="#0a0a0c" />
      </svg>
      {sub && <figcaption className="mt-3 text-center font-display text-lg italic text-muted">{sub}</figcaption>}
    </figure>
  );
}
