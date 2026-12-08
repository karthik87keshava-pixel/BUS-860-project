import Link from "next/link";
import { BodyOutline } from "@/components/compare/BodyOutline";
import { HomeSearch } from "@/components/HomeSearch";
import { CountUp } from "@/components/lux/CountUp";
import { HeroFilm, type FilmSlide } from "@/components/lux/HeroFilm";
import { Reveal } from "@/components/lux/Reveal";
import { SOURCES } from "@/lib/calc";
import { exampleCards, exampleHref } from "@/lib/example";
import { money } from "@/lib/format";
import { DATA_DATES } from "@/lib/site";
import { DATA_INFO } from "@/lib/vehicles-server";

// The example uses live photos; refresh the page once a day
export const revalidate = 86400;

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

const COSTS = [
  { title: "Price and payments", text: "The price with 5% GST, plus loan interest or lease payments, for the years you keep the car." },
  { title: "Fuel and electricity", text: "Alberta pump and power prices, with more use in winter and in stop-and-go city traffic." },
  { title: "Insurance", text: "The Alberta average premium, adjusted for the type of vehicle and rising a little each year. Your own quote can replace it." },
  { title: "Maintenance and repairs", text: "Typical upkeep per kilometre for the fuel type and size of car. Electric cars need the least." },
  { title: "Tires and registration", text: "A set of winter tires, new tires as they wear out, Alberta registration, and the yearly EV tax for electric cars." },
  { title: "Resale", text: "What the car is likely worth when you sell it. We take that off, so you see what owning it really cost." },
];

// Photos and film: Pexels (free licence, no credit required).
const IMG = {
  lake: "/img/p-2662116.jpg",
  cabin: "/img/p-29293845.jpg",
  charger: "/img/p-34800678.jpg",
  snow: "/img/p-6829926.jpg",
  valley: "/img/p-28663756.jpg",
};

export default async function Home() {
  const example = await exampleCards();
  const href = exampleHref();
  const [a, b] = example.cards;
  const gap = a && b ? Math.abs(a.netCost - b.netCost) : 0;
  const cheaper = a && b ? (a.netCost <= b.netCost ? a : b) : null;

  const slides: FilmSlide[] = [
    {
      video: "/video/film-1.mp4",
      videoSmall: "/video/film-1-sm.mp4",
      videoPortrait: "/video/film-1-portrait.mp4",
      posterPortrait: "/video/film-1-portrait.jpg",
      poster: "/video/film-1.jpg",
      eyebrow: "The Alberta car cost calculator",
      title: "The fair cost of every kilometre",
      text: "Price, payments, fuel, insurance, upkeep and resale, added up honestly for the years you'll own it.",
      cta: { href: "/compare", label: "Start a comparison" },
    },
    {
      video: "/video/film-2.mp4",
      videoSmall: "/video/film-2-sm.mp4",
      videoPortrait: "/video/film-2-portrait.mp4",
      posterPortrait: "/video/film-2-portrait.jpg",
      poster: "/video/film-2.jpg",
      eyebrow: "Made for Alberta",
      title: "Every season, accounted for",
      text: "Winter tires, cold-weather fuel use, no PST and the yearly EV tax. Fairdrive starts with Alberta numbers.",
      cta: { href: "/how-we-calculate", label: "Discover our method" },
    },
    {
      video: "/video/film-3.mp4",
      videoSmall: "/video/film-3-sm.mp4",
      videoPortrait: "/video/film-3-portrait.mp4",
      posterPortrait: "/video/film-3-portrait.jpg",
      poster: "/video/film-3.jpg",
      eyebrow: "Up to four cars, side by side",
      title: "Choose with confidence",
      text: cheaper && gap >= 1 ? `In our example, the ${cheaper.short} saves ${money(gap)} over ${example.years} years.` : "See what each car really costs you, per month and per kilometre.",
      cta: { href, label: "See the example" },
    },
    {
      video: "/video/film-4.mp4",
      videoSmall: "/video/film-4-sm.mp4",
      videoPortrait: "/video/film-4-portrait.mp4",
      posterPortrait: "/video/film-4-portrait.jpg",
      poster: "/video/film-4.jpg",
      eyebrow: "Loan, lease or cash",
      title: "Every way to pay, compared",
      text: "See what each option really costs you per month and per kilometre, once the car is sold at the end.",
      cta: { href: "/compare", label: "Start a comparison" },
    },
  ];

  const ledger = [
    { what: "Vehicle ratings", value: `${DATA_INFO.count.toLocaleString("en-CA")} versions`, from: `Natural Resources Canada Fuel Consumption Ratings, ${DATA_INFO.firstYear}–${DATA_INFO.lastYear}` },
    { what: "Regular gas", value: `$${SOURCES.gasRegular.value.toFixed(2)}/L`, from: SOURCES.gasRegular.source },
    { what: "Home electricity", value: `$${SOURCES.electricityHome.value.toFixed(3)}/kWh`, from: SOURCES.electricityHome.source },
    { what: "Registration", value: `${money(SOURCES.registrationPerYear.value)} a year`, from: SOURCES.registrationPerYear.source },
    { what: "Alberta EV tax", value: `${money(SOURCES.evAnnualTax.value)} a year`, from: SOURCES.evAnnualTax.source },
  ];

  return (
    <div className="-mb-24">
      {/* I. Opening film */}
      <HeroFilm slides={slides} />

      {/* II. Search: the one thing to do */}
      <section className="bg-white px-5 py-24 text-center sm:px-10 sm:py-32">
        <Reveal className="mx-auto max-w-3xl">
          <p className="eyebrow text-muted">Start here</p>
          <h2 className="title mt-4 text-3xl sm:text-4xl">Find the real price of your next car</h2>
          <p className="prose-serif mx-auto mt-6 max-w-xl text-muted">
            Type the car you&rsquo;re thinking about. We&rsquo;ll add up everything it costs to own in Alberta. No account needed.
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted">
            Made by a University of Alberta EMBA class team. We don&rsquo;t sell cars, loans or insurance, and no car maker or dealer pays us.
          </p>
          <div className="flex justify-center">
            <HomeSearch />
          </div>
          <p className="mt-6 text-sm text-muted">
            Or{" "}
            <Link href={href} className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">
              see an example
            </Link>
            .{" "}
            <Link href="/sign-in?next=/my-comparisons" className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">
              Sign in
            </Link>{" "}
            only to save comparisons.
          </p>
        </Reveal>
      </section>

      {/* III. Editorial: two prices */}
      <section className="bg-white px-5 pb-28 sm:px-10 sm:pb-36">
        <div className="mx-auto grid max-w-[1280px] items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-24">
          <Reveal className="order-2 lg:order-1 lg:pl-10">
            <p className="eyebrow text-muted">A long-term view</p>
            <h2 className="title mt-4 text-3xl sm:text-[2.6rem]">Every car has two prices</h2>
            <p className="prose-serif mt-6 max-w-md text-muted">
              The one on the sticker, and the one you pay. Fairdrive finds the second price. Compare up to four cars, on a loan, a lease or cash,
              and see what each one really costs you over the years you keep it.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/how-we-calculate" className="btn-line eyebrow px-6 py-3 text-fg">
                How we calculate
              </Link>
              <Link href="/compare" className="btn-gold eyebrow px-6 py-3">
                Start a comparison
              </Link>
            </div>
          </Reveal>
          <Reveal delay={120} className="order-1 lg:order-2">
            <figure>
              <div className="overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={IMG.cabin} alt="A brown leather car seat with cream stitching, in warm sunlight" className="ken aspect-[4/5] w-full object-cover" loading="lazy" />
              </div>
              <figcaption className="mt-3 text-xs text-muted">Six costs go into every answer, from the price to what the car is worth when you sell it.</figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* IV. Full-bleed photo: Made for Alberta */}
      <section className="relative isolate flex min-h-[86svh] items-end overflow-hidden text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.lake} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" loading="lazy" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0)_35%,rgba(0,0,0,0.6)_100%)]" />
        <div className="mx-auto w-full max-w-[1600px] px-5 pb-16 sm:px-10 sm:pb-20 lg:px-16">
          <Reveal className="max-w-xl">
            <p className="eyebrow text-white/85">Made for Alberta</p>
            <h2 className="title mt-4 text-3xl sm:text-5xl">Long winters. Rush hour on the Henday. No PST.</h2>
            <p className="prose-serif mt-5 text-white/90">
              A car costs something different here. Fairdrive starts with Alberta numbers, and a few quick questions make them yours.
            </p>
            <Link href="/compare" className="btn-ghost eyebrow mt-8 inline-block px-7 py-3.5">
              Make it yours
            </Link>
          </Reveal>
        </div>
      </section>

      {/* V. Alberta facts, on warm off-white */}
      <section className="bg-soft px-5 py-24 sm:px-10">
        <dl className="mx-auto grid max-w-[1280px] gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["5%", "GST, and no PST", "Alberta is the only province with no sales tax on top of GST."],
            [`${SOURCES.winterMonths.value} months`, "of winter, by default", "Cold weather raises fuel and electricity use. Northern Albertans can set more."],
            [money(SOURCES.evAnnualTax.value), "Alberta EV tax a year", "Battery-electric cars pay it every year. Hybrids and plug-in hybrids don't."],
            ["5 pm", "on the Henday", "Stop-and-go traffic changes fuel use. Tell us when you drive."],
          ].map(([big, label, text], i) => (
            <Reveal key={label} delay={i * 100} className="bg-soft p-8 text-center">
              <dt className="font-label text-5xl font-light">{big}</dt>
              <dd>
                <p className="eyebrow mt-4 text-accent">{label}</p>
                <p className="prose-serif mx-auto mt-3 max-w-[16rem] text-sm text-muted">{text}</p>
              </dd>
            </Reveal>
          ))}
        </dl>
      </section>

      {/* VI. The complete cost of ownership */}
      <section className="bg-white px-5 py-28 sm:px-10 sm:py-36">
        <div className="mx-auto max-w-[1280px]">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-muted">What we add up</p>
            <h2 className="title mt-4 text-3xl sm:text-[2.6rem]">The complete cost of ownership</h2>
          </Reveal>
          <ol className="mt-16 grid gap-x-16 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {COSTS.map((c, i) => (
              <Reveal as="li" key={c.title} delay={(i % 3) * 120} className="border-t border-line-strong pt-7">
                <span className="font-display text-3xl italic text-accent">{ROMAN[i]}</span>
                <h3 className="title mt-4 text-lg">{c.title}</h3>
                <p className="prose-serif mt-3 text-muted">{c.text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* VII. The example */}
      {a && b && (
        <section className="bg-soft px-5 py-28 sm:px-10 sm:py-36">
          <div className="mx-auto max-w-[1280px]">
            <Reveal className="mx-auto max-w-3xl text-center">
              <p className="eyebrow text-muted">An example · both new, on a loan · {example.years} years</p>
              {cheaper && gap >= 1 && (
                <h2 className="title mt-4 text-3xl sm:text-[2.6rem]">
                  The {cheaper.short} saves you <CountUp value={gap} className="text-accent" /> over {example.years} years
                </h2>
              )}
            </Reveal>
            <div className="mt-16 grid gap-8 md:grid-cols-2">
              {[a, b].map((c, i) => (
                <Reveal key={c.name} delay={i * 150} className="bg-white">
                  <div className="relative aspect-[16/10] overflow-hidden bg-panel-2">
                    {c.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.photo.url} alt={c.name} className="ken h-full w-full object-cover" />
                    ) : (
                      <BodyOutline body={c.body} className="h-full w-full p-8" />
                    )}
                    {c.isLowest && <span className="eyebrow absolute left-5 top-5 rounded-full bg-white px-4 py-2 text-fg">Lowest cost</span>}
                  </div>
                  <div className="p-7 sm:p-10">
                    <h3 className="title text-lg">{c.name}</h3>
                    <div className="mt-8 grid grid-cols-2 gap-6 border-t border-line pt-6">
                      <div>
                        <p className="eyebrow text-muted">Real cost, {example.years} years</p>
                        <p className="mt-2 font-label text-4xl font-light">
                          <CountUp value={c.netCost} />
                        </p>
                      </div>
                      <div>
                        <p className="eyebrow text-muted">Per kilometre</p>
                        <p className="mt-2 font-label text-4xl font-light">
                          <CountUp value={c.perKm} format="cents" />
                        </p>
                      </div>
                    </div>
                    <p className="prose-serif mt-5 text-sm italic text-muted">{money(c.perMonth)} a month, after selling the car at the end</p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal className="mt-14 text-center">
              <Link href={href} className="btn-gold eyebrow inline-block px-8 py-4">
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

      {/* VIII. Editorial: electric, hybrid or gas */}
      <section className="bg-white px-5 py-28 sm:px-10 sm:py-36">
        <div className="mx-auto grid max-w-[1280px] items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-24">
          <Reveal>
            <div className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={IMG.charger} alt="A white electric car plugged into a home charger in a bright garage" className="ken aspect-[4/3] w-full object-cover" loading="lazy" />
            </div>
          </Reveal>
          <Reveal delay={120} className="lg:pr-10">
            <p className="eyebrow text-muted">Electric, hybrid or gas</p>
            <h2 className="title mt-4 text-3xl sm:text-[2.6rem]">Charge at home, or fill up on the way</h2>
            <p className="prose-serif mt-6 max-w-md text-muted">
              Home electricity at ${SOURCES.electricityHome.value.toFixed(3)} a kWh, regular gas at ${SOURCES.gasRegular.value.toFixed(2)} a litre,
              and the {money(SOURCES.evAnnualTax.value)} Alberta EV tax. We use what each car actually burns, from federal test data, and add more for cold
              weather and city traffic.
            </p>
            <Link href="/compare" className="btn-line eyebrow mt-9 inline-block px-6 py-3 text-fg">
              Compare fuel types
            </Link>
          </Reveal>
        </div>
      </section>

      {/* IX. Framed photo panel: every number has a source */}
      <section className="bg-soft px-5 py-24 sm:px-10 sm:py-32">
        <div className="mx-auto max-w-[1280px]">
          <Reveal className="relative isolate overflow-hidden text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.snow} alt="" className="ken absolute inset-0 -z-10 h-full w-full object-cover" loading="lazy" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(20,18,16,0.78)_0%,rgba(20,18,16,0.35)_60%,rgba(20,18,16,0.1)_100%)]" />
            <div className="max-w-lg px-8 py-20 sm:px-14 sm:py-28">
              <p className="eyebrow text-white/85">Our method</p>
              <h2 className="title mt-4 text-3xl sm:text-4xl">Every number has a source</h2>
              <p className="prose-serif mt-5 text-white/90">
                Each default shows where it came from and when we checked it. Change any figure, reset it with one click, and share the result with a link.
              </p>
              <Link href="/how-we-calculate" className="btn-ghost eyebrow mt-8 inline-block px-7 py-3.5">
                How we calculate
              </Link>
            </div>
          </Reveal>
          <Reveal delay={120} className="mx-auto mt-16 max-w-4xl">
            <dl className="border-t border-line-strong">
              {ledger.map((row) => (
                <div key={row.what} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[170px_1fr_auto] sm:items-baseline sm:gap-6">
                  <dt className="eyebrow text-fg">{row.what}</dt>
                  <dd className="prose-serif text-sm italic text-muted">{row.from}</dd>
                  <dd className="font-label text-xl font-light sm:text-right">{row.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted">Prices and Alberta defaults checked {DATA_DATES.defaults}.</p>
          </Reveal>
        </div>
      </section>

      {/* X. Three steps */}
      <section className="bg-white px-5 py-28 sm:px-10 sm:py-36">
        <div className="mx-auto max-w-[1280px]">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-muted">Three steps</p>
            <h2 className="title mt-4 text-3xl sm:text-[2.6rem]">From sticker price to real price</h2>
          </Reveal>
          <ol className="mt-16 grid gap-12 md:grid-cols-3">
            {[
              ["Pick up to four cars", "Search, or choose year, make, model and version. Then pick loan, lease or cash."],
              ["Answer a few quick questions", "How far you drive, when you drive, how long you'll keep the car and where you live."],
              ["Compare like for like", "One clear answer, the real cost after resale, per month and per km, and a year-by-year chart."],
            ].map(([title, text], i) => (
              <Reveal as="li" key={title} delay={i * 140} className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-line-strong font-display text-2xl italic text-accent">{ROMAN[i]}</span>
                <h3 className="title mt-6 text-lg">{title}</h3>
                <p className="prose-serif mx-auto mt-3 max-w-xs text-muted">{text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* XI. Closing photo band */}
      <section className="relative isolate flex min-h-[70svh] items-center justify-center overflow-hidden text-center text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.valley} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" loading="lazy" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/35" />
        <Reveal className="px-5 py-24">
          <p className="eyebrow text-white/85">Your next car</p>
          <h2 className="title mx-auto mt-4 max-w-3xl text-3xl sm:text-5xl">Know the real price before you sign</h2>
          <Link href="/compare" className="btn-ghost eyebrow mt-10 inline-block px-9 py-4">
            Start a comparison
          </Link>
        </Reveal>
      </section>
    </div>
  );
}
