"use client";
// A short questionnaire in plain words. Each answer fills an existing input ("Your driving"); every question can be skipped.
import { useEffect, useRef, useState } from "react";
import type { SharedInputs } from "@/lib/calc";
import { BUDGETS, CHARGING, DISTANCE, REGIONS, TRAFFIC, type SharedPatch } from "@/lib/questionnaire";
import type { Answers } from "@/lib/state";

type Step = "distance" | "traffic" | "years" | "region" | "charging" | "budget";

export function Questionnaire({
  open,
  onClose,
  shared,
  changed,
  region,
  budget,
  askCharging,
  apply,
}: {
  open: boolean;
  onClose: () => void;
  shared: SharedInputs;
  changed: Partial<SharedInputs>;
  region?: string;
  budget?: number | null;
  askCharging: boolean; // only when an electric or plug-in car is in the comparison
  apply: (patch: SharedPatch, answers?: Answers) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const steps: Step[] = askCharging ? ["distance", "traffic", "years", "region", "charging", "budget"] : ["distance", "traffic", "years", "region", "budget"];
  const [i, setI] = useState(0);
  const [yearly, setYearly] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setI(0);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const step = steps[Math.min(i, steps.length - 1)];
  const next = () => (i + 1 >= steps.length ? onClose() : setI(i + 1));
  const choose = (patch: SharedPatch, answers?: Answers) => {
    apply(patch, answers);
    next();
  };
  const picked = (k: keyof SharedInputs) => k in changed;

  const Option = ({ label, hint, selected, onClick }: { label: string; hint?: string; selected: boolean; onClick: () => void }) => (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`group w-full rounded-sm border px-5 py-4 text-left backdrop-blur-md transition duration-300 hover:border-fg ${selected ? "border-accent bg-accent-soft" : "border-line-strong bg-white"}`}
    >
      <span className="title block text-base sm:text-lg">{label}</span>
      {hint && <span className="mt-0.5 block text-sm text-muted">{hint}</span>}
    </button>
  );

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="q-title"
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-white p-0 text-fg backdrop:bg-white"
    >
      {open && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-y-0 left-0 hidden w-[42%] lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/video/film-1.jpg" alt="" className="h-full w-full object-cover" />
        </div>
      )}
      <div className="relative mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center px-5 py-10 sm:px-8 lg:ml-[calc(42%+4rem)] lg:mr-16">
        <div className="flex items-center justify-between gap-4">
          <p className="label whitespace-nowrap text-accent">
            Question {Math.min(i, steps.length - 1) + 1} of {steps.length}
          </p>
          <button type="button" onClick={onClose} className="label text-muted underline decoration-accent/60 underline-offset-4 hover:text-fg">
            Skip, use averages
          </button>
        </div>
        <div className="mt-4 flex gap-1.5" aria-hidden>
          {steps.map((s, k) => (
            <span key={s} className={`h-px flex-1 transition-colors duration-500 ${k <= i ? "bg-accent" : "bg-line-strong"}`} />
          ))}
        </div>

        {step === "distance" && (
          <>
            <h2 id="q-title" className="title mt-10 text-3xl sm:text-4xl">How far do you drive on a typical day?</h2>
            <div className="mt-8 grid gap-2.5">
              {DISTANCE.map((o) => (
                <Option
                  key={o.id}
                  label={o.label}
                  hint={o.hint}
                  selected={picked("kmPerDay") && shared.kmMode === "daily" && shared.kmPerDay === o.km}
                  onClick={() => choose({ kmMode: "daily", kmPerDay: o.km })}
                />
              ))}
            </div>
            <form
              className="mt-4 flex flex-wrap items-end gap-2 text-sm"
              onSubmit={(e) => {
                e.preventDefault();
                const n = Number(yearly.replace(/[,\s]/g, ""));
                if (Number.isFinite(n) && n > 0) choose({ kmMode: "yearly", kmPerYear: Math.min(n, 200000) });
              }}
            >
              <label className="flex-1">
                <span className="block text-muted">Or, if you know it: kilometres per year</span>
                <input
                  inputMode="numeric"
                  value={yearly}
                  onChange={(e) => setYearly(e.target.value)}
                  placeholder="e.g. 18,000"
                  className="mt-1 w-full rounded-sm border border-line-strong bg-white px-3 py-2.5"
                />
              </label>
              <button type="submit" className="btn-line label px-5 py-3 text-fg">
                Use this
              </button>
            </form>
          </>
        )}

        {step === "traffic" && (
          <>
            <h2 id="q-title" className="title mt-10 text-3xl sm:text-4xl">When do you usually drive?</h2>
            <p className="prose-serif mt-3 italic text-muted">Stop-and-go traffic uses more gas. Hybrids and electric cars lose much less.</p>
            <div className="mt-8 grid gap-2.5">
              {TRAFFIC.map((o) => (
                <Option key={o.id} label={o.label} hint={o.hint} selected={picked("cityShare") && shared.cityShare === o.cityShare} onClick={() => choose({ cityShare: o.cityShare })} />
              ))}
            </div>
          </>
        )}

        {step === "years" && (
          <>
            <h2 id="q-title" className="title mt-10 text-3xl sm:text-4xl">How many years will you keep the car?</h2>
            <div className="mt-8 grid grid-cols-4 gap-2.5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((y) => (
                <button
                  key={y}
                  type="button"
                  aria-pressed={picked("years") && shared.years === y}
                  onClick={() => choose({ years: y })}
                  className={`rounded-sm border px-2 py-4 text-center font-label text-3xl font-light transition hover:border-fg ${picked("years") && shared.years === y ? "border-accent bg-accent-soft" : "border-line-strong bg-white"}`}
                >
                  {y}
                  <span className="label mt-1 block text-[0.6rem] text-muted">{y === 5 ? "typical" : y === 1 ? "year" : "years"}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === "region" && (
          <>
            <h2 id="q-title" className="title mt-10 text-3xl sm:text-4xl">Where in Alberta do you live?</h2>
            <p className="prose-serif mt-3 italic text-muted">Longer winters mean more fuel and less electric range.</p>
            <div className="mt-8 grid gap-2.5">
              {REGIONS.map((o) => (
                <Option key={o.id} label={o.label} hint={`${o.hint} · about ${o.winterMonths} winter months`} selected={region === o.id} onClick={() => choose({ winterMonths: o.winterMonths }, { region: o.id })} />
              ))}
            </div>
          </>
        )}

        {step === "charging" && (
          <>
            <h2 id="q-title" className="title mt-10 text-3xl sm:text-4xl">Can you charge at home?</h2>
            <p className="prose-serif mt-3 italic text-muted">Home electricity costs much less than public fast charging.</p>
            <div className="mt-8 grid gap-2.5">
              {CHARGING.map((o) => (
                <Option
                  key={o.id}
                  label={o.label}
                  hint={o.hint}
                  selected={picked("homeCharging") && shared.homeCharging === o.homeCharging && (!o.homeCharging || shared.homeChargeShare === o.homeChargeShare)}
                  onClick={() => choose(o.homeCharging ? { homeCharging: true, homeChargeShare: o.homeChargeShare } : { homeCharging: false })}
                />
              ))}
            </div>
          </>
        )}

        {step === "budget" && (
          <>
            <p className="label mt-10 text-muted">Optional</p>
            <h2 id="q-title" className="title mt-3 text-3xl sm:text-4xl">What&rsquo;s the most you&rsquo;d pay for the car?</h2>
            <p className="prose-serif mt-3 italic text-muted">This doesn&rsquo;t change any cost. It only narrows the list when you add a vehicle.</p>
            <div className="mt-8 grid gap-2.5">
              {BUDGETS.map((o) => (
                <Option key={o.id} label={o.label} selected={budget !== undefined && budget === o.max} onClick={() => choose({}, { budget: o.max })} />
              ))}
            </div>
          </>
        )}

        <div className="mt-10 flex items-center justify-between text-sm">
          <button type="button" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} className="btn-line label px-6 py-3 disabled:opacity-30">
            Back
          </button>
          <button type="button" onClick={next} className="btn-gold label px-7 py-3.5">
            {i + 1 >= steps.length ? "Done" : "Keep this, next"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
