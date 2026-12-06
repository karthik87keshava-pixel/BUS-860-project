"use client";
import Link from "next/link";
import { Emblem } from "@/components/lux/Emblem";
import { DATA_DATES } from "@/lib/site";
import { useUnits } from "@/lib/units";

export function SiteFooter() {
  const { units, setUnits } = useUnits();
  return (
    <footer className="relative mt-24 border-t border-line bg-[linear-gradient(180deg,#0b0b0e,#050507)] text-sm text-muted print:mt-6 print:bg-none">
      <div className="mx-auto max-w-[1600px] px-5 sm:px-10">
        <div className="no-print flex flex-col items-center gap-4 border-b border-line py-16 text-center">
          <Emblem className="h-10 w-10 text-accent" />
          <p className="font-label text-lg font-light tracking-[0.5em] text-fg">FAIRDRIVE</p>
          <p className="font-display text-xl italic text-muted">The fair cost of every kilometre.</p>
        </div>

        <div className="grid gap-10 py-14 md:grid-cols-[2fr_1fr_1fr]">
          <div className="space-y-3 leading-relaxed">
            <p className="label text-accent">Estimates only — not financial advice</p>
            <p>
              Costs are estimates based on public data and the assumptions on the{" "}
              <Link className="text-fg underline decoration-accent/60 underline-offset-4 hover:text-accent" href="/how-we-calculate">
                How we calculate
              </Link>{" "}
              page. Prices, rates, insurance and rebates change; get real quotes before you decide.
            </p>
            <p>
              Vehicle data: Natural Resources Canada Fuel Consumption Ratings, downloaded {DATA_DATES.vehicles}. Prices and Alberta
              defaults checked {DATA_DATES.defaults}. Car photos: Wikimedia Commons (credits under each photo).
            </p>
          </div>

          <nav aria-label="Footer" className="no-print">
            <p className="label mb-4 text-fg">Explore</p>
            <ul className="space-y-2.5">
              {[
                ["/compare", "Compare cars"],
                ["/how-we-calculate", "How we calculate"],
                ["/my-comparisons", "My comparisons"],
                ["/sign-in", "Sign in"],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="hover:text-accent">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="no-print">
            <fieldset>
              <legend className="label mb-4 text-fg">Distance units</legend>
              <div className="inline-flex rounded-full border border-line-strong p-1">
                {(["km", "mi"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={units === u}
                    onClick={() => setUnits(u)}
                    className={`rounded-full px-4 py-1.5 transition ${units === u ? "bg-accent text-on-accent" : "text-muted hover:text-fg"}`}
                  >
                    {u === "km" ? "Kilometres" : "Miles"}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        <div className="no-print flex flex-col gap-2 border-t border-line py-6 text-xs sm:flex-row sm:justify-between">
          <p>A UAlberta EMBA class project (BUS 860). Not affiliated with any car maker or dealer.</p>
          <p className="label text-[0.65rem]">Made in Alberta</p>
        </div>
      </div>
    </footer>
  );
}
