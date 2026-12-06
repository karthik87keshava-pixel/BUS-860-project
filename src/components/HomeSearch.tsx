"use client";
// Home page: type a car to start a comparison with the search already filled in.
import { useRouter } from "next/navigation";
import { useState } from "react";

export function HomeSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className="mt-10 flex w-full max-w-2xl items-center gap-2 rounded-full border border-line-strong bg-white p-1.5 pl-6 text-left shadow-[0_18px_50px_rgba(34,31,28,0.08)] focus-within:border-fg"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/compare?q=${encodeURIComponent(q.trim())}` : "/compare");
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
          placeholder="Type a car, e.g. 2024 Civic Hybrid"
          className="prose-serif w-full bg-transparent py-3 text-base italic text-fg outline-none placeholder:text-muted sm:text-lg"
        />
      </label>
      <button type="submit" className="btn-gold eyebrow shrink-0 px-5 py-3.5 sm:px-7">
        <span className="hidden sm:inline">Start a comparison</span>
        <span className="sm:hidden">Compare</span>
      </button>
    </form>
  );
}
