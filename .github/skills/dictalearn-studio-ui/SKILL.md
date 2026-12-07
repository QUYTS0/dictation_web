---
name: dictalearn-studio-ui
description: The DictaLearn Studio (Calm Indigo) design system for this app — Tailwind tokens, fonts, surface and component recipes, motion and accessibility rules. Use it before creating or restyling any page, card, dialog or control. It replaces the old frosted-glass style.
---

# DictaLearn Studio UI (Calm Indigo)

The app's visual language since the dashboard redesign (`.claude/dashboard-redesign-plan.md`,
decision D4). All tokens live in `src/app/globals.css` (`@theme`). The Dashboard
(`src/app/dashboard/**`) and the shell (`src/components/AppHeader.tsx`, `AppFooter.tsx`) are the
reference implementation: copy from them.

## 1. Philosophy

- **Calm, solid surfaces.** White cards with a thin `line` border and a barely-there shadow, on
  a light `page` background. Depth comes from hierarchy and spacing, not blur.
- **One dark moment.** The navy hero (Dashboard) is the only dark surface on a page.
- **Indigo means action.** `primary-*` for primary buttons, active nav and focus.
  `success` (teal) = done or met; `reward` (amber) = streak, XP, "today"; `danger` = errors and
  demotion. Use the signals sparingly.
- **Numbers in mono, words not.** Counts, XP, minutes and scores ("24/58", "767 XP", "12 / 20 min")
  use `font-mono tabular-nums`. A phrase with a number in it ("2 of 2 days so far", "460 XP to Level 8",
  "Card 1 of 12", "Resets Mon 07:00", a tier name) is the sans font with `tabular-nums`.

## 2. Tokens

| Token | Hex | Use |
| --- | --- | --- |
| `page` | #F6F7FB | Page background (`bg-page`, set on `<body>`) |
| `surface` | #F1F3FA | Secondary surfaces: insets, hovers, tab tracks, empty states |
| `line` | #DDE3EF | Borders, dividers, progress tracks |
| `ink` | #172033 | Primary text and headings |
| `muted` | #5F6880 | Secondary text, labels, captions (on light surfaces only; at least 4.9:1 there) |
| `hero` / `hero-2` | #151B35 / #25285C | The navy hero, modal backdrop tint, dark chips |
| `success` | #2FAE9B | Done, met, promotion zone |
| `reward` | #EFB044 | Streak flame, today, the hero CTA |
| `danger` | #DC6B70 | Icons, borders and tints: errors, destructive actions, demotion zone. **Not text** (3.3:1 on white) |
| `success-ink` / `reward-ink` / `danger-ink` | #18766A / #9A5A00 / #B3424A | **Text** in those hues on light surfaces: `success`, `reward` and `danger` themselves are 2.75, 1.92 and 3.29:1 on white. Each is at least 4.7:1 on white, `surface` and its own badge tint. Error text is `text-danger-ink` |
| `listen` | #07699F | Listening, as text, icon and badge (`bg-listen/10 text-listen`) |
| `bronze` / `silver` / `gold` / `diamond` | #D49A6A / #C3CAD6 / #F2C14E / #8FD3F0 | Medal fills only (achievement tiers, the league's top three); `text-hero` on them |
| `platinum` / `master` | #9FDCCB / #C9ADF5 | The two leagues without a medal; with the four above, each league's disc (`tier-disc`) |
| `primary-50…900` | #EEF0FF … #5B5CE2 (600) … #2C2E78 | Brand indigo; `primary-600` is the default action color |

Rules: use the token classes (`text-ink`, `border-line`, `bg-surface` …). Don't use raw hex,
`slate-*` or `indigo-*` on light surfaces. On the navy hero, text is `text-white`,
`text-slate-200`–`text-slate-400` (light slate is the documented exception there).

## 3. Typography

- `font-sans` = Plus Jakarta Sans and `font-mono` = JetBrains Mono, both self-hosted via
  `next/font` in `src/app/layout.tsx` with the `vietnamese` subset (learner text is often
  Vietnamese).
- **Page title: always `PageHeading`** (`src/components/PageHeading.tsx`) on a tab: 24px, 30px from
  `sm`, extra bold, with an optional icon, count ("My Learning (4)"), line under it and actions. The
  Dashboard's hero draws its own (`text-white`). `as="p"` for a visible title that isn't the `<h1>`.
- **Card and section heading: always `CardHeading`** (`src/components/CardHeading.tsx`): a 32px icon
  tile, a 16px bold title, an optional line under it and an optional action. No uppercase titles.
- **Dates:** `formatShortDate` ("Mon, Dec 1"; the year only when it isn't this year) or
  `formatLastActive` ("today", "3 days ago") from `src/lib/utils/time.ts`. Never a bare
  `toLocaleDateString()`: "12/1/2026" reads as 12 January to a Vietnamese reader.
- Body: `text-sm text-ink`; supporting sentences: `text-sm text-muted`.
- Micro-labels and controls ("UP NEXT", badges, small buttons, captions): `text-xs`. **Nothing below
  12px**, ever. Mono numbers beside 14px text: `text-[13px]` (the mono font looks larger).
- Big metric: `font-mono text-3xl font-bold tracking-tight tabular-nums text-ink`.

## 4. Surface recipes

```tsx
// Card (the default container)
<section className="rounded-2xl border border-line bg-white p-5 shadow-xs">…</section>

// Inset / secondary block inside a card
<div className="rounded-xl bg-surface p-3">…</div>

// Loading placeholder: the card's own layout classes with Skeleton blocks the size of the
// content, so nothing moves when it arrives (see DashboardSkeleton.tsx, LibraryCardSkeleton).
// Never "Loading…" text, and never an empty state or a sign-in card while sign-in is still checked.
// A text line: SkeletonLine with the line's own height (h-4 text-xs, h-5 text-sm, h-6 text-base).
import { CardHeadingSkeleton, Skeleton, SkeletonLine } from "@/components/Skeleton";
<div aria-busy="true" aria-label="Loading …" className="rounded-2xl border border-line bg-white p-5 shadow-xs">
  <CardHeadingSkeleton width="w-32" sub={null} />
  <SkeletonLine height="h-5" width="w-48" />
</div>
// A tab's page: its shell (header, main, footer) is the same for the first HTML (the Suspense
// fallback), the sign-in wait and the data wait; only the lists swap placeholder for content.

// The navy hero — use the shared style, don't re-invent the gradient
import { HERO_SURFACE_STYLE } from "@/app/dashboard/components/heroSurface";
<section className="relative overflow-hidden rounded-2xl p-6 text-white shadow-md md:p-8" style={HERO_SURFACE_STYLE}>
  <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">…</div> {/* inner panel */}
</section>
```

- **Sticky header** is the one translucent surface: `bg-white/95 backdrop-blur-md border-b border-line`.
- **Modals**: always `ModalDialog` (`src/components/ModalDialog.tsx`), which handles the backdrop
  (`bg-hero/60 backdrop-blur-sm`), the focus trap, Escape and focus return. Panel:
  `rounded-3xl border border-line bg-white p-6 shadow-2xl`.
- **Popovers**: `rounded-lg border border-line bg-white px-3 py-2 text-xs text-ink shadow-lg`
  (on the hero, the dark popover in `StreakPill`).
- **Page width**: `PAGE_WIDTH_CLASS.wide` + `PAGE_PADDING_CLASS.wide` (`src/lib/layout/pageWidth`).
- **Two-column rows**: `grid grid-cols-1 items-stretch gap-4 sm:gap-5 lg:grid-cols-12` with
  `lg:col-span-8` / `lg:col-span-4`, and `h-full` on both cards, so a row's cards share one height
  (no hole under the shorter one). Inside a stretched card, put the main action at the bottom
  with `mt-auto` or let the main content grow (`flex-1`). Keep `grid-cols-1`: without it the single
  phone column grows to its widest content and the whole page scrolls sideways. A card whose
  width varies uses container queries (`@container`, `@3xl:`).
- **A side card beside two cards** (the Dashboard's League card): one grid; the two main cards
  `lg:col-span-8` with explicit `lg:row-start-1` / `lg:row-start-2`, the side card
  `lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1` in a `relative` slot with a
  `lg:min-h-*` for its smallest content, and the card itself `lg:absolute lg:inset-0`, so it takes
  the two cards' height without setting it. A list in it shows as many whole rows as fit
  (measure; never a cut-off row). Keep every slot in the same place in the page whatever the
  layout, so nothing is rebuilt when data arrives; DOM order is the phone order.
- **The header is the layout's, never a page's.** `AppChrome` (root layout) renders the one
  `AppHeader` for the signed-in routes and keeps it mounted while the page below changes. A new
  tab route goes in `TAB_ROUTES` (`src/components/AppChrome.tsx`); a page with its own header
  (practice, `/vocabulary/review`) simply isn't listed.
- **Page wrapper**: `relative flex w-full flex-1 flex-col bg-page`, with the page's default export
  wrapped in `<PageTransition>`. Never `min-h-screen` / `h-dvh` (that makes a full screen BELOW
  the header: a scroll on every short page), never `overflow-hidden` (`overflow-x-clip` if
  something must be clipped sideways). A page that fits the screen with its own scrolling panes
  (the Vocabulary bank) uses `<PageTransition fitViewport>` and `lg:min-h-0` on its root: the body
  then takes exactly the screen's height (globals.css). Don't hard-code the header's height.
- **Header** (`AppHeader`): on a phone (below `md`) one 56px row, brand and account, with the tabs
  in the bottom tab bar (`MobileTabBar`, fixed, `data-tab-bar`: the body then ends above it and
  toasts sit above it via `--tab-bar-h`); from `md` to `lg` the nav tabs get their own full-width
  row under the brand; from `lg` they sit inline. Anything added to the header's
  right-hand group must still fit at 1024px and 1280px; check with the browser, not by eye.

## 5. Component recipes

| Component | Classes |
| --- | --- |
| Primary button | `rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50` |
| Secondary button | `rounded-lg border border-line bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-600 hover:bg-primary-100` |
| Quiet button / link | `text-xs font-semibold text-primary-600 hover:text-primary-700` |
| Hero CTA (amber) | `AMBER_ACTION` in `TodayPlan.tsx` (`border border-reward/40 bg-reward font-semibold text-hero` + inset shadow) with `rounded-lg px-3 py-2.5 text-sm`. **One per hero**: the first open Today row, or "Start a new video" once nothing is left |
| Icon button | `rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink` + `aria-label` |
| Input | `rounded-lg border border-line px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30` |
| Progress bar | track `h-1.5 w-full overflow-hidden rounded-full bg-line`, fill `animate-progress-fill h-full rounded-full bg-primary-600` (`bg-success` when met) with an inline `width`; mark the bar `aria-hidden` and give the number as text |
| Segmented tabs | track `relative flex gap-1 rounded-lg bg-surface p-1 text-xs font-semibold` with `<SlidingThumb>` first; equal-width tabs `relative` `role="tab"`, selected `text-ink` (the thumb is the white background) |
| Status chip | `Badge` (`src/components/Badge.tsx`): 12px semibold pill with a tinted pair per `tone` (neutral, primary, success, reward, listen, danger; text in the `-ink` shades). A practice mode: `ModeBadge` (neutral, with the mode's icon) |
| Ranked row | `flex items-center gap-2.5 rounded-xl border border-l-4 px-2.5 py-2` on **every** row (left edge transparent unless it marks a zone), so ranks line up; the viewer's row `border-primary-500/40 bg-primary-50`; ranks 1–3 as gold/silver/bronze discs; others' initials tinted from the name (`LeagueRows.tsx`) |
| Ring | A 0–100 value beside its number (`MetricRing` in `LearningPerformance.tsx`): SVG with `pathLength="100"`, `animate-gauge-fill`, `aria-hidden`. **No ring when there is no value** (an empty ring reads as 0) |
| Medal | `AchievementMedal`: tier-colored disc with the track icon; locked = dashed outline with a lock |
| League disc | `tier-disc size-4 rounded-full [--tier:var(--color-gold)]`: the league's fill inside a rim of the same colour darkened (`globals.css`), at least 3:1 on white and primary-50 where the fill alone is not; decorative, the league's name beside it (the Leaderboard's Leagues list) |
| Small chart | Values written on it (minutes above bars, weekday below), one `role="img"` with the full data as its name. No hover tooltips: they don't work on touch |
| Mistake | `MistakeCard` (`src/components/mistakes/MistakeList.tsx`): the sentence as written with what was missed in a `<mark>` (`bg-success/10 text-success-ink`), then "You typed:" with the words that weren't in the sentence in a `<del>` (`text-danger-ink`); words from `markMistake` |
| Video row (phone) | Below `sm` a list of videos is rows, not cards (`LibraryCard`): a 112px thumbnail (`mqdefault.jpg`; `hqdefault.jpg` from `sm` via `<picture>`) beside a two-line 14px title and its badges, everything else full width under both; destructive actions last in the action row, `ml-auto` |
| Filter chips (phone) | One line that scrolls sideways below `sm`, bleeding to the screen's edges with the last chip fading (`mask-image`), `py-1` inside the scroller so the chips' touch areas aren't clipped; wrapping from `sm` (`FILTER_ROW` in `app/library/page.tsx`) |
| Press feedback | `press` on every button, chip and tile, **instead of** `transition-colors` (it includes it): a 2% dip while held. Text links keep `transition-colors` |
| Toast | `useToast()` (`src/components/ToastProvider.tsx`); `tone: "error"` for failures |

## 6. Motion

Motion confirms that something just changed or appeared. It is never decoration.

- **Rules:** animate only on a change or when something first appears. Taps and toggles take
  150–400 ms; fills and counters up to 700 ms. Use an ease-out. **Nothing loops forever.** Under
  `prefers-reduced-motion`, nothing moves (values still update).
- **Bars and rings don't fill from empty.** They show their value as they appear and slide only
  when it changes on screen: `animate-progress-fill` (bars with an inline `width`),
  `animate-bar-grow` (vertical chart bars), `animate-gauge-fill` (0–100 rings),
  `animate-ring-fill` (the goal ring's arc). A fill from empty replayed on every tab change, and
  a bar's width or height animating makes the browser recalculate the page's layout on every
  frame: about twice the work of opening the Dashboard on a phone (removed 2026-12-02).
- **On appear** (CSS classes in `globals.css`, inside `prefers-reduced-motion: no-preference`):
  `animate-card-turn` (a flashcard face turning in after a flip), `animate-xp-gain` (the
  "+N XP" float; hidden under reduced motion), `animate-content-in` (content replacing a
  placeholder: opacity only, 180 ms), `animate-pop-in` (popovers and menus, with `origin-*`),
  `animate-fade-in` + `animate-dialog-in` (a modal's backdrop and panel), `animate-toast-in`,
  `animate-card-next` (the flashcard after a grade). Add new ones the same way.
- **Page changes**: the new page fades in, 180 ms, opacity only (`PageTransition`,
  `animate-page-in`); the header and tab bar stay put, and the current tab's background slides
  (measured, moved directly). **No view transitions** (`<ViewTransition>`,
  `startViewTransition`, `view-transition-name`): they picture the whole old and new page,
  and while one runs the header and tab bar take no taps. Quick tabbing got stuck and Safari ran
  out of memory (fixed 2026-12-02). A tab or a link opens the page at the top; Back and Forward
  (and a reload) bring a list page back to where it was (`useScrollRestoration`).
- **Leaving is instant**, so focus goes back without a wait and fast keys are never held up. Only
  toasts, which never hold focus, fade out (`animate-toast-out`; inert and unannounced meanwhile).
- A flashcard slides in **only after a grade**; the first one, and one picked by hand, just appear.
- **Content over a placeholder:** put `reveal-content` on the slot, only if its placeholder was on
  screen when the page opened (`useReveal`, `src/hooks/useReveal.ts`); cached content just appears.
  No staggered entrances or hover lifts on cards (Bookmarks and Vocabulary had them until phase 2
  of `tabs-polish-plan.md`).
  The card's content fades and its surface stays solid: fading the navy hero itself would flash
  the light page through it.
- **Keep the place** of anything that arrives later (header pills, the recap, unknown Today rows).
  A placeholder never shows a value.
- **On change, from code:** `playOnce(el, keyframes, options)` from `src/lib/motion.ts` (Web
  Animations API) with `POP_IN` or `BUMP`. It does nothing under reduced motion or in jsdom.
  Examples: the goal ring's check when the goal is met, the header flame when the streak grows,
  the kudos heart.
- **Numbers:** `useCountUp(value)` (`src/hooks/useCountUp.ts`) counts to each new value. The first
  value shows as is. Keep the real value in the accessible name.
- Play "it happened" moments only when they happen while the page is open, or the first time
  they're seen (remember that per user in `localStorage`, like `dictalearn:streak-seen:<user>`).
  Never replay them on every visit.
- Hover on cards changes the border (`hover:border-primary-500/40`), not a big lift. Color
  changes use `transition-colors`.
- Celebrations use `ConfettiBurst`, which renders nothing under reduced motion. Always pair it
  with a toast so nothing is lost.

## 7. Accessibility

- Real `<button>` / `<a>` elements with accessible names that carry the information; icons are
  `aria-hidden`.
- Popovers and disclosures: `aria-expanded` / `aria-controls`; open on hover, focus and tap;
  Escape and a tap outside close them. A phone tap fires `mouseenter` and then `click`, so hover
  must open a *temporary* state and click must *pin* it (see `StreakPill`, `WeeklyTrack`); a
  plain click toggle closes what the tap just opened.
- Touch screens: hide keyboard-only hints with `pointer-coarse:hidden` (and say "Tap" there).
  Every page must work from 320px wide with no sideways scrolling.
- **Touch targets: at least 40×40.** A small control gets `tap` (globals.css): an invisible target
  that size on touch screens, drawing unchanged. It must not clip its overflow (truncate a label
  inside it, not on it), and neighbours' targets must not overlap: leave 40px pitch, or cap a row
  of columns with `[--tap-max:calc(100cqi/N)]` on an `@container` row. Where controls are
  stacked with no gap (menu rows), make the rows themselves 40px on touch (`pointer-coarse:py-2.5`).
  A native field (`input`, `select`) or a checkbox can't carry `tap`: give a field
  `pointer-coarse:h-10`, and wrap a checkbox in a `<label>` with touch-only padding cancelled by
  negative margins (`VocabularyCard`), so nothing moves. Rows of buttons that wrap get
  `pointer-coarse:gap-y-3`.
- **Phone layouts:** a row of equal cards can become a swipe row (scroll-snap, cards 85% wide so
  the next one peeks in, bleeding to the screen's edges; a named, focusable region while it
  scrolls: `performanceRow.ts`). Secondary detail can start closed on a phone behind a button
  with `aria-expanded` (Needs attention's example).
- Lists of ranked items are `<ol>`; tabs use `role="tablist"` / `tab` / `tabpanel`.
- Contrast: `text-muted` only on `white` / `surface` / `page`. On `hero`, use white or light slate.

## Anti-patterns (don't)

- Frosted glass: `bg-white/40`, `border-white/60`, `backdrop-blur-xl` cards, blurred
  background blobs. Phase 8 removed it from the Dashboard, My Learning, Vocabulary, Bookmarks
  and History (since removed: `tabs-polish-plan.md` 4a); `app-audit-followups-plan.md` removed the
  last of it (the report's AI card, the practice page's status cards, the landing page's cards).
  **One exception, on purpose:** the signed-out landing page (`src/app/page.tsx`) keeps two blurred
  colour blobs behind the page (in a clipped layer of their own, `primary-300` and `listen`) and its
  hero, link box and feature cards rise in on load (not under reduced motion). The owner chose that
  look for the page new visitors see (2026-12-07). Its cards are still solid white cards; don't
  copy the blobs or the entrance anywhere else.
- Raw colors on light surfaces: `text-slate-500`, `bg-indigo-50`, `#f4f7ff`. Use the tokens.
- `dark:` variants. There is no dark theme yet; don't half-build one.
- Staggered entrance animations on lists, or `hover:-translate-y-1` lifts on dense grids.
- Endless decorative loops (glows, breathing, flickering). The old "today" ember and header-flame
  flicker were removed for this reason. `animate-pulse` is for loading placeholders only.
- Fake data: zeros for unavailable metrics, XP in Learning performance, praise or advice in
  diagnostics copy.
