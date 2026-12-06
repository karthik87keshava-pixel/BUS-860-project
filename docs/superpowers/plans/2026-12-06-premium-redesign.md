# Premium Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every Fairdrive page a dark, luxurious, cinematic look, opened by a looping full-screen "Night drive" canvas scene, without changing any calculation.

**Architecture:** Re-theme through the existing CSS tokens in `src/app/globals.css` (flip them to dark, add gold and glass tokens), so most components change colour with few edits. New presentational pieces live in `src/components/lux/` (scene, dial, reveal, count-up, menu). Pure maths for the scene and dial lives in `src/lib/lux/` and is unit-tested with Vitest.

**Tech Stack:** Next.js 15 App Router, React 19, Tailwind v4, Canvas 2D, @fontsource (Cormorant Garamond, Open Sans, Inter), Vitest, Playwright + @axe-core/playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-premium-redesign-design.md`

## Global Constraints

- No changes to anything under `src/lib/calc/`, `src/lib/summary*`, data files or default values. `npm test` must stay 20/20 with no test edits.
- Colours: background `#07070a`, ivory text `#f3efe7`, gold `#c9a96e`. Every text/background pair at least WCAG AA (4.5:1 body, 3:1 large).
- Fonts only from npm @fontsource packages; no new network hosts.
- All motion off under `prefers-reduced-motion: reduce` (scene shows one still frame).
- Print stays black on white.
- No Patek/Rolex names, logos or copied layouts.
- Revert point: commit `7410207` (last commit before the redesign) plus Vercel Instant Rollback; record both in README.

## Review Focus

- Phone at 375 px: no sideways scroll; the scene and the full-screen menu must fit and stay usable.
- Low-power phones: the scene must stop drawing when off-screen or the tab is hidden (check `requestAnimationFrame` stops).
- Reduced motion: no animation anywhere, but every piece of content still visible (Reveal must not leave content at opacity 0).
- Keyboard users: full-screen menu traps focus, closes on Escape, returns focus to MENU button.
- JS failing or slow: hero text and search are server-rendered and readable over a CSS gradient fallback behind the canvas.

Tests pinning these are in Tasks 2, 3, 4 and 8.

---

### Task 1: Safety net, dark tokens, fonts, print

**Files:**
- Modify: `src/app/globals.css`, `src/app/layout.tsx`, `package.json`, `README.md`, `DECISIONS.md`
- Modify (colour classes only): the 11 files using `bg-white` and the files using `text-white` on accent

**Interfaces:**
- Produces Tailwind tokens: `bg`, `fg`, `muted`, `line`, `soft`, `panel` (#111114), `panel-2` (#18181c), `accent` = gold #c9a96e, `accent-strong` #e2c78f, `accent-soft` rgba gold 0.10, `on-accent` #0b0b0d, `warn` #f0a46b; fonts `font-display` (Cormorant Garamond), `font-label` (Open Sans), `font-sans` (Inter).
- Produces CSS utilities: `.glass` (blurred translucent panel), `.gold-rule`, `.grain`, `.label` (uppercase, tracking .28em, 12px, Open Sans).

- [ ] Step 1: `npm ci`, then `npm test` → 20 passed (baseline).
- [ ] Step 2: Add `@fontsource/cormorant-garamond` and `@fontsource/open-sans`; import weights 300/400/500 (+ italic 400 for Cormorant) in `layout.tsx`.
- [ ] Step 3: Rewrite `:root` tokens and `@theme inline` in `globals.css` with the values above; add the utilities; `themeColor` → `#07070a`; `@media print` resets tokens to white background and black text.
- [ ] Step 4: Replace `bg-white` → `bg-panel` and `text-white` on accent backgrounds → `text-on-accent` across components.
- [ ] Step 5: README "Going back to the previous version" → revert commit `7410207`; DECISIONS.md dated entry for the redesign.
- [ ] Step 6: `npm test` (20 passed), `npm run lint`, `npm run build` all clean.
- [ ] Step 7: Commit "Redesign 1/8: dark luxury tokens and fonts".

### Task 2: Night drive scene

**Files:**
- Create: `src/lib/lux/scene.ts`, `src/lib/lux/scene.test.ts`, `src/components/lux/NightDrive.tsx`

**Interfaces:**
- `project(x: number, z: number, w: number, h: number, horizon: number): { sx: number; sy: number; scale: number }` — perspective of a road point at lateral x (−1..1) and depth z (0 near .. 1 horizon).
- `makeLights(count: number, seed: number): Light[]` with `Light = { lane: number; z: number; speed: number; kind: "head" | "tail" }`; deterministic for a seed; heads in lanes < 0, tails in lanes > 0.
- `stepLights(lights: Light[], dt: number): Light[]` — heads move toward viewer (z decreases), tails away; wrap within 0..1.
- `<NightDrive className? density?: "full" | "lite" still?: boolean />` client component, full-bleed canvas.

- [ ] Step 1: Tests: `project(0,1,…)` sy equals horizon; `project(0,0,…)` sy equals h; scale decreases as z rises; `makeLights(40,1)` deep-equals second call and has 40 items; after `stepLights`, every z stays in [0,1].
- [ ] Step 2: Run `npx vitest run src/lib/lux` → fails (module missing).
- [ ] Step 3: Implement `scene.ts` (seeded mulberry32).
- [ ] Step 4: Tests pass.
- [ ] Step 5: Implement `NightDrive`: dusk gradient sky, faint mountain ridge (fixed polyline), road with soft edge lines, lights drawn as glowing streaks (`globalCompositeOperation = "lighter"`, length grows with scale), slow camera sway, vignette. DPR capped at 1.5; `lite` = half lights on widths < 768. Pause via IntersectionObserver and `visibilitychange`; reduced motion or `still` draws one frame and stops. A CSS gradient sits behind the canvas as fallback.
- [ ] Step 6: Playwright check in `scripts/e2e/scene.mjs`: canvas non-blank (sample pixels), rAF count stops increasing after scrolling scene out of view, and with `reducedMotion: "reduce"` two frames 500 ms apart are identical.
- [ ] Step 7: Commit "Redesign 2/8: Night drive scene".

### Task 3: Header, full-screen menu, footer

**Files:**
- Modify: `src/components/SiteHeader.tsx`, `src/components/SiteFooter.tsx`
- Create: `src/components/lux/MenuOverlay.tsx`

**Interfaces:**
- `<MenuOverlay open onClose links />` — full-screen dark overlay, serif links, focus trapped, Escape closes, focus returns to opener.
- Header: absolute and transparent on `/` until `scrollY > 40`, then `.glass` sticky; solid glass on other pages. Left "MENU" button, centre wordmark FAIRDRIVE with small dial emblem SVG, right "Compare" pill (and sign-in state in the menu).

- [ ] Step 1: Build header, overlay, footer (three columns: about and disclaimer, pages, units toggle; keeps every existing footer sentence).
- [ ] Step 2: Playwright: Tab to MENU, Enter opens, Tab cycles inside, Escape closes and MENU has focus; at 375 px no horizontal overflow.
- [ ] Step 3: Commit "Redesign 3/8: header, menu, footer".

### Task 4: Motion and dial primitives

**Files:**
- Create: `src/lib/lux/dial.ts`, `src/lib/lux/dial.test.ts`, `src/components/lux/Dial.tsx`, `src/components/lux/Reveal.tsx`, `src/components/lux/CountUp.tsx`

**Interfaces:**
- `needleAngle(value: number, max: number): number` — degrees from −135 (0) to +135 (max), clamped.
- `dialMax(values: number[]): number` — nice round ceiling (to $0.10 for per-km values) above the largest.
- `<Dial value max label sub />` — SVG watch dial: 60 ticks, gold inner ring, needle sweeps on reveal; the value text sits below centre so the needle never crosses it.
- `<Reveal as? delay?>` — fade-and-rise when 15% visible; content visible immediately with reduced motion or without JS (start state applied by a class added only after hydration).
- `<CountUp value format />` — counts from 0 over 1.2 s on reveal; final value in the DOM for screen readers (`aria-label`).

- [ ] Step 1: Tests: `needleAngle(0,1)` = −135, `(1,1)` = 135, `(2,1)` = 135, `(-1,1)` = −135; `dialMax([0.41,0.62])` = 0.7.
- [ ] Step 2: Fail, implement, pass.
- [ ] Step 3: Build the three components.
- [ ] Step 4: Commit "Redesign 4/8: dial, reveal, count-up".

### Task 5: Home page

**Files:**
- Modify: `src/app/page.tsx`, `src/components/HomeSearch.tsx`, `src/lib/example.ts` (add `costPerKm` to each card = netCost ÷ total km, read-only use of existing calc output)
- Create: `src/components/lux/home/*.tsx` as needed (Statement, SixCosts, AlbertaSection, Snow, Sources, Closing)

- [ ] Step 1: Sections in spec order: hero (NightDrive, eyebrow, Cormorant tagline, italic line, glass search, scroll cue, no-account line with Sign in link), statement between gold rules (word-by-word reveal), Six costs I–VI with self-drawing gold line icons (SVG stroke-dashoffset), example with photos + Dial per car + CountUp saving + photo credits kept, Made for Alberta with Snow canvas, Every number has a source (ledger from `SOURCES`/`DATA_DATES`), closing full-screen CTA over `<NightDrive still />` variant.
- [ ] Step 2: Copy rule: B2 plain English, every claim true to the calc (GST 5%, no PST, winter months, EV tax from `SOURCES`).
- [ ] Step 3: Playwright + axe on `/` at 1440 and 375: 0 violations, no overflow, no console errors.
- [ ] Step 4: Commit "Redesign 5/8: home page".

### Task 6: Compare page

**Files:**
- Modify: `src/components/compare/Questionnaire.tsx`, `CompareTool.tsx`, `CompareGrid.tsx`, `CostChart.tsx`, `MoneyChart.tsx`, `SharedPanel.tsx`, `AddVehicle.tsx`, `controls.tsx`

- [ ] Step 1: Questionnaire as full-screen overlay over `<NightDrive density="lite" />` blurred and dimmed; one Cormorant question per step; answers as glass cards; same steps, props and `apply()` behaviour.
- [ ] Step 2: Result header: summary sentence in Cormorant, saving in CountUp, a Dial per car (cost per km from existing results).
- [ ] Step 3: Grid: panels on `bg-panel`, winning column gold border + soft glow, labels in serif muted, numbers Inter.
- [ ] Step 4: Charts: dark grid lines, palette run through the dataviz validator against `#111114`; value table kept.
- [ ] Step 5: Playwright: questionnaire flow (35 km · rush hour · 3 years · Northern) yields the same summary sentence as before the redesign; example link opens without questionnaire; axe 0 on questionnaire and compare; 375 px no overflow; print preview (emulateMedia print) shows white background.
- [ ] Step 6: Commit "Redesign 6/8: compare page".

### Task 7: Other pages

**Files:** `src/app/how-we-calculate/page.tsx`, `src/components/MyComparisons.tsx`, `src/components/SignInForm.tsx`, `src/app/my-comparisons/page.tsx`, `src/app/sign-in/page.tsx`

- [ ] Step 1: Cormorant page titles with label eyebrows, gold rules, glass panels; no wording changes to methodology text.
- [ ] Step 2: axe 0 and no overflow on each page.
- [ ] Step 3: Commit "Redesign 7/8: other pages".

### Task 8: Verify, ship, record

- [ ] Step 1: `npm test` 20/20, `npm run lint`, `npm run build`.
- [ ] Step 2: Full Playwright + axe sweep of all pages at 1440 and 375, reduced-motion run, print run; screenshots for the team.
- [ ] Step 3: Push; after Vercel deploys, repeat the sweep on https://bus-860-project.vercel.app.
- [ ] Step 4: Commit "Redesign 8/8: checks and notes" with DECISIONS.md updated.
