"use client";
// A short questionnaire in plain words. Each answer fills an existing input ("Your driving"); every question can be skipped.
import { useEffect, useRef, useState } from "react";
import type { SharedInputs } from "@/lib/calc";
import { BUDGETS, CHARGING, DAYS, DISTANCE, REGIONS, TRAFFIC, type SharedPatch } from "@/lib/questionnaire";
import type { Answers } from "@/lib/state";
import { distance } from "@/lib/format";
import { KM_PER_MI, useUnits } from "@/lib/units";

// The distance choices in miles, for people who switched the site to miles (same choices, rounded)
const DISTANCE_MI: Record<string, string> = { u20: "Under 12 miles", "20-50": "12 to 30 miles", "50-100": "30 to 60 miles", o100: "Over 60 miles" };

type Step = "distance" | "days" | "traffic" | "years" | "region" | "charging" | "budget";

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
  const { units } = useUnits();
  const mi = units !== "km";
  // "How many days a week" is skipped when the person gave their yearly distance, which already includes it
  const steps: Step[] = (["distance", "days", "traffic", "years", "region", "charging", "budget"] as Step[]).filter(
    (s) => (s !== "charging" || askCharging) && (s !== "days" || shared.kmMode === "daily"),
  );
  const [i, setI] = useState(0);
  const [yearly, setYearly] = useState("");
  const [yearlyError, setYearlyError] = useState("");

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
  // Is the question on screen already answered (from an earlier visit)? Then the button keeps that answer.
  const answered: Record<Step, boolean> = {
    distance: picked("kmPerDay") || picked("kmPerYear"),
    days: picked("daysPerWeek"),
    traffic: picked("cityShare"),
    years: picked("years"),
    region: region !== undefined,
    charging: picked("homeCharging"),
    budget: budget !== undefined,
  };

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
            Skip all, use typical answers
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
                  label={mi ? DISTANCE_MI[o.id] : o.label}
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
                const typed = yearly.replace(/[,\s]|km$|mi$|miles$/gi, "");
                const n = Number(typed) * (mi ? KM_PER_MI : 1); // kept in km inside the site
                const example = mi ? "11000" : "18000";
                const unit = mi ? "miles" : "km";
                // Say what is wrong instead of ignoring it or quietly changing the number
                if (!typed) return setYearlyError(`Type your ${mi ? "miles" : "kilometres"} per year, like ${example}, or pick an answer above.`);
                if (!Number.isFinite(n) || !/^\d+(\.\d+)?$/.test(typed)) return setYearlyError(`We couldn't read "${yearly.slice(0, 20)}". Type a number, like ${example}.`);
                if (n < 500) return setYearlyError(`That is too low. The lowest we can use is ${mi ? "300" : "500"} ${unit} a year.`);
                if (n > 200000) return setYearlyError(`That is too high. The highest we can use is ${mi ? "124,000" : "200,000"} ${unit} a year.`);
                setYearlyError("");
                choose({ kmMode: "yearly", kmPerYear: n });
              }}
            >
              <label className="flex-1">
                <span className="block text-muted">Or, if you know it: {mi ? "miles" : "kilometres"} per year</span>
                <input
                  inputMode="numeric"
                  value={yearly}
                  onChange={(e) => {
                    setYearly(e.target.value);
                    setYearlyError("");
                  }}
                  aria-invalid={!!yearlyError}
                  aria-describedby="yearly-error"
                  placeholder={mi ? "e.g. 11,000" : "e.g. 18,000"}
                  className="mt-1 w-full rounded-sm border border-line-strong bg-white px-3 py-2.5"
                />
              </label>
              <button type="submit" className="btn-line label px-5 py-3 text-fg">
                Use this
              </button>
              <p id="yearly-error" role="alert" className="w-full text-sm font-medium text-warn">
                {yearlyError}
              </p>
            </form>
          </>
        )}

        {step === "days" && (
          <>
            <h2 id="q-title" className="title mt-10 text-3xl sm:text-4xl">How many days a week do you drive?</h2>
            <p className="prose-serif mt-3 italic text-muted">
              At {distance(shared.kmPerDay, units)} a day, 5 days a week is about {distance(Math.round(shared.kmPerDay) * 5 * 52, units)} a year.
            </p>
            <div className="mt-8 grid gap-2.5">
              {DAYS.map((o) => (
                <Option key={o.id} label={o.label} hint={o.hint} selected={picked("daysPerWeek") && shared.daysPerWeek === o.days} onClick={() => choose({ daysPerWeek: o.days })} />
              ))}
            </div>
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
            <div className="mt-8 grid grid-cols-3 gap-2.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 10].map((y) => (
                <button
                  key={y}
                  type="button"
                  aria-pressed={picked("years") && shared.years === y}
                  onClick={() => choose({ years: y })}
                  className={`rounded-sm border px-2 py-4 text-center font-label text-3xl font-light transition hover:border-fg ${picked("years") && shared.years === y ? "border-accent bg-accent-soft" : "border-line-strong bg-white"}`}
                >
                  {y}
                  <span className="label mt-1 block text-[0.6rem] text-muted">{y === 5 ? "typical" : y === 1 ? "year" : y === 10 ? "or more" : "years"}</span>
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
            {i + 1 >= steps.length ? "See my costs" : answered[step] ? "Keep my answer" : "Skip this question"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
