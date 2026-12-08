"use client";
// Home page: type a car to start a comparison with the search already filled in. Suggestions appear as you type,
// and a comparison already in progress on this device is offered first so it is never lost by going Home.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { money } from "@/lib/format";
import { displayModel } from "@/lib/names";
import { decodeState } from "@/lib/state";

interface Hit {
  id: string;
  year: number;
  make: string;
  model: string;
  price?: number;
  msrp: number;
  used?: boolean;
}

export function HomeSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [cars, setCars] = useState(0); // cars in the comparison saved in this browser

  useEffect(() => {
    try {
      setCars(decodeState(localStorage.getItem("fairdrive-draft"))?.columns.length ?? 0);
    } catch {
      // storage blocked
    }
  }, []);

  // Suggestions (waits 200 ms after typing stops)
  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/vehicles/search?q=${encodeURIComponent(q)}&limit=6`)
        .then((r) => r.json())
        .then((d) => setHits(d.results ?? []))
        .catch(() => setHits([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const go = (text: string) => router.push(text.trim() ? `/compare?q=${encodeURIComponent(text.trim())}` : "/compare");

  return (
    <div className="w-full max-w-2xl">
      {cars > 0 && (
        <p className="mt-8 rounded-sm border border-accent/40 bg-accent-soft px-5 py-4 text-left text-[15px]">
          You have a comparison in progress ({cars} {cars === 1 ? "car" : "cars"}).{" "}
          <Link href="/compare" className="font-medium text-accent underline underline-offset-2">
            Continue where you left off
          </Link>
        </p>
      )}
      <form
        role="search"
        className={`${cars > 0 ? "mt-4" : "mt-10"} flex w-full items-center gap-2 rounded-full border border-line-strong bg-white p-1.5 pl-6 text-left shadow-[0_18px_50px_rgba(34,31,28,0.08)] focus-within:border-fg`}
        onSubmit={(e) => {
          e.preventDefault();
          go(q);
        }}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" strokeLinecap="round" />
        </svg>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Type a car to compare</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Type a car, like Civic or F-150"
            autoComplete="off"
            aria-controls="home-suggestions"
            className="prose-serif w-full bg-transparent py-3 text-base italic text-fg outline-none placeholder:text-muted sm:text-lg"
          />
        </label>
        <button type="submit" className="btn-gold eyebrow shrink-0 px-5 py-3.5 sm:px-7">
          <span className="hidden sm:inline">Start a comparison</span>
          <span className="sm:hidden">Compare</span>
        </button>
      </form>
      <ul id="home-suggestions" aria-label="Suggestions" className={`mt-2 overflow-hidden rounded-sm border border-line bg-white text-left ${hits.length ? "" : "hidden"}`}>
        {hits.map((h) => (
          <li key={h.id} className="border-b border-line last:border-0">
            <button
              type="button"
              onClick={() => go(`${h.year} ${h.make} ${displayModel(h.model, h.make)}`)}
              className="flex min-h-11 w-full items-baseline justify-between gap-3 px-5 py-2.5 text-left text-[15px] hover:bg-soft"
            >
              <span>
                {h.year} {h.make} {displayModel(h.model, h.make)}
              </span>
              <span className="whitespace-nowrap text-sm text-muted">
                {money(h.price ?? h.msrp)}
                {h.used ? " used, est." : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
