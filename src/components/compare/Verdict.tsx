"use client";
// The answer first: which car, how much less it costs a month, why, and how sure we are.
// Then each car's key number, per month, per km or over the whole period.
import { useState } from "react";
import { money, perDistance } from "@/lib/format";
import type { Verdict as VerdictText } from "@/lib/summary";
import type { Confidence } from "@/lib/whatif";
import { useUnits } from "@/lib/units";
import { BodyOutline } from "./BodyOutline";
import { PaymentButtons, PriceBox } from "./CarControls";
import type { Col } from "./CompareGrid";

type Metric = "month" | "km" | "total";

export function Verdict({
  cols,
  names,
  fullNames,
  text,
  confidence,
  why,
  lowest,
  years,
}: {
  cols: Col[];
  names: string[];
  fullNames: string[];
  text: VerdictText;
  confidence: Confidence;
  why: string;
  lowest: { index: number; basis: "net" | "running" };
  years: number;
}) {
  const { units } = useUnits();
  const [metric, setMetric] = useState<Metric>("month");
  const running = lowest.basis === "running";
  const total = (c: Col) => (running ? c.result.runningCost : c.result.netCost);
  const value = (c: Col) =>
    metric === "month" ? money(total(c) / c.result.months) : metric === "km" ? perDistance(total(c) / Math.max(1, c.result.totalKm), units) : money(total(c));
  const caption = {
    month: running ? "a month to run" : "real cost a month",
    km: running ? "to run" : "real cost",
    total: running ? `to run over ${years} years` : `real cost over ${years} years`,
  }[metric];
  const tabs: [Metric, string][] = [
    ["month", "Per month"],
    ["km", units === "km" ? "Per km" : "Per mile"],
    ["total", `Total, ${years} years`],
  ];

  return (
    <section aria-labelledby="verdict-title" className="rounded-sm border border-line-strong bg-white p-5 sm:p-7">
      <p className="label text-accent">The answer</p>
      <h2 id="verdict-title" aria-live="polite" className="title mt-2 text-3xl leading-tight sm:text-4xl">
        {text.headline}
      </h2>
      <p className="prose-serif mt-3 text-base leading-relaxed sm:text-lg">{text.detail}</p>
      <div className="mt-5 border-t border-line pt-4">
        <p className="text-[15px]">
          <span className="font-semibold">How sure is this?</span>{" "}
          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${confidence === "Low" ? "bg-warn/10 text-warn" : "bg-accent-soft text-accent"}`}>{confidence}</span>
        </p>
        <p className="mt-2 text-sm leading-snug text-muted">{why}</p>
      </div>

      <div className="no-print mt-6 flex flex-wrap gap-2 text-xs" role="group" aria-label="Show each car's cost per month, per kilometre or in total">
        {tabs.map(([m, label]) => (
          <button
            key={m}
            type="button"
            aria-pressed={metric === m}
            onClick={() => setMetric(m)}
            className={`min-h-9 rounded-full border px-3.5 py-1.5 tracking-wide ${metric === m ? "border-fg bg-fg text-white" : "border-line text-muted hover:text-fg"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={`mt-3 grid gap-3 ${cols.length > 2 ? "grid-cols-2" : "grid-cols-2"}`}>
        {cols.map((c, i) => {
          const win = lowest.index === i;
          return (
            // Each tile: the payment choice above the photo, the price box below it (owner's request, 2026-12-10).
            // They change the same numbers as the car's column; the photo and name jump to that column.
            <div key={c.key} className={`flex flex-col border p-3 ${win ? "border-accent bg-accent-soft" : "border-line"}`}>
              <div className="no-print mb-2">
                <PaymentButtons c={c} name={names[i]} where=" (answer card)" full />
              </div>
              <a href={`#car-${c.key}`} className="block aspect-[16/9] overflow-hidden bg-soft" aria-label={`Go to ${fullNames[i]} in the table`}>
                {c.v.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.v.photo.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <BodyOutline body={c.v.body} className="h-full w-full p-2" />
                )}
              </a>
              <div className="no-print mt-2">
                <PriceBox c={c} name={names[i]} where=" (answer card)" small />
              </div>
              <a href={`#car-${c.key}`} className="mt-2 block text-sm font-semibold leading-snug hover:underline" title={fullNames[i]}>
                {fullNames[i]}
              </a>
              <span className="title mt-2 block text-2xl">{c.pending ? "—" : value(c)}</span>
              <span className="block text-xs text-muted">{caption}</span>
              {/* The payment itself, so a lease's lower monthly payment is plain to see beside its real cost */}
              {!c.pending && (
                <span className="mt-1 block text-xs text-fg">
                  {c.result.payment === "cash" ? "Paid in cash" : `${money(c.result.monthlyPayment)} a month ${c.result.payment === "lease" ? "lease" : "loan"} payment`}
                </span>
              )}
              {win && <span className="eyebrow mt-1 block text-[11px] text-accent">Lowest cost</span>}
              <span className="sr-only">{names[i]}</span>
            </div>
          );
        })}
      </div>
      {!running && (
        <p className="mt-3 text-xs leading-snug text-muted">
          Real cost: everything you pay over {years} years (price, loan interest, fuel, insurance, upkeep), less what you get back when you sell the car.
        </p>
      )}
      {!running && cols.some((c) => c.result.payment === "lease") && cols.some((c) => c.result.payment !== "lease") && (
        <p className="mt-2 text-xs leading-snug text-muted">
          Why a lease can cost about the same: its monthly payment is lower, but you hand the car back at the end, so there&rsquo;s nothing to sell. With a loan you pay more
          each month, then get money back when you sell.
        </p>
      )}
    </section>
  );
}
