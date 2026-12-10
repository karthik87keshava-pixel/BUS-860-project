"use client";
// Small form controls used across the compare page.
import { useEffect, useId, useRef, useState } from "react";
import { readTyped } from "@/lib/typed";

/** A number the user can edit, shown pre-filled, with a "reset" link once changed. */
export function NumberField({
  value,
  onChange,
  onReset,
  changed,
  prefix,
  suffix,
  step = 1,
  min,
  max,
  label,
  percent = false,
  decimals = 0,
  className = "",
}: {
  value: number;
  onChange: (v: number) => void;
  onReset?: () => void;
  changed?: boolean;
  prefix?: string;
  suffix?: string;
  step?: number;
  min?: number;
  max?: number;
  label: string; // for screen readers
  percent?: boolean; // value is a fraction; shown ×100
  decimals?: number;
  className?: string;
}) {
  const shownNum = percent ? round(value * 100, decimals) : round(value, decimals);
  // Money with cents shows two decimals ("1.80"), other numbers as short as possible
  const shown = decimals >= 2 && !percent && Number.isInteger(round(shownNum * 100, 6)) ? shownNum.toFixed(2) : String(shownNum);
  const [text, setText] = useState(shown);
  const [problem, setProblem] = useState(""); // said out loud when a typed value can't be used, instead of silently dropping it
  const focused = useRef(false);
  const limitText = (n: number) => `${prefix ?? ""}${(percent ? round(n * 100, decimals) : n).toLocaleString("en-CA")}${suffix ? (suffix === "%" ? "%" : ` ${suffix}`) : ""}`;
  useEffect(() => {
    if (!focused.current) setText(shown);
  }, [shown]);
  // After leaving the box, show the value as it was used, even when the page reads the typed number differently
  // (18 typed as ¢/kWh shows as 0.18) and so the shown value doesn't change
  const shownNow = useRef(shown);
  shownNow.current = shown;

  // Applied as the user types (once it's a complete number within the limits), and again when they leave the box
  const live = (t: string) => {
    setText(t);
    const v = readTyped(t, { percent, min, max });
    if (v !== null && v !== value) onChange(v);
  };
  const commit = (t: string) => {
    const v = readTyped(t, { percent, min, max, final: true });
    if (v === null) {
      setProblem(t.trim() === "" ? "This box can't be empty, so we kept the number that was there." : `We couldn't read “${t.trim().slice(0, 16)}”. Type a number only. We kept the number that was there.`);
      setText(shown);
      return;
    }
    const typed = readTyped(t, { percent }); // what was typed, before the limits
    if (typed !== null && min !== undefined && typed < min) setProblem(`That is too low, so we used the lowest we can: ${limitText(min)}.`);
    else if (typed !== null && max !== undefined && typed > max) setProblem(`That is too high, so we used the highest we can: ${limitText(max)}.`);
    else setProblem("");
    if (v !== value) {
      onChange(v);
      setTimeout(() => {
        if (!focused.current) setText(shownNow.current);
      }, 0);
    } else setText(shown);
  };

  return (
    <span className={`inline-flex flex-col items-start ${className}`}>
      <span
        className={`inline-flex items-baseline rounded-md border px-2 py-1 focus-within:border-accent print:border-0 print:bg-transparent print:p-0 ${changed ? "border-accent bg-accent-soft" : "border-line-strong bg-soft hover:border-muted"}`}
      >
        {prefix && <span className="mr-0.5 text-muted">{prefix}</span>}
        <input
          aria-label={label}
          inputMode="decimal"
          className="w-full min-w-0 bg-transparent text-right outline-none"
          style={{ width: `${Math.max(3, text.length + 1)}ch` }}
          value={text}
          step={step}
          onFocus={(e) => {
            focused.current = true;
            setProblem("");
            e.target.select(); // typing replaces the old number
          }}
          onChange={(e) => live(e.target.value)}
          onBlur={(e) => {
            focused.current = false;
            commit(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
        {suffix && <span className="ml-0.5 text-muted">{suffix}</span>}
      </span>
      {problem && (
        <span role="alert" className="mt-1 block max-w-[16rem] text-xs font-normal normal-case leading-snug tracking-normal text-warn print:hidden">
          {problem}
        </span>
      )}
      {changed && onReset && (
        <button type="button" onClick={onReset} className="mt-0.5 text-xs text-accent underline print:hidden">
          reset to default
        </button>
      )}
    </span>
  );
}

function round(n: number, d: number) {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}

/** "i" button that shows where a default came from. */
export function InfoTip({ children, label = "Where this number comes from" }: { children: React.ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <span ref={ref} className="relative inline-block align-middle">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="tap-pad relative ml-1 inline-flex h-5 w-5 items-center print:hidden justify-center rounded-full border border-muted text-xs leading-none text-muted hover:border-accent hover:text-accent"
      >
        i
      </button>
      {open && (
        <span
          id={id}
          role="note"
          className="absolute left-0 top-6 z-40 block w-72 rounded-lg border border-line bg-panel p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-fg shadow-lg"
        >
          {children}
        </span>
      )}
    </span>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 rounded-full transition ${checked ? "bg-accent" : "bg-line-strong"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-fg shadow transition ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
      <span>{label}</span>
    </label>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={`h-5 w-5 transition-transform print:hidden ${open ? "rotate-180" : ""}`}>
      <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
