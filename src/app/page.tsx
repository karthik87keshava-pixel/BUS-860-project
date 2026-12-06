import Link from "next/link";
import { BodyOutline } from "@/components/compare/BodyOutline";
import { HomeSearch } from "@/components/HomeSearch";
import { CostIcon } from "@/components/lux/CostIcon";
import { CountUp } from "@/components/lux/CountUp";
import { Dial } from "@/components/lux/Dial";
import { NightDrive } from "@/components/lux/NightDrive";
import { Reveal } from "@/components/lux/Reveal";
import { Snow } from "@/components/lux/Snow";
import { SOURCES } from "@/lib/calc";
import { dialMax } from "@/lib/lux/dial";
import { exampleCards, exampleHref } from "@/lib/example";
import { money } from "@/lib/format";
import { DATA_DATES } from "@/lib/site";
import { DATA_INFO } from "@/lib/vehicles-server";

// The example uses live photos; refresh the page once a day
export const revalidate = 86400;

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

const COSTS = [
  { icon: "price", title: "Price and payments", text: "The price with 5% GST, plus loan interest or lease payments, for the years you keep the car." },
  { icon: "fuel", title: "Fuel and electricity", text: "Alberta pump and power prices, with more use in winter and in stop-and-go city traffic." },
  { icon: "insurance", title: "Insurance", text: "The Alberta average premium, adjusted for the type of vehicle and rising a little each year. Your own quote can replace it." },
  { icon: "maintenance", title: "Maintenance and repairs", text: "Typical upkeep per kilometre for the fuel type and size of car. Electric cars need the least." },
  { icon: "tires", title: "Tires and registration", text: "A set of winter tires, new tires as they wear out, Alberta registration, and the yearly EV tax for electric cars." },
  { icon: "resale", title: "Resale", text: "What the car is likely worth when you sell it. We take that off, so you see what owning it really cost." },
] as const;

const STATEMENT = "Every car has two prices: the one on the sticker, and the one you pay.";

export default async function Home() {
  const example = await exampleCards();
  const href = exampleHref();
  const [a, b] = example.cards;
  const gap = a && b ? Math.abs(a.netCost - b.netCost) : 0;
  const cheaper = a && b ? (a.netCost <= b.netCost ? a : b) : null;
  const max = dialMax(example.cards.map((c) => c.perKm));
  const ledger = [
    { what: "Vehicle ratings", value: `${DATA_INFO.count.toLocaleString("en-CA")} versions`, from: `Natural Resources Canada Fuel Consumption Ratings, ${DATA_INFO.firstYear}–${DATA_INFO.lastYear}` },
    { what: "Regular gas", value: `$${SOURCES.gasRegular.value.toFixed(2)}/L`, from: SOURCES.gasRegular.source },
    { what: "Home electricity", value: `$${SOURCES.electricityHome.value.toFixed(3)}/kWh`, from: SOURCES.electricityHome.source },
    { what: "Registration", value: `${money(SOURCES.registrationPerYear.value)} a year`, from: SOURCES.registrationPerYear.source },
    { what: "Alberta EV tax", value: `${money(SOURCES.evAnnualTax.value)} a year`, from: SOURCES.evAnnualTax.source },
  ];

  return (
    <div className="-mb-24">
      {/* I. Opening scene */}
      <section className="grain relative isolate flex min-h-[640px] items-end overflow-hidden" style={{ height: "100svh" }}>
        <NightDrive className="-z-10" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(7,7,10,0.55)_0%,rgba(7,7,10,0)_30%,rgba(7,7,10,0.2)_55%,rgba(7,7,10,0.92)_100%)]" />
        <div className="mx-auto w-full max-w-[1600px] px-5 pb-20 sm:px-10 sm:pb-24 lg:px-20">
          <p className="label rise text-accent">The Alberta car cost calculator</p>
          <h1 className="rise mt-6 max-w-5xl font-display text-[3.25rem] font-light leading-[0.95] tracking-[-0.01em] sm:text-7xl lg:text-[7.5rem]" style={{ animationDelay: "150ms" }}>
            The fair cost of <span className="gold-text italic">every</span> kilometre.
          </h1>
          <p className="rise mt-6 max-w-xl font-display text-xl italic leading-snug text-[#ddd7cc] sm:text-2xl" style={{ animationDelay: "300ms" }}>
            Price, payments, fuel, insurance, upkeep and resale, added up honestly for the years you&rsquo;ll own it.
          </p>
          <div className="rise" style={{ animationDelay: "450ms" }}>
            <HomeSearch />
            <p className="mt-5 text-sm text-muted">
              Or{" "}
              <Link href={href} className="text-fg underline decoration-accent underline-offset-4 hover:text-accent">
                see an example
              </Link>
              . No account needed.{" "}
              <Link href="/sign-in?next=/my-comparisons" className="text-fg underline decoration-accent/60 underline-offset-4 hover:text-accent">
                Sign in
              </Link>{" "}
              only to save comparisons.
            </p>
          </div>
        </div>
        <div aria-hidden="true" className="absolute bottom-8 right-6 hidden flex-col items-center gap-3 sm:flex lg:right-12">
          <span className="label text-[0.6rem] text-muted [writing-mode:vertical-rl]">Scroll</span>
          <span className="scroll-cue relative block h-16 w-px overflow-hidden bg-line" />
        </div>
      </section>

      {/* II. Statement */}
      <section className="relative px-5 py-32 sm:px-10 sm:py-44">
        <div className="mx-auto max-w-5xl text-center">
          <Reveal>
            <hr className="gold-rule mx-auto w-40" />
          </Reveal>
          <p className="mt-14 font-display text-4xl font-light leading-[1.15] sm:text-6xl lg:text-7xl">
            {STATEMENT.split(" ").map((word, i) => (
              <Reveal as="span" key={i} delay={i * 70} className="inline-block">
                {word}&nbsp;
              </Reveal>
            ))}
          </p>
          <Reveal delay={600}>
            <p className="mx-auto mt-12 max-w-xl text-lg leading-relaxed text-muted">
              Fairdrive finds the second price. Compare up to four cars, on a loan, a lease or cash, and see what each one really costs you in Alberta.
            </p>
            <hr className="gold-rule mx-auto mt-14 w-40" />
          </Reveal>
        </div>
      </section>

      {/* III. Six costs */}
      <section className="border-t border-line bg-[linear-gradient(180deg,#0b0b0e,#07070a)] px-5 py-28 sm:px-10">
        <div className="mx-auto max-w-[1400px]">
          <Reveal className="max-w-3xl">
            <p className="label text-accent">What we add up</p>
            <h2 className="mt-5 font-display text-5xl font-light leading-tight sm:text-6xl">Six costs, one honest number.</h2>
          </Reveal>
          <ol className="mt-16 grid border-l border-t border-line sm:grid-cols-2 lg:grid-cols-3">
            {COSTS.map((c, i) => (
              <Reveal as="li" key={c.title} delay={(i % 3) * 120} className="group relative border-b border-r border-line p-8 transition-colors duration-700 hover:bg-[rgba(201,169,110,0.04)] sm:p-10">
                <div className="flex items-start justify-between">
                  <CostIcon name={c.icon} />
                  <span className="label text-muted">{ROMAN[i]}</span>
                </div>
                <h3 className="mt-10 font-display text-3xl font-normal">{c.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{c.text}</p>
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-accent transition-transform duration-700 group-hover:scale-x-100" />
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* IV. The example */}
      {a && b && (
        <section className="relative overflow-hidden border-t border-line px-5 py-28 sm:px-10">
          <div aria-hidden="true" className="absolute left-1/2 top-0 -z-10 h-[600px] w-[1200px] -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,rgba(201,169,110,0.10),transparent_65%)]" />
          <div className="mx-auto max-w-[1400px]">
            <Reveal className="text-center">
              <p className="label text-accent">An example · both new, on a loan · {example.years} years</p>
              {cheaper && gap >= 1 && (
                <h2 className="mx-auto mt-6 max-w-4xl font-display text-4xl font-light leading-tight sm:text-6xl">
                  The {cheaper.short} saves you <CountUp value={gap} className="gold-text" /> over {example.years} years.
                </h2>
              )}
            </Reveal>
            <div className="mt-16 grid gap-6 md:grid-cols-2">
              {[a, b].map((c, i) => (
                <Reveal key={c.name} delay={i * 150} className={`relative overflow-hidden rounded-sm border bg-panel ${c.isLowest ? "border-accent/60 shadow-[0_0_80px_rgba(201,169,110,0.12)]" : "border-line"}`}>
                  <div className="relative aspect-[16/9] overflow-hidden bg-soft">
                    {c.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.photo.url} alt={c.name} className="h-full w-full object-cover transition-transform duration-[2s] hover:scale-105" />
                    ) : (
                      <BodyOutline body={c.body} className="h-full w-full p-8" />
                    )}
                    <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgba(17,17,20,0.95))]" />
                    {c.isLowest && <span className="label absolute left-5 top-5 rounded-full border border-accent bg-black/60 px-3 py-1.5 text-accent backdrop-blur">Lowest cost</span>}
                  </div>
                  <div className="grid items-center gap-6 p-6 sm:grid-cols-[1fr_200px] sm:p-8">
                    <div>
                      <h3 className="font-label text-sm font-normal uppercase tracking-[0.18em]">{c.name}</h3>
                      <p className="label mt-6 text-muted">Real cost over {example.years} years</p>
                      <p className="mt-2 font-sans text-5xl font-extralight tracking-tight">
                        <CountUp value={c.netCost} />
                      </p>
                      <p className="mt-2 font-display text-lg italic text-muted">{money(c.perMonth)} a month, after selling the car at the end</p>
                    </div>
                    <Dial value={c.perKm} max={max} label="Cost per km" valueText={`$${c.perKm.toFixed(2)}`} highlight={c.isLowest} className="mx-auto w-44 sm:w-full" />
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal className="mt-12 text-center">
              <Link href={href} className="btn-line label inline-block px-8 py-4 text-fg">
                Open this comparison
              </Link>
              {a.photo && b.photo && (
                <p className="mt-6 text-[11px] text-muted">
                  Photos: Wikimedia Commons ({a.photo.author}, {a.photo.license}; {b.photo.author}, {b.photo.license})
                </p>
              )}
            </Reveal>
          </div>
        </section>
      )}

      {/* V. Made for Alberta */}
      <section className="grain relative isolate overflow-hidden border-t border-line bg-[linear-gradient(180deg,#0a0c10,#07070a)] px-5 py-28 sm:px-10">
        <Snow className="-z-10" />
        <div className="mx-auto max-w-[1400px]">
          <Reveal className="max-w-3xl">
            <p className="label text-accent">Made for Alberta</p>
            <h2 className="mt-5 font-display text-5xl font-light leading-tight sm:text-6xl">Long winters. Rush hour on the Henday. No PST.</h2>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">A car costs something different here. Fairdrive starts with Alberta numbers, and four quick questions make them yours.</p>
          </Reveal>
          <dl className="mt-16 grid gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["5%", "GST, and no PST", "Alberta is the only province with no sales tax on top of GST."],
              [`${SOURCES.winterMonths.value} months`, "of winter, by default", "Cold weather raises fuel and electricity use. Northern Albertans can set more."],
              [money(SOURCES.evAnnualTax.value), "Alberta EV tax a year", "Battery-electric cars pay it every year. Hybrids and plug-in hybrids don't."],
              ["5 pm", "on the Henday", "Stop-and-go traffic changes fuel use. Tell us when you drive."],
            ].map(([big, label, text], i) => (
              <Reveal key={label} delay={i * 120} className="bg-[rgba(10,10,13,0.85)] p-8">
                <dt className="font-display text-5xl font-light text-fg">{big}</dt>
                <dd>
                  <p className="label mt-4 text-accent">{label}</p>
                  <p className="mt-3 leading-relaxed text-muted">{text}</p>
                </dd>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      {/* VI. Every number has a source */}
      <section className="border-t border-line px-5 py-28 sm:px-10">
        <div className="mx-auto grid max-w-[1400px] gap-14 lg:grid-cols-[1fr_1.4fr]">
          <Reveal>
            <p className="label text-accent">Our method</p>
            <h2 className="mt-5 font-display text-5xl font-light leading-tight sm:text-6xl">Every number has a source.</h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
              Each default shows where it came from and when we checked it. Change any figure, reset it with one click, and share the result with a link.
            </p>
            <Link href="/how-we-calculate" className="btn-line label mt-10 inline-block px-8 py-4 text-fg">
              How we calculate
            </Link>
          </Reveal>
          <Reveal delay={150}>
            <dl className="border-t border-line">
              {ledger.map((row) => (
                <div key={row.what} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[180px_1fr_auto] sm:items-baseline sm:gap-6">
                  <dt className="label text-muted">{row.what}</dt>
                  <dd className="font-display text-lg italic text-muted sm:order-none">{row.from}</dd>
                  <dd className="font-sans text-xl font-light text-fg sm:text-right">{row.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted">Prices and Alberta defaults checked {DATA_DATES.defaults}.</p>
          </Reveal>
        </div>
      </section>

      {/* VII. Closing */}
      <section className="grain relative isolate flex min-h-[80svh] items-center overflow-hidden border-t border-line">
        <NightDrive className="-z-10 opacity-70" still />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(7,7,10,0.55),rgba(7,7,10,0.95)_75%)]" />
        <div className="mx-auto w-full max-w-[1400px] px-5 py-28 text-center sm:px-10">
          <Reveal>
            <p className="label text-accent">Three steps</p>
            <h2 className="mx-auto mt-6 max-w-4xl font-display text-5xl font-light leading-tight sm:text-7xl">Find the real price of your next car.</h2>
          </Reveal>
          <ol className="mx-auto mt-16 grid max-w-5xl gap-10 text-left md:grid-cols-3">
            {[
              ["Pick up to four cars", "Search, or choose year, make, model and version. Then pick loan, lease or cash."],
              ["Answer four quick questions", "How far you drive, when you drive, how long you'll keep the car and where you live."],
              ["Compare like for like", "One clear answer, the real cost after resale, per month and per km, and a year-by-year chart."],
            ].map(([title, text], i) => (
              <Reveal as="li" key={title} delay={i * 140} className="border-t border-accent/60 pt-6">
                <span className="label text-accent">{ROMAN[i]}</span>
                <h3 className="mt-3 font-display text-2xl">{title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{text}</p>
              </Reveal>
            ))}
          </ol>
          <Reveal className="mt-16">
            <Link href="/compare" className="btn-gold label inline-block px-10 py-5">
              Start a comparison
            </Link>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
