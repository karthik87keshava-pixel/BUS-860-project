# Fairdrive premium redesign: design

Date: 2026-12-06. Status: waiting for the team's approval.

## Why

The site works but feels plain. The team wants it to feel luxurious and premium, like the
Patek Philippe and Rolex websites: dark, cinematic, moving, crafted. A first dark mockup
(docs/redesign-mockup.png) was rejected as too minimalist.

## Goals

- A dark, luxurious look across every page: home, compare, how we calculate, my comparisons, sign in.
- A full-screen moving scene that opens the home page and keeps running, like the
  video on the watch sites.
- Rich, cinematic sections with depth and motion instead of plain blocks of text.
- Still easy to use: the questionnaire, search and comparison stay as simple as they are today.

## Non-goals

- No changes to calculations, formulas, data sources or default values (standing team rule).
- No new features. Driving style is still waiting for team agreement.
- No paid fonts, footage or images.

## Anti-goals (a failure even if it "works")

- Slow or janky on a phone, or drains the battery.
- Numbers harder to read than today.
- Fails the accessibility scan or the 20 calculation tests.
- Looks like a copy of Patek or Rolex (no logos, names or layouts lifted from them).

## Approaches considered for the moving scene

1. Free stock footage (Pexels/Pixabay): real and cinematic, but not unique, adds
   3–5 MB, and needs another network change.
2. **A cinematic animation built in code (chosen by the team):** unique to Fairdrive,
   no download, no rights questions; looks like art rather than real footage.
3. Wikimedia Commons video: uneven quality, credit required. Backup only.

## The design

### Look

- Colours: deep black (#07070a) and layered charcoals; warm ivory text (#f3efe7);
  champagne gold (#c9a96e) for accents, the winning car and key numbers. Gold gradients
  and fine gold hairlines for a jewellery feel. Soft film grain and vignettes on big sections.
- Type: a high-contrast luxury serif for big headings (Cormorant Garamond);
  thin, widely spaced uppercase sans for small labels and the menu (Open Sans Light, as
  Patek does); a clean sans with even-width digits for all numbers (Inter).
  All fonts installed from npm (@fontsource), so no network change is needed.
- Print stays light (black on white).

### The opening scene ("Night drive")

A full-screen canvas animation behind the home page's first screen: a road at night
running to the horizon, with streams of warm headlights and red tail-lights gliding past,
glowing and blurring like long-exposure photography. A faint Rocky Mountain outline sits
on the horizon under a dusk sky. The camera drifts slowly. It runs on a loop.

- Pauses when it's off-screen or the tab is hidden; fewer lights on phones; capped
  pixel density to save battery.
- People who turn on "reduce motion" see a still frame of the same scene.

### Header and menu

- Transparent over the opening scene, then turns into a blurred dark glass bar on scroll.
- "MENU" on the left opens a full-screen menu with large serif links (Compare,
  How we calculate, My comparisons, Sign in). Wordmark in the centre with a small dial
  emblem. "Compare" button on the right.

### Home page, top to bottom

1. Opening scene with the tagline in large serif, a short line in serif italic,
   the search field as a glass bar, and a "scroll" cue.
2. Statement: one big serif sentence ("Every car has two prices: the one on the
   sticker, and the one you pay.") between gold rules, fading in word by word.
3. "Six costs, one honest number": six cards numbered I to VI like watch dials
   (price and payments, fuel and electricity, insurance, maintenance, tires and
   registration, resale), each with a fine gold line drawing that draws itself in.
4. The example: the RAV4 and Model Y with large photos and a watch-style dial each,
   needles sweeping to their cost per kilometre, and the saving counting up.
5. "Made for Alberta": winter months, Henday rush hour, GST and no PST, Alberta EV tax.
   A slow snowfall animation behind it.
6. "Every number has a source": a ledger-style list of sources, linking to How we calculate.
7. Closing full-screen call to action over a second view of the night scene.
8. A richer footer.

### Compare page

- The questionnaire becomes a full-screen cinematic overlay: one large serif question
  at a time over a blurred, dimmed night scene, with answers as glass cards.
- Result header: the one-sentence answer in large serif with the saving counting up,
  plus a dial per car.
- Grid: dark glass panels, the winning column gets a gold border and soft gold glow,
  numbers in Inter. Charts restyled for dark with gold and warm tones (validated for contrast).
- Fine-tune panel and Add vehicle restyled to match.

### Other pages

How we calculate, My comparisons and Sign in get the same dark style, serif headings and gold details.

### Motion

Fade-and-rise on scroll, numbers counting up, needles sweeping, line drawings drawing in,
smooth hover glows. All motion turns off with "reduce motion".

## Safety net

- Before starting, the current version is recorded as the revert point (current commit on the
  branch, plus Vercel Instant Rollback). README updated.
- Done means: 20/20 tests pass, axe scan 0 issues on every page, no console errors,
  no sideways scroll at 375 px, checked at 1440 px and 375 px locally and on the live site,
  and print still works.

## Left to the builder

Exact spacing, animation timing, particle counts, the line-drawing shapes, and
which existing components are restyled versus rebuilt.
