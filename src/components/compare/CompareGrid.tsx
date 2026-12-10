"use client";
// The side-by-side comparison: sticky column headers, then collapsible sections of rows that line up across columns.
// On phones the columns scroll sideways (with snap) and the header scrolls with them.
import { useEffect, useRef, useState } from "react";
import {
  SOURCES,
  blended,
  rebateReason,
  retention,
  type ColumnInputs,
  type ColumnResult,
  type Overrides,
  type Payment,
  type SharedInputs,
} from "@/lib/calc";
import { electricUse, fuelUse, int, money, pct, perDistance } from "@/lib/format";
import { monthlyMoney } from "@/lib/monthly";
import { displayName, shortNames, specInUnits, specLine } from "@/lib/names";
import { MAX_COLUMNS } from "@/lib/state";
import { roundGap, roundGapMonth } from "@/lib/summary";
import { KM_PER_MI, useUnits, type Units } from "@/lib/units";
import type { Photo, Vehicle } from "@/lib/vehicle-types";
import { currentTrim } from "@/lib/trim";
import { BodyOutline } from "./BodyOutline";
import { PaymentButtons, PriceBox } from "./CarControls";
import { Chevron, InfoTip, NumberField } from "./controls";

export interface Col {
  key: string;
  v: Vehicle & { photo?: Photo | null };
  inputs: ColumnInputs;
  result: ColumnResult;
  overrides: Overrides;
  trim?: string; // official trim in use
  setTrim: (name: string) => void;
  setOverride: <K extends keyof ColumnInputs>(k: K, val: ColumnInputs[K]) => void;
  resetOverride: (k: keyof ColumnInputs) => void;
  setPayment: (p: Payment) => void;
  setOwned: (owned: boolean) => void; // "I already own it": cash, with today's value in place of a purchase
  canLease: boolean; // false for model years no longer sold new
  pending: boolean; // electric or plug-in car waiting for the home-charging answer: no totals shown yet
  rebateOtherNet?: number; // net cost with the federal EV rebate the other way (set only when the car qualifies)
  remove: () => void;
}

interface Row {
  id: string;
  label: React.ReactNode;
  tip?: React.ReactNode;
  applies?: (c: Col) => boolean;
  cell: (c: Col) => React.ReactNode;
  text: (c: Col) => string; // plain value, used to highlight lines that differ between cars
  strong?: boolean;
  note?: string;
}

interface Section {
  id: string;
  title: string;
  rows: Row[];
  subtotal: Row; // shown even when the section is collapsed
}

export function CompareGrid({
  cols,
  shared,
  lowest,
  onAdd,
  monthly,
  setMonthly,
  controls,
}: {
  monthly: boolean; // headline numbers per month instead of for the whole period
  setMonthly: (m: boolean) => void;
  controls?: React.ReactNode; // switches that act on the table
  cols: Col[];
  shared: SharedInputs;
  lowest: { index: number; basis: "net" | "running" } | null;
  onAdd: () => void;
}) {
  const { units } = useUnits();
  // Breakdown groups start folded (title and total only); the ones opened stay open while the person is on the page
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // The column headers (photos, names, prices) scroll away with the page like everything else; they used to stick to
  // the top and shrink to names only, which hid the photos (owner's request, 2026-12-10).
  const compact = false;

  // Keep the header and the rows scrolled together sideways (phones). Only the part being scrolled leads;
  // copying both ways (and fractions of a pixel on phones) would cancel swipes and smooth scrolling.
  useEffect(() => {
    const h = headRef.current;
    const b = bodyRef.current;
    if (!h || !b) return;
    let leader: HTMLElement | null = null;
    let release = 0;
    const follow = (from: HTMLElement, to: HTMLElement) => () => {
      if (leader && leader !== from) return;
      leader = from;
      if (Math.abs(to.scrollLeft - from.scrollLeft) >= 1) to.scrollLeft = from.scrollLeft;
      window.clearTimeout(release);
      release = window.setTimeout(() => (leader = null), 150);
    };
    const fromBody = follow(b, h);
    const fromHead = follow(h, b);
    b.addEventListener("scroll", fromBody, { passive: true });
    h.addEventListener("scroll", fromHead, { passive: true });
    return () => {
      b.removeEventListener("scroll", fromBody);
      h.removeEventListener("scroll", fromHead);
      window.clearTimeout(release);
    };
  }, []);

  const slots = Math.min(MAX_COLUMNS, cols.length + (cols.length < MAX_COLUMNS ? 1 : 0));
  // Desktop: label column + one column per slot. Phones: no label column (labels sit above each row).
  const gridStyle = { "--slots": slots } as React.CSSProperties;
  // Phones: one or two cars fit side by side without swiping; three or four scroll sideways.
  const fit = cols.length <= 2;
  const gridClass = `grid ${fit ? (cols.length ? "grid-cols-2" : "grid-cols-1") : "grid-cols-[repeat(var(--slots),78vw)]"} sm:grid-cols-[repeat(var(--slots),320px)] lg:grid-cols-[220px_repeat(var(--slots),minmax(0,1fr))]`;
  const wide = fit ? "w-full sm:w-max sm:min-w-full lg:w-auto" : "w-max min-w-full lg:w-auto";
  // With two cars on a phone the "Add vehicle" slot moves to its own button below the headers
  const addCell = cols.length === 2 ? "hidden sm:block" : "";

  const sections = buildSections(shared, units);
  const realCostRow: Row = {
    id: "real-cost",
    label: "Real cost: what you pay, less resale",
    cell: (c) => (c.pending ? <span className="font-normal text-muted">—</span> : money(c.result.netCost)),
    text: (c) => String(c.result.netCost),
  };
  const years = shared.years;

  const visible = (r: Row) => cols.some((c) => !r.applies || r.applies(c));
  const differs = (r: Row) => {
    if (cols.length < 2) return false;
    const texts = cols.map((c) => (!r.applies || r.applies(c) ? r.text(c) : "—"));
    return texts.some((t) => t !== texts[0]);
  };

  return (
    // overflow-anchor: when the sticky header shrinks, browsers that "anchor" the scroll position (Chrome, Edge,
    // Firefox) jumped the page back by the height it lost, so the header and its Add button moved away from the
    // pointer and a click on it missed. With anchoring off here the header collapses in place, as it already did in Safari.
    <div className="print-full font-label [overflow-anchor:none]">
      <CarBar cols={cols} lowest={lowest} headRef={headRef} />
      {/* Column headers */}
      <div className="relative z-30 border-b border-line bg-white">
        {/* Phones and tablets: buttons to move between columns (swiping works too) */}
        {cols.length > 0 && (
          <div className={`no-print mx-auto max-w-7xl items-center justify-between px-4 pt-2 text-xs text-muted sm:px-6 lg:hidden ${fit ? "hidden sm:flex" : "flex"}`}>
            <span>Swipe or tap the arrows to see each vehicle</span>
            <span className="flex gap-2">
              {([-1, 1] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  aria-label={dir < 0 ? "Previous vehicle" : "Next vehicle"}
                  onClick={() => {
                    const b = bodyRef.current;
                    const cell = b?.querySelector<HTMLElement>(".snap-start");
                    if (b) b.scrollBy({ left: dir * (cell?.offsetWidth ?? b.clientWidth * 0.8), behavior: "smooth" });
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-lg leading-none text-fg hover:border-fg"
                >
                  {dir < 0 ? "‹" : "›"}
                </button>
              ))}
            </span>
          </div>
        )}
        <div ref={headRef} className="no-scrollbar mx-auto max-w-7xl overflow-x-auto px-4 sm:px-6 print:overflow-visible">
          <div className={`${wide} ${gridClass}`} style={gridStyle}>
            <div className="eyebrow hidden items-end pb-6 text-muted lg:flex">
              {cols.length ? `${years}-year cost, Alberta` : "Add up to four vehicles to compare."}
            </div>
            {cols.map((c, i) => (
              <ColumnHeader key={c.key} c={c} compact={compact} isLowest={lowest?.index === i && cols.length > 1} basis={lowest?.basis} />
            ))}
            {cols.length < MAX_COLUMNS && (
              <div className={`snap-start px-2 sm:px-3 ${addCell} ${compact ? "py-2" : "py-4"}`}>
                <button
                  type="button"
                  onClick={onAdd}
                  className={`no-print group flex h-full w-full items-center justify-center border border-line bg-soft text-muted transition hover:border-fg hover:text-fg ${compact ? "min-h-0 gap-3 py-2" : "min-h-40 flex-col"}`}
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line-strong text-2xl font-light leading-none transition group-hover:border-fg">+</span>
                  <span className={`eyebrow ${compact ? "" : "mt-4"}`}>Add a vehicle</span>
                </button>
              </div>
            )}
          </div>
          {cols.length === 2 && !compact && (
            <button type="button" onClick={onAdd} className="eyebrow no-print mb-3 w-full border border-line bg-soft py-3 text-muted hover:border-fg hover:text-fg sm:hidden">
              + Add another vehicle
            </button>
          )}
        </div>
      </div>

      {cols.length >= MAX_COLUMNS && (
        <p className="no-print mx-auto max-w-7xl px-4 pt-4 text-sm text-muted sm:px-6" role="status">
          Four cars is the most you can compare at once. Remove one (the × beside its name) to add another.
        </p>
      )}
      {!fit && cols.length > 0 && <PhoneCards cols={cols} units={units} years={years} lowest={lowest} monthly={monthly} winterMonths={shared.winterMonths} />}
      <div ref={bodyRef} className="no-scrollbar mx-auto max-w-7xl snap-x snap-proximity overflow-x-auto px-4 sm:px-6 lg:snap-none print:overflow-visible">
        {cols.length === 0 ? (
          <p className="py-16 text-center text-muted">Your comparison is empty. Use “Add vehicle” to start.</p>
        ) : (
          // As wide as all the columns, so row lines run the full width when scrolled sideways
          <div className={wide}>
            {/* Summary block, always open */}
            <div className="no-print sticky left-0 flex w-[calc(100vw-2rem)] items-center gap-4 pt-6 text-xs sm:w-auto">
              <span className="eyebrow text-muted">Show the cost</span>
              <div className="inline-flex rounded-full border border-line p-0.5" role="group" aria-label="Show the cost for the whole period or per month">
                {[false, true].map((m) => (
                  <button key={String(m)} type="button" aria-pressed={monthly === m} onClick={() => setMonthly(m)} className={`rounded-full px-4 py-1.5 tracking-wide ${monthly === m ? "bg-fg text-white" : "text-muted hover:text-fg"}`}>
                    {m ? "Per month" : `Over ${years} year${years > 1 ? "s" : ""}`}
                  </button>
                ))}
              </div>
            </div>
            {/* Three or four cars on a phone are shown as stacked cards above instead (see PhoneCards) */}
            <SummaryRows cols={cols} gridClass={gridClass} gridStyle={gridStyle} units={units} years={years} lowest={lowest} monthly={monthly} addCell={addCell} winterMonths={shared.winterMonths} className={fit ? "" : "hidden sm:block"} />
            {controls && <div className="no-print sticky left-0 flex w-[calc(100vw-2rem)] flex-wrap items-center gap-x-8 gap-y-3 border-t border-line-strong py-5 sm:w-auto">{controls}</div>}
            <div id="full-breakdown">
            <h2 className="title sticky left-0 mt-6 w-[calc(100vw-2rem)] border-t border-line-strong pt-6 text-2xl sm:w-auto">Full breakdown</h2>
            <div className="no-print sticky left-0 flex w-[calc(100vw-2rem)] flex-wrap items-center justify-between gap-3 border-t border-line py-4 sm:w-auto">
              <p className="text-xs text-muted">
                Tap a group to open it. Tap a boxed number, like <span className="mx-1 inline-block rounded-sm border border-line-strong bg-white px-1.5 align-middle">$ 0</span>, to change it. Plain
                numbers are worked out for you.
                {cols.length > 1 && (
                  <>
                    {" "}
                    <span className="ml-1 inline-block h-2.5 w-2.5 rounded-full bg-accent align-middle" aria-hidden /> Highlighted lines differ between your cars.
                  </>
                )}
              </p>
            </div>
            {sections.map((s) => {
              const rows = s.rows.filter(visible);
              const isOpen = !!open[s.id];
              return (
                <section key={s.id} aria-labelledby={`sec-${s.id}`} className="border-t border-line-strong">
                  <SectionHead s={s} isOpen={isOpen} toggle={() => setOpen((o) => ({ ...o, [s.id]: !isOpen }))} lines={rows.length} cols={cols} gridClass={gridClass} gridStyle={gridStyle} addCell={addCell} />
                  {isOpen && rows.map((r) => <GridRow key={r.id} r={r} cols={cols} gridClass={gridClass} gridStyle={gridStyle} addCell={addCell} differs={differs(r)} />)}
                </section>
              );
            })}
            {/* The fifth group: the real cost, always shown */}
            <GridRow r={realCostRow} cols={cols} gridClass={gridClass} gridStyle={gridStyle} addCell={addCell} subtotal />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Phones and small tablets (under 768 px): once the car photos have scrolled off the top, a slim bar keeps each car's
 * small photo, name and cost per month on screen. Tapping a car scrolls back up to its column.
 */
function CarBar({ cols, lowest, headRef }: { cols: Col[]; lowest: { index: number; basis: "net" | "running" } | null; headRef: React.RefObject<HTMLDivElement | null> }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = headRef.current;
    if (!el) return;
    const check = () => {
      const r = el.getBoundingClientRect();
      const end = el.closest(".print-full")?.getBoundingClientRect().bottom ?? Infinity;
      setShow(r.bottom < 0 && end > 160);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [headRef]);
  if (cols.length === 0) return null;
  const names = shortNames(cols.map((c) => ({ v: c.v, payment: c.inputs.payment })));
  const perMonth = (c: Col) => (lowest?.basis === "running" ? c.result.runningCost / c.result.months : c.result.perMonth);
  return (
    <div
      aria-hidden={!show}
      className={`no-print fixed inset-x-0 top-0 z-50 border-b border-line bg-white/95 px-3 py-2 shadow-[0_8px_24px_rgba(34,31,28,0.08)] backdrop-blur transition-transform duration-200 md:hidden ${show ? "translate-y-0" : "-translate-y-full"}`}
    >
      <div className={`grid gap-2 ${cols.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
        {cols.map((c, i) => {
          const win = lowest?.index === i && cols.length > 1;
          return (
            <button
              key={c.key}
              type="button"
              tabIndex={show ? 0 : -1}
              onClick={() => document.getElementById(`car-${c.key}`)?.scrollIntoView({ behavior: "smooth", block: "start", inline: "center" })}
              className={`flex min-h-11 items-center gap-2 rounded-sm border px-2 py-1.5 text-left ${win ? "border-accent bg-accent-soft" : "border-line"}`}
            >
              <span className="h-9 w-12 shrink-0 overflow-hidden bg-soft">
                {c.v.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.v.photo.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <BodyOutline body={c.v.body} className="h-full w-full p-1" />
                )}
              </span>
              <span className="min-w-0 text-[13px] leading-tight">
                <span className="block font-semibold">{names[i]}</span>
                <span className="block">{c.pending ? "—" : `${money(perMonth(c))} a month`}</span>
                {win && <span className="block text-[11px] font-semibold uppercase tracking-wider text-accent">Lowest cost</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const signedMoney = (x: number) => (x < 0 ? `−${money(-x)}` : `+${money(x)}`);

/** A folded breakdown group: its title (tap to open) and its total for each car on one line. */
function SectionHead({
  s,
  isOpen,
  toggle,
  lines,
  cols,
  gridClass,
  gridStyle,
  addCell,
}: {
  s: Section;
  isOpen: boolean;
  toggle: () => void;
  lines: number;
  cols: Col[];
  gridClass: string;
  gridStyle: React.CSSProperties;
  addCell: string;
}) {
  const button = (
    <button id={`sec-${s.id}`} type="button" aria-expanded={isOpen} onClick={toggle} className="group flex w-full items-start gap-3 py-4 text-left hover:text-accent">
      <span className="mt-1.5"><Chevron open={isOpen} /></span>
      <span>
        <span className="title block text-lg sm:text-xl">{s.title}</span>
        <span className="block text-xs text-muted">
          {s.subtotal.label}
          {!isOpen && lines > 0 && ` · ${lines} lines, tap to open`}
        </span>
      </span>
    </button>
  );
  return (
    <div>
      <div className="sticky left-0 w-[calc(100vw-2rem)] sm:w-auto lg:hidden">{button}</div>
      <div className={gridClass} style={gridStyle}>
        <div className="hidden pr-4 lg:block">{button}</div>
        {cols.map((c) => (
          <div key={c.key} className="min-w-0 snap-start px-2 pb-4 text-base sm:px-3 lg:py-5">
            {c.pending ? <span className="text-muted">—</span> : s.subtotal.cell(c)}
          </div>
        ))}
        {cols.length < MAX_COLUMNS && <div className={addCell} />}
      </div>
    </div>
  );
}

function GridRow({
  r,
  cols,
  gridClass,
  gridStyle,
  subtotal,
  addCell,
  differs,
}: {
  r: Row;
  cols: Col[];
  gridClass: string;
  gridStyle: React.CSSProperties;
  subtotal?: boolean;
  addCell: string;
  differs?: boolean;
}) {
  const mark = differs ? (
    <>
      <span className="mr-2 inline-block h-2 w-2 rounded-full bg-accent align-middle" aria-hidden />
      <span className="sr-only">(differs) </span>
    </>
  ) : null;
  return (
    <div className={`${subtotal ? "border-t border-line-strong" : "border-t border-line"} ${differs ? "bg-accent-soft/50" : ""}`}>
      <div className={`sticky left-0 w-[calc(100vw-2rem)] pr-2 pt-4 sm:w-auto lg:hidden ${subtotal ? "eyebrow text-fg" : "prose-serif text-xs italic text-muted"}`}>
        {mark}
        {r.label}
        {r.tip && <InfoTip>{r.tip}</InfoTip>}
      </div>
      <div className={gridClass} style={gridStyle}>
        <div className={`hidden pr-4 lg:block ${subtotal ? "eyebrow py-5 text-fg" : "prose-serif py-4 text-[15px] text-fg"}`}>
          {mark}
          {r.label}
          {r.tip && <InfoTip>{r.tip}</InfoTip>}
        </div>
        {cols.map((c) => (
          <div key={c.key} className={`min-w-0 snap-start px-2 text-sm sm:px-3 ${subtotal ? "py-5 text-lg font-light" : "py-4"} ${r.strong && !subtotal ? "font-semibold" : ""}`}>
            {!r.applies || r.applies(c) ? r.cell(c) : <span className="font-normal text-muted">—</span>}
          </div>
        ))}
        {cols.length < MAX_COLUMNS && <div className={addCell} />}
      </div>
    </div>
  );
}

function ColumnHeader({ c, isLowest, basis, compact }: { c: Col; isLowest: boolean; basis?: "net" | "running"; compact: boolean }) {
  const { v } = c;
  const { units } = useUnits();
  const name = displayName(v);
  return (
    <div id={`car-${c.key}`} className={`relative min-w-0 snap-start scroll-mt-28 px-2 sm:px-3 ${compact ? "py-2" : "pb-6 pt-6"}`}>
      <button
        type="button"
        onClick={c.remove}
        aria-label={`Remove ${name}`}
        className="no-print absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-xl leading-none text-muted hover:text-fg"
      >
        ×
      </button>
      {/* The choices sit right above the photo (owner's request, 2026-12-10); the × is at the top right, so they keep clear of it */}
      <div className={`flex flex-wrap items-center gap-2 pt-9 sm:pt-0 sm:pr-10 ${compact ? "" : "mb-3"}`}>
        <PaymentButtons c={c} name={name} />
        {/* New or used changes the price, fees and loan rate, so it is a clear choice (leases are always new) */}
        {c.inputs.owned ? null : c.inputs.payment === "lease" ? (
          <span className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">New (lease)</span>
        ) : (
          <div className="inline-flex rounded-full border border-line p-0.5 text-xs" role="group" aria-label={`New or used, ${name}`}>
            {(["new", "used"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={c.inputs.condition === k}
                onClick={() => c.setOverride("condition", k)}
                className={`rounded-full px-2 py-1 capitalize sm:px-3 ${c.inputs.condition === k ? "bg-fg text-on-accent" : "text-muted hover:text-fg print:hidden"}`}
              >
                {k}
              </button>
            ))}
          </div>
        )}
        {/* Comparing a car you already have with one you might buy: nothing is paid to get it */}
        <button
          type="button"
          aria-pressed={!!c.inputs.owned}
          onClick={() => c.setOwned(!c.inputs.owned)}
          title="Choose this if you already own this car and want to compare keeping it with buying another"
          className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-xs ${compact ? "hidden" : ""} ${c.inputs.owned ? "border-accent bg-accent text-on-accent" : "border-line text-muted hover:text-fg print:hidden"}`}
        >
          {c.inputs.owned ? "✓ I already own it" : "I already own it"}
        </button>
        {isLowest && compact && (
          <span className="eyebrow text-accent" title={basis === "running" ? "Lowest running costs" : "Lowest net cost"}>
            Lowest cost
          </span>
        )}
      </div>
      <div className={compact ? "hidden" : ""}>
      <div className="aspect-[16/10] max-h-[30vh] w-full overflow-hidden bg-soft print:aspect-[3/1]">
        {v.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.photo.url} alt={v.photo.match === "year" ? `${v.year} ${v.make} ${v.family} (may not show this exact trim or colour)` : `${v.make} ${v.family} (photo of the model, may not show this year or trim)`} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <BodyOutline body={v.body} className="h-full w-full p-4" />
        )}
      </div>
      {v.photo ? (
        <p className="mt-1 truncate text-[10px] leading-tight text-muted" title={`${v.photo.author}, ${v.photo.license}`}>
          {v.photo.match === "year" ? "Photo" : "Model photo, not this year"}:{" "}
          <a href={v.photo.pageUrl} target="_blank" rel="noreferrer" className="underline">
            {v.photo.author}
          </a>
          ,{" "}
          {v.photo.licenseUrl ? (
            <a href={v.photo.licenseUrl} target="_blank" rel="noreferrer" className="underline">
              {v.photo.license}
            </a>
          ) : (
            v.photo.license
          )}
        </p>
      ) : (
        <p className="mt-1 text-[10px] leading-tight text-muted">No free photo found for this model.</p>
      )}
      {/* The price, editable right under the photo (owner's request, 2026-12-10) */}
      <div className="mt-3">
        <PriceBox c={c} name={name} />
      </div>
      </div>
      {isLowest && !compact && <p className="eyebrow mt-4 text-accent" title={basis === "running" ? "Lowest running costs" : "Lowest net cost"}>Lowest cost</p>}
      <h2 className={`title pr-9 ${compact ? "truncate text-base" : isLowest ? "mt-1 text-lg sm:text-xl" : "mt-4 text-lg sm:text-xl"}`} title={name}>
        {name}
      </h2>
      <p className={`prose-serif mt-1 text-xs italic text-muted ${compact ? "hidden" : ""}`}>
        {specInUnits(specLine(v), units)}
      </p>
      {v.ratingSource === "EPA" && (
        <p className={`text-[11px] text-muted ${compact ? "hidden" : ""}`}>
          Fuel rating from the US EPA (NRCan hasn&rsquo;t published this one yet).
          {v.availabilityNote && <span className="block text-warn">{v.availabilityNote}</span>}
        </p>
      )}
    </div>
  );
}

interface SummaryArgs {
  cols: Col[];
  units: Units;
  years: number;
  lowest: { index: number; basis: "net" | "running" } | null;
  monthly: boolean;
  winterMonths: number;
}
interface SummaryRow {
  label: string;
  val: (c: Col) => React.ReactNode;
}

/** A number in the summary that the person can change in place (the same inputs as the full breakdown). */
function DealField({ c, k, label, ...opts }: { c: Col; k: keyof ColumnInputs; label: string } & Partial<Parameters<typeof NumberField>[0]>) {
  return (
    <span className="flex items-center justify-between gap-3 text-[13px]">
      <span className="text-muted">{label}</span>
      <NumberField
        label={`${label}, ${displayName(c.v)}`}
        value={c.inputs[k] as number}
        changed={k in c.overrides}
        onChange={(v) => c.setOverride(k, v as never)}
        onReset={() => c.resetOverride(k)}
        {...opts}
      />
    </span>
  );
}

/**
 * The key numbers for each car, in the order a buyer asks about them: what it costs, what is paid and what comes back,
 * the payment, the deal behind it, and the regular monthly money. Used by the side-by-side table and by the phone cards.
 */
function summaryRows({ cols, units, years, lowest, monthly, winterMonths }: SummaryArgs): SummaryRow[] {
  const names = shortNames(cols.map((c) => ({ v: c.v, payment: c.inputs.payment })));
  // Older links can leave a cash price out; then every column is shown on running costs, so one row never mixes two bases
  const running = cols.some((c) => c.result.priceExcluded);
  const metric = (c: Col) => (running ? c.result.runningCost : c.result.netCost);
  const best = lowest && cols.length > 1 ? cols[lowest.index] : null;
  const period = `${years} year${years > 1 ? "s" : ""}`;
  const per = (c: Col, v: number) => (monthly ? v / c.result.months : v);
  // An electric car waiting for the home-charging answer shows no numbers at all
  const wait = (c: Col, node: React.ReactNode) => (c.pending ? <span className="text-muted">—</span> : node);
  const small = "mt-1 block text-[13px] font-normal leading-snug text-muted";
  const plugIn = (c: Col) => c.v.fuelType === "ev" || c.v.fuelType === "phev";
  const money5 = { prefix: "$", min: 0, max: 20_000_000, step: 100 };
  return [
    {
      label: running ? (monthly ? "Running costs per month" : `Running costs over ${period}`) : monthly ? "Your real cost per month" : `Your real cost over ${period}`,
      val: (c) =>
        c.pending ? (
          <span className="block text-[15px] font-normal leading-snug text-fg">Answer the charging question above to see this car&rsquo;s cost.</span>
        ) : (
          <>
            <span className="text-3xl font-light tracking-tight sm:text-[2.6rem] sm:leading-none">{money(per(c, metric(c)))}</span>
            {running ? (
              <span className="mt-1 block text-[13px] font-normal text-warn">Fuel, insurance and upkeep only. No purchase price, payments or resale are counted for any car.</span>
            ) : c.result.owned ? (
              <span className="prose-serif mt-2 block text-[13px] font-normal italic text-muted">already yours: running costs plus the value the car loses</span>
            ) : c.result.resaleValue ? (
              <span className="prose-serif mt-2 block text-[13px] font-normal italic text-muted">what you pay, less what you get back when you sell</span>
            ) : (
              <span className="mt-1 block text-[13px] font-normal text-muted">No resale: a leased car is handed back</span>
            )}
            {best === c && (
              <ul className="mt-2 space-y-0.5 text-[13px] text-accent">
                {cols.map((o, j) =>
                  o === c || o.pending ? null : (
                    <li key={o.key}>
                      {money(monthly ? roundGapMonth(metric(o) - metric(c), c.result.months) : roundGap(metric(o) - metric(c)))} less {monthly ? "a month " : ""}{running ? "to run " : ""}than {names[j]}
                    </li>
                  ),
                )}
              </ul>
            )}
            {/* Cold weather matters most for electric cars, so it is said on the result, not only in the settings */}
            {plugIn(c) && winterMonths > 0 && (
              <span className={small}>
                Winter is counted: about 35% more electricity per km in the {winterMonths} cold months, so expect noticeably less range on a charge then.
              </span>
            )}
            {!running && c.rebateOtherNet !== undefined && <RebateQuestion c={c} monthly={monthly} />}
          </>
        ),
    },
    // Money out, money back, then the cost above: the three figures side by side with equal weight
    ...(running
      ? []
      : [
          {
            label: `Money you pay over ${period}`,
            // a car you already own is not paid for again: only its running costs leave your account
            val: (c: Col) => wait(c, <span className="font-medium">{money(c.result.totalCost - (c.result.owned ? c.result.price : 0))}</span>),
          },
          {
            label: "Money you get back when you sell",
            val: (c: Col) =>
              wait(
                c,
                c.inputs.payment === "lease" ? (
                  <>
                    <span className="font-medium">$0</span>
                    <span className={small}>a leased car is handed back</span>
                  </>
                ) : c.result.owned ? (
                  <>
                    <span className="font-medium">{money(c.result.resaleValue)}</span>
                    <span className={small}>it is worth about {money(c.result.price)} today, so it loses {money(c.result.price - c.result.resaleValue)}</span>
                  </>
                ) : (
                  <>
                    <span className="font-medium">{money(c.result.resaleValue)}</span>
                    <span className={small}>our estimate of what it sells for after {period}</span>
                  </>
                ),
              ),
          },
        ]),
    // What a buyer means by "monthly": the payment itself, then everything regular that leaves the account
    {
      label: "Loan or lease payment",
      val: (c) =>
        wait(
          c,
          c.result.monthlyPayment > 0 ? (
            <>
              <span className="font-medium">{money(c.result.monthlyPayment)} a month</span>
              <span className={small}>
                or about {money(monthlyMoney(c.result).biweekly)} every two weeks{c.inputs.payment === "lease" ? ", GST included" : `, for ${c.inputs.loanTermMonths} months`}
              </span>
            </>
          ) : c.result.owned ? (
            <span className="text-muted">None: already yours</span>
          ) : (
            <>
              <span className="text-muted">None</span>
              {!c.result.priceExcluded && <span className={small}>{money(c.result.upfront)} paid once, up front</span>}
            </>
          ),
        ),
    },
    // The deal behind the payment, asked here instead of buried in the breakdown: these move the answer by thousands
    ...(running
      ? []
      : [
          {
            label: "Your deal: change any box",
            val: (c: Col) =>
              c.result.owned ? (
                <span className="text-muted">Nothing to buy</span>
              ) : (
                <span className="no-print grid gap-2">
                  {c.inputs.payment !== "cash" && <DealField c={c} k="downPayment" label="Money down" {...money5} />}
                  {c.inputs.payment === "loan" && <DealField c={c} k="loanTermMonths" label="Loan length" suffix="months" min={6} max={96} />}
                  {c.inputs.payment === "loan" && <DealField c={c} k="apr" label="Interest rate" suffix="%" percent decimals={2} min={0} max={0.4} />}
                  {c.inputs.payment === "lease" && <DealField c={c} k="leaseTermMonths" label="Lease length" suffix="months" min={12} max={96} />}
                  {c.inputs.payment !== "lease" && <DealField c={c} k="tradeIn" label="Trade-in of your old car" {...money5} />}
                </span>
              ),
          },
        ]),
    {
      label: "Leaves your account each month",
      val: (c) =>
        wait(
          c,
          <>
            <span className="font-medium">about {money(monthlyMoney(c.result).leavesAccount)}</span>
            <span className={small}>
              {c.result.monthlyPayment > 0 ? "payment, " : ""}fuel, insurance, upkeep and registration in year 1; tires and repairs are extra
            </span>
          </>,
        ),
    },
    {
      label: "Insurance a year: our guess",
      val: (c) => (
        <>
          <span className="no-print">
            <DealField c={c} k="insurancePerYear" label="Per year" {...money5} />
          </span>
          <span className={small}>
            {"insurancePerYear" in c.overrides ? "Your number." : "An Alberta average for this model. Your age, driving record and address can change it a lot: type in a real quote."}
          </span>
        </>
      ),
    },
    ...(running
      ? []
      : [
          monthly
            ? { label: `Your real cost over ${period}`, val: (c: Col) => wait(c, money(c.result.netCost)) }
            : { label: "Real cost per month", val: (c: Col) => wait(c, money(c.result.perMonth)) },
          { label: units === "km" ? "Per kilometre" : "Per mile", val: (c: Col) => wait(c, perDistance(c.result.perKm, units)) },
          { label: "Running costs only", val: (c: Col) => wait(c, money(c.result.runningCost)) },
        ]),
  ];
}

function SummaryRows({ gridClass, gridStyle, addCell, className = "", ...args }: SummaryArgs & { gridClass: string; gridStyle: React.CSSProperties; addCell: string; className?: string }) {
  const { cols, lowest } = args;
  const rows = summaryRows(args);
  const best = lowest && cols.length > 1 ? cols[lowest.index] : null;
  return (
    <div className={`pb-6 pt-4 ${className}`}>
      {rows.map((r, ri) => (
        <div key={r.label} className="border-t border-line first:border-t-0">
          <div className="eyebrow sticky left-0 w-[calc(100vw-2rem)] pr-2 pt-4 text-muted sm:w-auto lg:hidden">{r.label}</div>
          <div className={gridClass} style={gridStyle}>
            <div className={`eyebrow hidden pr-4 text-muted lg:block ${ri === 0 ? "py-7" : "py-4"}`}>{r.label}</div>
            {cols.map((c) => (
              <div key={c.key} className={`min-w-0 snap-start px-2 sm:px-3 ${ri === 0 ? "py-7" : "py-4 text-[15px]"} ${best === c && ri === 0 ? "border-t-2 border-accent" : ""}`}>
                {r.val(c)}
              </div>
            ))}
            {cols.length < MAX_COLUMNS && <div className={addCell} />}
          </div>
        </div>
      ))}
      <LowestNote lowest={lowest} show={cols.length > 1} />
    </div>
  );
}

function LowestNote({ lowest, show }: { lowest: SummaryArgs["lowest"]; show: boolean }) {
  if (!lowest || !show) return null;
  return (
    <p className="prose-serif sticky left-0 pt-3 text-xs italic text-muted">
      “Lowest cost” compares {lowest.basis === "net" ? "your real cost: everything you pay, less what the car sells for at the end (net cost)" : "running costs only, because a cash column leaves out its purchase price. Switch on “Include purchase price for cash” below to compare the full cost"}.
    </p>
  );
}

/**
 * Phones with three or four cars: one card per car, cheapest first, so every car can be read by scrolling down.
 * (Side by side, only one car fits the screen at a time and the others have to be swiped to.)
 */
function PhoneCards(args: SummaryArgs) {
  const { cols, lowest } = args;
  const rows = summaryRows(args);
  const running = cols.some((c) => c.result.priceExcluded);
  const cost = (c: Col) => (c.pending ? Infinity : running ? c.result.runningCost : c.result.netCost);
  const ordered = [...cols].sort((a, b) => cost(a) - cost(b));
  const best = lowest ? cols[lowest.index] : null;
  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 pb-6 pt-4 sm:hidden print:hidden" aria-label="Your cars, cheapest first">
      <p className="eyebrow text-muted">Your cars, cheapest first</p>
      {ordered.map((c) => (
        <article key={c.key} className={`rounded-sm border bg-white px-4 py-4 ${best === c ? "border-accent" : "border-line-strong"}`}>
          {best === c && <p className="eyebrow text-accent">Lowest cost</p>}
          <h3 className="title text-lg">{displayName(c.v)}</h3>
          <p className="text-sm text-muted">{c.inputs.owned ? "Already yours" : `${c.inputs.condition === "new" ? "New" : "Used"}, paid by ${c.inputs.payment}`}</p>
          <dl className="mt-2">
            {rows.map((r) => (
              <div key={r.label} className="border-t border-line py-3 first:border-t-0">
                <dt className="eyebrow text-muted">{r.label}</dt>
                <dd className="mt-1 text-[15px]">{r.val(c)}</dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
      <LowestNote lowest={lowest} show />
    </div>
  );
}

/**
 * The federal EV rebate has conditions we can't check (one per person, where the car is built), so the person decides.
 * Until they say yes it is not counted, and the cost the other way is always shown.
 */
function RebateQuestion({ c, monthly }: { c: Col; monthly: boolean }) {
  const offered = c.inputs.rebateOffered ?? 0;
  const counted = !!c.inputs.rebateExpected;
  const other = monthly ? (c.rebateOtherNet ?? 0) / c.result.months : (c.rebateOtherNet ?? 0);
  const name = displayName(c.v);
  return (
    <div className="no-print mt-3 rounded-sm border border-accent/40 bg-accent-soft px-3 py-3 text-[13px] font-normal leading-snug text-fg" role="group" aria-label={`Federal EV rebate, ${name}`}>
      <p className="font-medium">Do you expect the {money(offered)} federal EV rebate?</p>
      <p className="mt-1 text-muted">New cars only, one per person, and the car must be built in Canada or a free-trade partner country. Ask the dealer.</p>
      <div className="mt-2 inline-flex rounded-full border border-line bg-white p-0.5" role="group" aria-label={`Count the rebate for ${name}`}>
        {[true, false].map((yes) => (
          <button
            key={String(yes)}
            type="button"
            aria-pressed={counted === yes}
            onClick={() => c.setOverride("rebateExpected", yes)}
            className={`min-h-9 rounded-full px-4 py-1.5 ${counted === yes ? "bg-accent text-on-accent" : "text-muted hover:text-fg"}`}
          >
            {yes ? "Yes" : "No"}
          </button>
        ))}
      </div>
      <p className="mt-2">
        {counted ? "Counted." : "Not counted."} {counted ? "Without" : "With"} it: <span className="font-medium">{money(other)}</span>
        {monthly ? " a month" : ""}.
      </p>
    </div>
  );
}

// ---------- row definitions ----------

function buildSections(shared: SharedInputs, units: Units): Section[] {
  // the federal rebate amounts for the year the car is bought (they drop on January 1, 2027)
  const evap = shared.currentYear >= 2027 ? SOURCES.evap.value.from2027 : SOURCES.evap.value;
  const is = (...p: Payment[]) => (c: Col) => p.includes(c.inputs.payment);
  const plugIn = (c: Col) => c.v.fuelType === "ev" || c.v.fuelType === "phev";

  // An editable money/number cell bound to one column input
  // Plain names for screen readers, e.g. "Down payment, 2026 Toyota RAV4"
  const NAMES: Partial<Record<keyof ColumnInputs, string>> = {
    price: "Price", freightPdi: "Freight and PDI", docFee: "Documentation fee", levies: "A/C tax and tire levy",
    luxuryTax: "Luxury tax", rebate: "Federal EV rebate", downPayment: "Down payment", tradeIn: "Trade-in value",
    apr: "Loan rate", loanTermMonths: "Loan term in months", leaseRate: "Lease rate", leaseTermMonths: "Lease term in months",
    residualPct: "Residual value", kmAllowancePerYear: "Km allowance per year", excessKmRate: "Charge per extra km",
    acquisitionFee: "Acquisition fee", dispositionFee: "Disposition fee", insurancePerYear: "Insurance per year",
    maintenancePerKm: "Maintenance per km", winterTireSet: "Winter tires on rims", tireSet: "Replacement tires",
    repairsPerYear: "Repairs reserve per year", warrantyYears: "Basic warranty in years", serviceMonths: "Months between service visits",
    serviceVisitCost: "Yearly service visit", serviceShortVisitCost: "Extra service visit", freeMaintYears: "Free maintenance in years",
    tireSwapPerYear: "Tire swaps per year", homeChargerCost: "Home charger", phevElectricShare: "Share driven on electricity",
    retentionYear1: "Value kept after year 1", retentionYearly: "Value kept each later year",
  };
  const edit = (k: keyof ColumnInputs, opts: Partial<Parameters<typeof NumberField>[0]> = {}) =>
    function EditCell(c: Col) {
      return (
        <NumberField
          label={`${NAMES[k] ?? String(k)}, ${c.v.year} ${c.v.make} ${c.v.model}`}
          value={c.inputs[k] as number}
          changed={k in c.overrides}
          onChange={(val) => c.setOverride(k, val as never)}
          onReset={() => c.resetOverride(k)}
          {...opts}
        />
      );
    };
  const moneyEdit = (k: keyof ColumnInputs) => edit(k, { prefix: "$", min: 0, max: 20_000_000, step: 100 });
  const txt = (k: keyof ColumnInputs) => (c: Col) => String(c.inputs[k]);
  const resultMoney = (k: keyof ColumnResult) => ({ cell: (c: Col) => money(c.result[k] as number), text: (c: Col) => money(c.result[k] as number) });
  const sum = (c: Col, k: keyof ColumnResult["years"][number]) => c.result.years.reduce((a, y) => a + (y[k] as number), 0);

  const list: Omit<Section, "subtotal">[] = [
    {
      id: "getting",
      title: "Getting the car",
      rows: [
        {
          id: "condition",
          label: "New or used",
          tip: "Older model years can only be bought used, so we pre-fill an estimated used price: the original MSRP less depreciation. Leases are always new.",
          cell: (c) =>
            c.inputs.payment === "lease" ? (
              "New (lease)"
            ) : (
              <select
                aria-label="New or used"
                value={c.inputs.condition}
                onChange={(e) => c.setOverride("condition", e.target.value as "new" | "used")}
                className="rounded-md border border-line-strong bg-soft px-2 py-1"
              >
                <option value="new">New</option>
                <option value="used">Used</option>
              </select>
            ),
          text: (c) => c.inputs.condition,
        },
        {
          id: "price",
          label: "Price",
          tip: "New: manufacturer's suggested retail price (MSRP) before freight, fees and GST. Used: estimated market price today. Every price is pre-filled; change it to the price you were quoted.",
          cell: (c) => (
            <div>
              <TrimPicker c={c} />
              {edit("price", { prefix: "$", min: 500, max: 20_000_000, step: 100 })(c)}
              <PriceStatus c={c} />
            </div>
          ),
          text: txt("price"),
        },
        { id: "freight", label: "Delivery charge (freight and PDI)", tip: "What the maker charges to deliver the car and get it ready (PDI means pre-delivery inspection). New cars only.", cell: moneyEdit("freightPdi"), text: txt("freightPdi") },
        { id: "doc", label: "Dealer paperwork fee", tip: "The dealer's documentation fee. It varies by dealer ($300–$1,000) and you can ask to have it lowered.", cell: moneyEdit("docFee"), text: txt("docFee") },
        { id: "levies", label: "Air-conditioning tax and tire fee", tip: "Federal $100 air-conditioner excise tax and Alberta's $4 per tire recycling fee. New cars only.", cell: moneyEdit("levies"), text: txt("levies") },
        {
          id: "luxury",
          label: "Federal luxury tax",
          tip: "Cars over $100,000: the lesser of 10% of the price or 20% of the amount over $100,000.",
          applies: (c) => c.inputs.luxuryTax > 0 || "luxuryTax" in c.overrides,
          cell: moneyEdit("luxuryTax"),
          text: txt("luxuryTax"),
        },
        {
          id: "gst",
          label: "GST (5%)",
          tip: "Alberta has no PST. Buying: GST on price + fees − trade-in. Leasing: GST on each payment and on the down payment.",
          cell: (c) => (c.inputs.payment === "lease" ? <span>{money(c.result.gst)} <span className="text-xs text-muted">over the period</span></span> : money(c.result.gst)),
          text: (c) => money(c.result.gst),
        },
        {
          id: "rebate",
          label: "Federal EV rebate",
          tip: `Up to ${money(evap.ev)} for electric and ${money(evap.phev)} for plug-in hybrids bought or leased new in ${shared.currentYear}, if the final price is ${money(SOURCES.evap.value.cap)} or less (no cap for Canadian-made) and the car is made in Canada or a free-trade partner country. One per person. Leases under 48 months get less. Check eligibility for your exact car.`,
          applies: plugIn,
          cell: (c) => {
            const why =
              c.inputs.rebate > 0
                ? null
                : "rebate" in c.overrides
                  ? "You set this to $0."
                  : c.inputs.owned
                    ? "Not counted: you already own this car."
                    : (c.inputs.rebateOffered ?? 0) > 0
                      ? `Not counted yet. Answer the rebate question under this car's cost to count ${money(c.inputs.rebateOffered ?? 0)}.`
                      : rebateReason(c.v, c.inputs.payment, c.inputs.condition, c.inputs.price + c.inputs.freightPdi + c.inputs.docFee + c.inputs.levies, c.inputs.leaseTermMonths, shared.currentYear);
            return (
              <div>
                {moneyEdit("rebate")(c)}
                {why && <p className="mt-1 max-w-[16rem] text-xs leading-snug text-muted">{why}</p>}
              </div>
            );
          },
          text: txt("rebate"),
        },
        { id: "down", label: "Money down (down payment)", tip: "Money you pay on day one. On a loan it lowers what you borrow; on a lease it lowers each payment.", applies: is("loan", "lease"), cell: moneyEdit("downPayment"), text: txt("downPayment") },
        { id: "trade", label: "Trade-in value", tip: "What the dealer gives you for your old car. It also reduces the amount GST is charged on.", applies: (c) => is("loan", "cash")(c) && !c.inputs.owned && !c.result.priceExcluded, cell: moneyEdit("tradeIn"), text: txt("tradeIn") },
      ],
    },
    {
      id: "financing",
      title: "Financing",
      rows: [
        { id: "apr", label: "Loan interest rate (APR)", tip: "The yearly interest the lender charges. A typical bank rate is pre-filled; type the rate you are offered.", applies: is("loan"), cell: edit("apr", { suffix: "%", percent: true, decimals: 2, min: 0, max: 0.4 }), text: txt("apr") },
        { id: "loanTerm", label: "Loan length", tip: "How many months you make payments. A longer loan means lower payments but more interest in all.", applies: is("loan"), cell: edit("loanTermMonths", { suffix: "months", min: 6, max: 96 }), text: txt("loanTermMonths") },
        { id: "leaseRate", label: "Lease interest rate", tip: "The yearly interest built into the lease payment. Dealers sometimes quote a “money factor” instead: multiply it by 2,400 to get this rate.", applies: is("lease"), cell: edit("leaseRate", { suffix: "%", percent: true, decimals: 2, min: 0, max: 0.4 }), text: txt("leaseRate") },
        { id: "leaseTerm", label: "Lease length", tip: "How many months you keep the car before handing it back.", applies: is("lease"), cell: edit("leaseTermMonths", { suffix: "months", min: 12, max: 96 }), text: txt("leaseTermMonths") },
        { id: "residual", label: "Value at lease end (residual)", tip: "Share of MSRP the leasing company expects the car to be worth at the end. Default: our depreciation curve, slightly lowered.", applies: is("lease"), cell: edit("residualPct", { suffix: "% of MSRP", percent: true, decimals: 1, min: 0, max: 1 }), text: txt("residualPct") },
        {
          id: "allowance",
          label: units === "km" ? "Kilometres the lease allows a year" : "Miles the lease allows a year",
          tip: "A lease sets a yearly distance limit. Driving more than that costs extra for every kilometre over, charged when you hand the car back.",
          applies: is("lease"),
          cell: (c) =>
            units === "km" ? (
              edit("kmAllowancePerYear", { suffix: "km", step: 1000, min: 0 })(c)
            ) : (
              <NumberField
                label="Mile allowance"
                value={c.inputs.kmAllowancePerYear / KM_PER_MI}
                changed={"kmAllowancePerYear" in c.overrides}
                onChange={(val) => c.setOverride("kmAllowancePerYear", val * KM_PER_MI)}
                onReset={() => c.resetOverride("kmAllowancePerYear")}
                suffix="mi"
              />
            ),
          text: txt("kmAllowancePerYear"),
        },
        { id: "excessRate", label: units === "km" ? "Charge per extra km" : "Charge per extra km (CAD)", applies: is("lease"), cell: edit("excessKmRate", { prefix: "$", decimals: 2, min: 0 }), text: txt("excessKmRate") },
        { id: "acq", label: "Lease start fee (acquisition)", tip: "A one-time fee the leasing company charges to set up the lease. It is built into the payments.", applies: is("lease"), cell: moneyEdit("acquisitionFee"), text: txt("acquisitionFee") },
        { id: "disp", label: "Lease return fee (disposition)", tip: "A fee charged when you hand the car back at the end of the lease.", applies: is("lease"), cell: moneyEdit("dispositionFee"), text: txt("dispositionFee") },
        {
          id: "monthly",
          label: "Monthly payment",
          tip: "What you pay the lender or leasing company each month. Fuel, insurance and upkeep are on top of this.",
          applies: is("loan", "lease"),
          strong: true,
          cell: (c) => (
            <span>
              {money(c.result.monthlyPayment)}
              {c.inputs.payment === "lease" && <span className="ml-1 text-xs font-normal text-muted">incl. GST</span>}
            </span>
          ),
          text: (c) => money(c.result.monthlyPayment),
        },
        { id: "payments", label: `Lease payments made in ${shared.years} years`, applies: is("lease"), ...resultMoney("paymentsInPeriod") },
        { id: "interest", label: "Interest paid", tip: "The part of your loan payments that goes to the lender for borrowing, not to the car.", applies: is("loan"), ...resultMoney("interestPaid") },
        { id: "leaseFees", label: "Lease fees (incl. GST)", applies: is("lease"), ...resultMoney("leaseFees") },
        { id: "excess", label: units === "km" ? "Extra km charges" : "Extra mileage charges", applies: is("lease"), ...resultMoney("excessKmCharge") },
        {
          id: "cashNote",
          label: "Financing",
          applies: is("cash"),
          cell: () => <span className="text-muted">None — paid in full</span>,
          text: () => "none",
        },
      ],
    },
    {
      id: "running",
      title: "Running costs",
      rows: [
        {
          id: "rating",
          label: "Energy use (NRCan rating, your mix and winter)",
          tip: "NRCan city and highway ratings, weighted by your city/highway split, plus the winter effect for your winter months.",
          cell: (c) => <EnergyRating c={c} shared={shared} units={units} />,
          text: (c) => `${c.v.cityL}-${c.v.hwyL}-${c.v.cityKwh}-${c.v.hwyKwh}`,
        },
        {
          id: "phevShare",
          label: "Driven on electricity",
          tip: "Default from the car's electric range (less in winter) and your daily km, assuming you charge every night. Change it to match your driving.",
          applies: (c) => c.v.fuelType === "phev",
          cell: edit("phevElectricShare", { suffix: "%", percent: true, min: 0, max: 1 }),
          text: txt("phevElectricShare"),
        },
        {
          id: "energy",
          label: "Fuel and electricity",
          cell: (c) => <Total total={sum(c, "energy")} first={c.result.years[0]?.energy} />,
          text: (c) => money(sum(c, "energy")),
        },
        {
          id: "insYear",
          label: "Insurance per year",
          tip: "Estimate for an average Alberta driver with full coverage: Alberta's average premium for each coverage (AIRB, 2025), with collision, comprehensive and injury scaled by the Insurance Bureau of Canada's claim-cost index for this model. Your age, record, postal code and deductibles matter far more, so a real quote is best.",
          cell: (c) => (
            <div>
              {moneyEdit("insurancePerYear")(c)}
              {!("insurancePerYear" in c.overrides) && c.v.ins && (
                <span className="mt-1 block text-xs text-muted">
                  Average driver
                  <InfoTip>
                    Claim-cost indexes (100 = average): collision {c.v.ins.col}, comprehensive {c.v.ins.comp}, injury {c.v.ins.ab}. Source: {c.v.ins.basis}, How
                    Cars Measure Up 2026.
                  </InfoTip>
                </span>
              )}
            </div>
          ),
          text: txt("insurancePerYear"),
        },
        { id: "ins", label: "Insurance", cell: (c) => money(sum(c, "insurance")), text: (c) => money(sum(c, "insurance")) },
        { id: "mntRate", label: units === "km" ? "Maintenance per km" : "Maintenance per km (CAD)", tip: "Oil, brakes, filters and scheduled service. Electric cars need less.", cell: edit("maintenancePerKm", { prefix: "$", decimals: 3, min: 0 }), text: txt("maintenancePerKm") },
        {
          id: "svcSched",
          label: "Carmaker's service schedule (months between visits)",
          tip: "From the carmaker's Canadian site: a visit every so many months or km, whichever comes first. Your maintenance is never less than these visits cost, even if you drive little. Brands we couldn't find use 12 months.",
          cell: (c) => (
            <div>
              {edit("serviceMonths", { min: 1, max: 36, step: 1 })(c)}
              <p className="mt-1 text-xs text-muted">{c.inputs.serviceKm > 0 ? `or every ${c.inputs.serviceKm.toLocaleString("en-CA")} km` : "or when the car's oil-life monitor says"}</p>
            </div>
          ),
          text: (c) => `Every ${c.inputs.serviceMonths} months${c.inputs.serviceKm > 0 ? ` or ${c.inputs.serviceKm.toLocaleString("en-CA")} km` : ""}`,
        },
        { id: "svcVisit", label: "Yearly service visit", tip: "Oil change, tire rotation and cabin filter. From Nissan Canada's published prices; luxury brands cost 1.3 times as much. Electric cars need no oil change.", cell: edit("serviceVisitCost", { prefix: "$", min: 0, max: 5000, step: 10 }), text: txt("serviceVisitCost") },
        { id: "svcShort", label: "Each extra visit in a year", tip: "Oil change and tire rotation, for 6-month schedules or high km.", cell: edit("serviceShortVisitCost", { prefix: "$", min: 0, max: 5000, step: 10 }), text: txt("serviceShortVisitCost") },
        {
          id: "freeMaint",
          label: "Free scheduled maintenance from the carmaker (years)",
          tip: "Some carmakers include scheduled maintenance with a new car (for example Genesis, Cadillac, BMW and MINI). Those visits cost you nothing while it lasts.",
          applies: (c) => c.inputs.freeMaintYears > 0 || "freeMaintYears" in c.overrides,
          cell: (c) => (
            <div>
              {edit("freeMaintYears", { min: 0, max: 10, step: 1 })(c)}
              {Number.isFinite(c.inputs.freeMaintKm) && c.inputs.freeMaintKm > 0 && <p className="mt-1 text-xs text-muted">or {c.inputs.freeMaintKm.toLocaleString("en-CA")} km</p>}
            </div>
          ),
          text: txt("freeMaintYears"),
        },
        { id: "mnt", label: "Maintenance", cell: (c) => money(sum(c, "maintenance")), text: (c) => money(sum(c, "maintenance")) },
        { id: "winterSet", label: "Winter tires on rims (bought at start)", applies: () => shared.winterMonths > 0, cell: moneyEdit("winterTireSet"), text: txt("winterTireSet") },
        { id: "tireSet", label: "Replacement set of tires", cell: moneyEdit("tireSet"), text: txt("tireSet") },
        { id: "tireSwap", label: "Seasonal tire swaps per year", tip: "Two swaps a year at a shop (fall and spring), tires already on rims: about $95 each at Alberta shops. Storage isn't included.", applies: () => shared.winterMonths > 0, cell: edit("tireSwapPerYear", { prefix: "$", min: 0, max: 5000, step: 10 }), text: txt("tireSwapPerYear") },
        { id: "tires", label: "Tires", tip: "Winter set at the start, two seasonal swaps a year, then each set is replaced when it reaches its tire life.", cell: (c) => money(sum(c, "tires")), text: (c) => money(sum(c, "tires")) },
        {
          id: "warranty",
          label: "Basic warranty (years)",
          tip: "From the carmaker's Canadian site. It ends at the years or the km, whichever comes first; repairs are only counted after that.",
          cell: (c) => (
            <div>
              {edit("warrantyYears", { min: 0, max: 15, step: 1 })(c)}
              <p className="mt-1 text-xs text-muted">{Number.isFinite(c.inputs.warrantyKm) ? `or ${c.inputs.warrantyKm.toLocaleString("en-CA")} km` : "no km limit"}</p>
            </div>
          ),
          text: (c) => `${c.inputs.warrantyYears} years${Number.isFinite(c.inputs.warrantyKm) ? ` or ${c.inputs.warrantyKm.toLocaleString("en-CA")} km` : ""}`,
        },
        { id: "repairsRate", label: "Repairs reserve per year after warranty", tip: "Money set aside for things that break, for a car up to 5 years old. It grows 6% for each year of age after that (older cars need more repairs), up to 2.5 times.", cell: moneyEdit("repairsPerYear"), text: txt("repairsPerYear") },
        { id: "repairs", label: "Repairs", cell: (c) => money(sum(c, "repairs")), text: (c) => money(sum(c, "repairs")) },
        { id: "reg", label: "Registration (and Alberta EV tax)", cell: (c) => money(sum(c, "registration")), text: (c) => money(sum(c, "registration")) },
        { id: "parking", label: "Parking", applies: () => shared.parkingPerMonth > 0, cell: (c) => money(sum(c, "parking")), text: (c) => money(sum(c, "parking")) },
        {
          id: "charger",
          label: "Home charger (one-time)",
          tip: "Electric cars: an installed Level 2 charger, about $2,000 (our estimate). Plug-in hybrids: $0, because a regular outlet refills their small battery overnight. Change it to match your plans.",
          applies: (c) => plugIn(c) && shared.homeCharging,
          cell: moneyEdit("homeChargerCost"),
          text: txt("homeChargerCost"),
        },
        { id: "runningTotal", label: "Running costs total", strong: true, ...resultMoney("runningCost") },
      ],
    },
    {
      id: "end",
      title: "End of period",
      rows: [
        { id: "balance", label: "Loan balance still owing", tip: "Included in the total: you would have to pay it off.", applies: is("loan"), ...resultMoney("loanBalanceAtEnd") },
        {
          id: "kept",
          label: "Share of its price the car keeps",
          tip: "Share of the original MSRP the car is still worth, from our depreciation curve (Canadian Black Book averages, adjusted by brand and fuel type). Change the curve with the two numbers below.",
          applies: (c) => is("loan", "cash")(c) && !c.result.priceExcluded,
          cell: (c) => pct(retention(c.inputs.ageAtStart + shared.years, c.inputs.retentionYear1, c.inputs.retentionYearly), 0),
          text: (c) => pct(retention(c.inputs.ageAtStart + shared.years, c.inputs.retentionYear1, c.inputs.retentionYearly), 0),
        },
        {
          id: "ret1",
          label: "Value kept after year 1",
          applies: (c) => is("loan", "cash")(c) && !c.result.priceExcluded,
          cell: edit("retentionYear1", { suffix: "%", percent: true, min: 0, max: 1 }),
          text: txt("retentionYear1"),
        },
        {
          id: "retY",
          label: "Value kept each later year",
          applies: (c) => is("loan", "cash")(c) && !c.result.priceExcluded,
          cell: edit("retentionYearly", { suffix: "%", percent: true, min: 0, max: 1 }),
          text: txt("retentionYearly"),
        },
        { id: "resale", label: "Estimated resale value", applies: (c) => is("loan", "cash")(c) && !c.result.priceExcluded, ...resultMoney("resaleValue") },
        {
          id: "buyout",
          label: "Price to buy the car at lease end (not in total)",
          tip: "What it would cost to buy the car at the end of the lease (residual + GST). Shown for information only and not added to the total.",
          applies: is("lease"),
          cell: (c) => <span className="text-muted">{money(c.result.leaseBuyout)}</span>,
          text: (c) => money(c.result.leaseBuyout),
        },
        { id: "net", label: "Net cost", strong: true, ...resultMoney("netCost") },
        {
          id: "km",
          label: units === "km" ? "Total distance" : "Total distance",
          cell: (c) => (units === "km" ? `${int(c.result.totalKm)} km` : `${int(c.result.totalKm / KM_PER_MI)} mi`),
          text: (c) => String(c.result.totalKm),
        },
        {
          id: "notes",
          label: "Notes",
          applies: (c) => c.result.notes.some((n) => !n.startsWith("Purchase price")),
          cell: (c) => (
            <ul className="space-y-1 text-xs text-muted">
              {c.result.notes
                .filter((n) => !n.startsWith("Purchase price"))
                .map((n) => (
                  <li key={n}>{n}</li>
                ))}
            </ul>
          ),
          text: (c) => c.result.notes.join(" "),
        },
      ],
    },
  ];

  // Subtotal rows: sums of results the calculation already produced (shown even when a section is collapsed)
  const subtotals: Record<string, Row> = {
    getting: {
      id: "sub-getting",
      label: "Paid up front",
      tip: "Loan: down payment and trade-in. Lease: down payment with GST. Cash: the full price with fees and GST, less any rebate.",
      cell: (c) =>
        c.result.priceExcluded ? (
          <span className="font-normal text-muted">Not counted (cash price left out)</span>
        ) : c.result.owned ? (
          <span className="font-normal text-muted">$0 (already yours)</span>
        ) : (
          money(c.result.upfront + (c.inputs.payment === "loan" || c.inputs.payment === "cash" ? c.result.tradeIn : 0))
        ),
      text: (c) => String(c.result.upfront),
    },
    financing: {
      id: "sub-financing",
      label: `Payments in ${shared.years} years`,
      tip: "Loan: monthly payments made in the period (interest included). Lease: payments, later down payments and end-of-lease charges.",
      cell: (c) =>
        c.inputs.payment === "cash" ? (
          <span className="font-normal text-muted">None</span>
        ) : (
          money(c.inputs.payment === "loan" ? c.result.paymentsInPeriod : c.result.ownershipCost - c.result.upfront)
        ),
      text: (c) => String(c.result.paymentsInPeriod),
    },
    running: { id: "sub-running", label: "Running costs total", cell: (c) => money(c.result.runningCost), text: (c) => String(c.result.runningCost) },
    end: {
      id: "sub-end",
      label: "Sale price, less any loan still owed",
      tip: "What you get back at the end: the car's estimated sale price, less what is still owed on the loan. A leased car is handed back.",
      cell: (c) =>
        c.inputs.payment === "lease" ? (
          <span className="font-normal text-muted">$0 (handed back)</span>
        ) : (
          signedMoney(c.result.resaleValue - c.result.loanBalanceAtEnd)
        ),
      text: (c) => String(c.result.resaleValue - c.result.loanBalanceAtEnd),
    },
  };
  return list.map((sec) => ({ ...sec, rows: sec.rows.filter((r) => r.id !== "runningTotal" && r.id !== "net"), subtotal: subtotals[sec.id] }));
}

function Total({ total, first }: { total: number; first?: number }) {
  return (
    <span>
      {money(total)}
      {first !== undefined && <span className="block text-xs text-muted">year 1: {money(first)}</span>}
    </span>
  );
}

/** Trim menu for cars with official Canadian trims (new cars only: used prices come from the base price). */
function TrimPicker({ c }: { c: Col }) {
  const trims = c.v.trims;
  if (!trims?.length || c.inputs.condition !== "new") return null;
  if (trims.length === 1) return <span className="mb-1 block text-xs text-muted">Trim: {trims[0].name}</span>;
  return (
    <label className="mb-1 block text-xs text-muted">
      Trim
      <select
        aria-label={`Trim for ${c.v.year} ${c.v.make} ${c.v.model}`}
        value={c.trim}
        onChange={(e) => c.setTrim(e.target.value)}
        className="mt-0.5 block w-full max-w-[14rem] rounded-md border border-line-strong bg-soft px-2 py-1 text-sm text-fg"
      >
        {trims.map((t) => (
          <option key={t.name} value={t.name}>
            {t.name} · {money(t.msrp)}
          </option>
        ))}
      </select>
    </label>
  );
}

function PriceStatus({ c }: { c: Col }) {
  const { v, inputs } = c;
  if ("price" in c.overrides) return <span className="mt-1 block text-xs text-muted">Your price</span>;
  if (inputs.condition === "used") {
    return (
      <span className="mt-1 block text-xs text-muted">
        Estimated used price
        <InfoTip>
          Original MSRP {money(v.msrp)} × {pct(retention(inputs.ageAtStart, inputs.retentionYear1, inputs.retentionYearly), 0)} value kept after about{" "}
          {inputs.ageAtStart.toFixed(1)} years. Real used prices depend on kilometres, condition and options.
        </InfoTip>
      </span>
    );
  }
  if (v.msrpStatus === "official") {
    const t = currentTrim(v.trims, c.trim);
    return (
      <span className="mt-1 block text-xs text-accent">
        ✓ Official MSRP
        <InfoTip>
          {v.year} {v.make} {v.family} {t?.name}: {money(v.msrp)} before freight, fees and GST, from {v.msrpSource}, checked {v.msrpChecked}.
          {t?.starting && " This is the starting price of the trim; cab, box, engine and option choices can add to it."}
          {t?.required && ` In Alberta the carmaker also adds a required ${t.required.name} (${money(t.required.amount)}). Add it to the price if your quote includes it.`}{" "}
          {v.msrpSourceUrl && (
            <a className="break-all text-accent underline" href={v.msrpSourceUrl} target="_blank" rel="noreferrer">
              {v.msrpSourceUrl}
            </a>
          )}
        </InfoTip>
      </span>
    );
  }
  return v.msrpStatus === "verified" ? (
    <span className="mt-1 block text-xs text-accent">
      ✓ Verified MSRP
      <InfoTip>
        Published base price for this model year: {v.msrpSource}, checked {v.msrpChecked}.{" "}
        {v.msrpSourceUrl && (
          <a className="break-all text-accent underline" href={v.msrpSourceUrl} target="_blank" rel="noreferrer">
            {v.msrpSourceUrl}
          </a>
        )}
      </InfoTip>
    </span>
  ) : (
    <span className="mt-1 block text-xs text-muted">
      Estimated MSRP
      <InfoTip>
        How we estimated it: {v.msrpBasis}.{v.msrpSource ? ` Base price from ${v.msrpSource} (${v.msrpChecked}).` : ""} See “How we calculate” for the
        rules. Change it if you have a quote.
      </InfoTip>
    </span>
  );
}

function EnergyRating({ c, shared, units }: { c: Col; shared: SharedInputs; units: Units }) {
  const v = c.v;
  const w = shared.winterMonths;
  if (v.fuelType === "ev") {
    return <span>{electricUse(blended(v.cityKwh ?? 0, v.hwyKwh ?? 0, shared.cityShare, w, shared.winterPenaltyEv), units)}</span>;
  }
  const penalty = v.fuelType === "hybrid" || v.fuelType === "phev" ? shared.winterPenaltyHybrid : shared.winterPenaltyGas;
  const gas = fuelUse(blended(v.cityL ?? 0, v.hwyL ?? 0, shared.cityShare, w, penalty), units);
  if (v.fuelType === "phev") {
    return (
      <span>
        {electricUse(blended(v.cityKwh ?? 0, v.hwyKwh ?? 0, shared.cityShare, w, shared.winterPenaltyEv), units)} on battery
        <span className="block">{gas} on gas</span>
        <span className="block text-xs text-muted">Electric range {units === "km" ? `${v.electricRangeKm} km` : `${Math.round((v.electricRangeKm ?? 0) / KM_PER_MI)} mi`}</span>
      </span>
    );
  }
  return (
    <span>
      {gas}
      <span className="block text-xs text-muted">{v.fuelGrade === "premium" ? "Premium fuel" : v.fuelGrade === "diesel" ? "Diesel" : "Regular fuel"}</span>
    </span>
  );
}
