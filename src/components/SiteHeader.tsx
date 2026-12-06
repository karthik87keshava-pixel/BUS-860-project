"use client";
// Site header: "MENU" on the left, the Fairdrive wordmark in the centre, a gold "Compare" button on the right.
// On the home page it floats, transparent with white text, over the opening film and turns white once you scroll.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Emblem } from "@/components/lux/Emblem";
import { MenuOverlay } from "@/components/lux/MenuOverlay";
import { supabase, isSupabaseConfigured, useSession } from "@/lib/supabase";

const LINKS = [
  { href: "/", label: "Home", note: "The fair cost of every kilometre" },
  { href: "/compare", label: "Compare", note: "Up to four cars, side by side" },
  { href: "/how-we-calculate", label: "How we calculate", note: "Every number and its source" },
  { href: "/my-comparisons", label: "My comparisons", note: "Saved to your account" },
];

export function SiteHeader() {
  const path = usePathname() ?? "/";
  const home = path === "/";
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const clear = home && !scrolled;

  return (
    <>
      <header
        className={`no-print z-50 transition-[background,border-color,backdrop-filter] duration-500 ${
          home ? "fixed inset-x-0 top-0" : "relative"
        } ${clear ? "border-b border-white/20 bg-transparent text-white" : "glass border-x-0 border-t-0 text-fg"}`}
      >
        <div className="mx-auto grid h-16 max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center px-4 sm:h-20 sm:px-10">
          <button
            ref={menuBtn}
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="label flex items-center gap-3 justify-self-start py-2 hover:opacity-70"
          >
            <span aria-hidden="true" className="flex w-6 flex-col gap-[5px]">
              <span className="block h-px w-6 bg-current" />
              <span className="block h-px w-4 bg-current" />
            </span>
            <span>Menu</span>
          </button>

          <Link href="/" className="flex flex-col items-center gap-1" aria-label="Fairdrive home">
            <Emblem className={`h-6 w-6 sm:h-7 sm:w-7 ${clear ? "text-white" : "text-accent"}`} />
            <span className="font-label text-sm font-light tracking-[0.42em] sm:text-base">FAIRDRIVE</span>
          </Link>

          <div className="flex items-center gap-4 justify-self-end">
            {!home || scrolled ? (
              <Link href="/compare" className="btn-gold label px-4 py-2.5 sm:px-5">
                Compare
              </Link>
            ) : (
              <Link href="/how-we-calculate" className="label hidden py-2 hover:opacity-70 sm:inline">
                Our method
              </Link>
            )}
          </div>
        </div>
      </header>

      <MenuOverlay
        open={open}
        onClose={close}
        links={LINKS}
        returnFocus={menuBtn}
        footer={
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted">
            {session ? (
              <>
                <span className="max-w-64 truncate">Signed in as {session.user.email}</span>
                <button
                  type="button"
                  className="btn-line label px-5 py-2.5 text-fg"
                  onClick={() => {
                    supabase()?.auth.signOut();
                    close();
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                href={`/sign-in?next=${encodeURIComponent(path)}`}
                onClick={close}
                className="btn-line label px-5 py-2.5 text-fg"
                title={isSupabaseConfigured() ? undefined : "Sign-in is not set up yet"}
              >
                Sign in
              </Link>
            )}
            <span>No account needed to compare. Sign in only to save comparisons.</span>
          </div>
        }
      />
    </>
  );
}
