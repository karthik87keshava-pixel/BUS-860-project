"use client";
// Full-screen opening film: a few short clips that cross-fade, each with its own title and button,
// dots down the right side, and a pause button. Footage: Pexels (free licence, no credit required).
// With reduced motion, it shows the still photo for each slide and never changes on its own.
// Phones held upright get portrait clips cropped around the subject. Each clip stays hidden behind
// its still photo until it is really playing, so a phone that blocks autoplay (for example in
// Low Power Mode) just shows the photos instead of a black frame or a play button.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./useInView";

export type FilmSlide = {
  video: string;
  videoSmall: string;
  videoPortrait: string;
  poster: string;
  posterPortrait: string;
  eyebrow: string;
  title: string;
  text: string;
  cta: { href: string; label: string };
};

const SLIDE_MS = 8000;
const PORTRAIT_QUERY = "(orientation: portrait) and (max-width: 899px)";
type Size = "large" | "small" | "portrait";

function pickSize(): Size {
  if (window.matchMedia(PORTRAIT_QUERY).matches) return "portrait";
  const touchTablet = window.matchMedia("(pointer: coarse) and (max-width: 1024px)").matches;
  return window.innerWidth < 768 || touchTablet ? "small" : "large";
}

// React does not write the muted attribute into the page, and iPhones look for it before they
// allow a clip to play without a tap. Set it by hand.
function prepare(el: HTMLVideoElement | null) {
  if (!el) return;
  el.muted = true;
  el.defaultMuted = true;
  el.setAttribute("muted", "");
  el.setAttribute("playsinline", "");
  el.setAttribute("webkit-playsinline", "");
}

export function HeroFilm({ slides, children }: { slides: FilmSlide[]; children?: React.ReactNode }) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [size, setSize] = useState<Size | null>(null); // null until we know the screen size
  const [still, setStill] = useState(false);
  const [showing, setShowing] = useState<boolean[]>([]); // which clips are really playing
  const [onScreen, setOnScreen] = useState(true);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    setSize(pickSize());
    const rm = prefersReducedMotion();
    setStill(rm);
    if (rm) setPlaying(false);
    // Turning the phone, or resizing the window, swaps to the right clips
    const onResize = () => setSize((cur) => (pickSize() === cur ? cur : pickSize()));
    window.addEventListener("resize", onResize);
    // Stop the film while it is scrolled out of sight, to save battery and data
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.05 });
    if (root.current) io.observe(root.current);
    return () => {
      window.removeEventListener("resize", onResize);
      io.disconnect();
    };
  }, []);

  // A new set of clips starts hidden again
  useEffect(() => setShowing([]), [size]);

  // Advance every few seconds while playing
  useEffect(() => {
    if (!playing || !onScreen || slides.length < 2) return;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % slides.length), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [active, playing, onScreen, slides.length]);

  // Only the visible clip plays
  useEffect(() => {
    vids.current.forEach((v, i) => {
      if (!v) return;
      if (i === active && playing && onScreen && !still) {
        if (v.ended || v.currentTime > 0.5) v.currentTime = 0;
        prepare(v);
        // If the phone refuses, the still photo simply stays in place
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [active, playing, onScreen, still, size]);

  const markShowing = (i: number, on: boolean) =>
    setShowing((cur) => {
      if (!!cur[i] === on) return cur;
      const next = [...cur];
      next[i] = on;
      return next;
    });

  return (
    <section ref={root} aria-roledescription="carousel" aria-label="Fairdrive" className="relative isolate h-[100svh] min-h-[620px] overflow-hidden bg-[#2b2724] text-white">
      {slides.map((s, i) => (
        <div
          key={s.video}
          aria-hidden={i !== active}
          className={`absolute inset-0 -z-10 transition-opacity duration-[1800ms] ease-out ${i === active ? "opacity-100" : "opacity-0"}`}
        >
          <div
            className="absolute inset-0"
            style={{
              transform: i === active && !still ? "scale(1)" : "scale(1.08)",
              transition: i === active && !still ? `transform ${SLIDE_MS + 1800}ms linear` : "none",
            }}
          >
          <picture>
            <source media={PORTRAIT_QUERY} srcSet={s.posterPortrait} />
            <img src={s.poster} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority={i === 0 ? "high" : "low"} />
          </picture>
          {size !== null && !still && (
            <video
              key={size}
              ref={(el) => {
                prepare(el);
                vids.current[i] = el;
              }}
              className={`hero-video absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${showing[i] ? "opacity-100" : "opacity-0"}`}
              src={size === "portrait" ? s.videoPortrait : size === "small" ? s.videoSmall : s.video}
              muted
              loop
              playsInline
              disablePictureInPicture
              disableRemotePlayback
              preload={i === active ? "auto" : i === (active + 1) % slides.length ? "metadata" : "none"}
              onPlaying={() => markShowing(i, true)}
              onError={() => markShowing(i, false)}
            />
          )}
          </div>
        </div>
      ))}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.38)_0%,rgba(0,0,0,0)_22%,rgba(0,0,0,0)_45%,rgba(0,0,0,0.62)_100%)]" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-[linear-gradient(180deg,rgba(0,0,0,0)_0%,rgba(0,0,0,0.35)_60%)] sm:hidden" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(0,0,0,0.38)_0%,rgba(0,0,0,0)_55%)]" />

      <div className="relative mx-auto flex h-full max-w-[1600px] items-end px-5 pb-16 sm:px-10 sm:pb-20 lg:px-16">
        <div className="relative w-full max-w-2xl">
          {slides.map((s, i) => {
            const Heading = i === 0 ? "h1" : "h2";
            return (
              <div
                key={s.title}
                aria-hidden={i !== active}
                inert={i !== active}
                className={`transition-all duration-1000 ${i === active ? "relative translate-y-0 opacity-100" : "pointer-events-none absolute inset-x-0 bottom-0 translate-y-4 opacity-0"}`}
              >
                <p className="eyebrow text-white/85">{s.eyebrow}</p>
                <Heading className="title mt-4 text-[2.1rem] sm:text-5xl lg:text-[3.6rem]">{s.title}</Heading>
                <p className="prose-serif mt-5 max-w-xl text-base text-white/90 sm:text-lg">{s.text}</p>
                <Link href={s.cta.href} className="btn-ghost eyebrow mt-8 inline-block px-7 py-3.5">
                  {s.cta.label}
                </Link>
              </div>
            );
          })}
          {children}
        </div>
      </div>

      {/* Slide dots, like the crown of a watch: down the right edge */}
      <div className="absolute right-4 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1 sm:right-8">
        {slides.map((s, i) => (
          <button
            key={s.title}
            type="button"
            onClick={() => setActive(i)}
            aria-label={`Show slide ${i + 1}: ${s.title}`}
            aria-current={i === active}
            className="group flex h-7 w-7 items-center justify-center"
          >
            {i === active ? (
              <span className="relative block h-7 w-[2px] overflow-hidden rounded-full bg-white/35">
                <span
                  key={`${active}-${playing}`}
                  className="absolute inset-x-0 top-0 block bg-white"
                  style={{ height: playing ? undefined : "100%", animation: playing ? `film-progress ${SLIDE_MS}ms linear forwards` : undefined }}
                />
              </span>
            ) : (
              <span className="block h-[5px] w-[5px] rounded-full bg-white opacity-60 transition group-hover:opacity-100" />
            )}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause the film" : "Play the film"}
        className="absolute bottom-5 right-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/50 text-white transition hover:bg-white hover:text-[#221f1c] sm:bottom-8 sm:right-8"
      >
        {playing ? (
          <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor" aria-hidden="true">
            <rect x="3" y="2" width="3" height="12" />
            <rect x="10" y="2" width="3" height="12" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor" aria-hidden="true">
            <path d="M4 2l10 6-10 6z" />
          </svg>
        )}
      </button>
    </section>
  );
}
