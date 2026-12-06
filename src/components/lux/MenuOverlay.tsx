"use client";
// Full-screen menu: large serif links on deep black. Keeps keyboard focus inside while open,
// closes on Escape, and hands focus back to the button that opened it.
import Link from "next/link";
import { useEffect, useRef } from "react";

export type MenuLink = { href: string; label: string; note: string };

export function MenuOverlay({
  open,
  onClose,
  links,
  footer,
  returnFocus,
}: {
  open: boolean;
  onClose: () => void;
  links: MenuLink[];
  footer?: React.ReactNode;
  returnFocus: React.RefObject<HTMLElement | null>;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const el = box.current;
    const focusables = () => Array.from(el?.querySelectorAll<HTMLElement>("a[href],button:not([disabled])") ?? []);
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Tab") {
        const f = focusables();
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const opener = returnFocus.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      opener?.focus();
    };
  }, [open, onClose, returnFocus]);

  if (!open) return null;
  return (
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className="grain fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-[radial-gradient(ellipse_at_70%_30%,#1c1610_0%,#07070a_60%)]"
    >
      <div className="flex items-center justify-between px-5 py-6 sm:px-10">
        <button type="button" onClick={onClose} className="label flex items-center gap-3 py-2 text-fg hover:text-accent">
          <span aria-hidden="true" className="relative block h-3 w-6">
            <span className="absolute left-0 top-1/2 block h-px w-6 rotate-45 bg-current" />
            <span className="absolute left-0 top-1/2 block h-px w-6 -rotate-45 bg-current" />
          </span>
          Close
        </button>
        <span className="label text-muted">Fairdrive · Alberta</span>
      </div>
      <nav aria-label="Main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-10 sm:px-10">
        <ol className="space-y-2">
          {links.map((l, i) => (
            <li key={l.href} className="rise" style={{ animationDelay: `${120 + i * 90}ms` }}>
              <Link
                href={l.href}
                onClick={onClose}
                className="group flex items-baseline gap-5 border-b border-line py-5 sm:gap-8"
              >
                <span className="label w-8 shrink-0 text-accent">{["I", "II", "III", "IV", "V"][i]}</span>
                <span className="font-display text-4xl font-light leading-none text-fg transition-colors group-hover:text-accent sm:text-6xl">{l.label}</span>
                <span className="ml-auto hidden font-display text-lg italic text-muted md:block">{l.note}</span>
              </Link>
            </li>
          ))}
        </ol>
        {footer && <div className="mt-10">{footer}</div>}
      </nav>
    </div>
  );
}
