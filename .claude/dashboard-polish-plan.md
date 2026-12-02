# Dashboard polish plan: smoother and more modern

Status: **approved 2026-12-01 (§11). All six phases (A–F) built 2026-12-01/02 (§3–§8, results below each); dark mode later (§9).** Builds on `dashboard-redesign-plan.md` (D1–D16) and keeps its rules: data honesty (§6.8), one home per task (D13), one amber action (D15). Item numbers are those of the review of 2026-12-01; 26 and 27 were found while planning.

## 1. Baseline (measured on `48eb9bf`)

Headless Edge, production build, every card filled with sample data. Load numbers use simulated delays (sign-in 220 ms, APIs 300–900 ms), so they are for comparing before and after, not live numbers.

| Measure | Now | Target |
|---|---|---|
| Layout shift while loading, 1440 / 390 | 0.339 / 0.810 | ≤ 0.10 / ≤ 0.10 |
| "Loading…" text screen | about 420 ms | never |
| Text pieces ≤ 12px / below 12px (of 232) | 205 / 62 | ≤ 80 / 0 |
| Lowest contrast of grey text on light surfaces | 3.89:1 | ≥ 4.5:1 |
| Buttons with a pointer cursor | 0 of 39 | all enabled ones |
| Phone header / page height (390px) | 103px / 4,725px | 56px / ≤ 3,600px |
| Phone controls smaller than 32px | 28 | 0 |
| Header stays while scrolling | not on My Learning, Bookmarks, History | every page |

## 2. Order

Each phase is one commit and can ship alone. The shared header (E) now comes **before** the phone work (F), because the bottom tab bar lives in it.

| Phase | Items | Size | Risk |
|---|---|---|---|
| **A. Loading** | 1, 2, 3, 4, 9 | M | Medium (touches sign-in) |
| **B. Feedback and contrast** | 5, 6, 7, 8, 12, 26, 27 | M | Low |
| **C. Text and headings** | 11, 13, 14 | M | Low, wide |
| **D. Cards** | 15–21 | M–L | Low |
| **E. Shared header and page transitions** | 10 | M–L | **Highest** |
| **F. Phone** | 22, 23, 24 | M | Medium |
| G. Dark mode | 25 | L | Not scheduled (§9) |

## 3. Phase A: loading

**A1. Show the page as soon as the stored session is known (2).** `src/context/auth.tsx`
- `onAuthStateChange` also sets `loading` to false. Its first event carries the stored session, after any token refresh. In the measured run the data requests started 250 ms before the page stopped saying "Loading…".
- `getUser()` stays as the check. Same user id: keep the same object. Rejected session: sign out. **Network error: keep the user.** Today a network error looks like being signed out.
- Safe because the server decides: all 13 endpoints the Dashboard reads call `getUser()` themselves (checked). A revoked session can show an empty shell for one round trip, never data.
- Tests: new `auth-loading.test.tsx` (stored session; none; rejected; network error; different account). `auth-shadowing-cache.test.tsx` must pass unchanged.

**A2. Placeholders with the real shape and size (1).** New `src/components/Skeleton.tsx` (one block) and `src/app/dashboard/components/DashboardSkeleton.tsx`, used by the sign-in wait, the `Suspense` fallback and each card slot, so the prerendered HTML already has the layout. Keep today's `aria-label`s (tests use them).

| Card | Now | Real 390 / 768 / 1024 / 1440 |
|---|---|---|
| Hero | 148 | 639 / 644 / 363 / 363 |
| Continue | 180 | 640 / 401 / 429 / 401 |
| League | 320 | 550 / 530 / fills its slot |
| Deck (whole card) | 170 for the card area, under the real heading | 569 / 443 / 481 / 291 |
| Performance | 168 | 626 / 302 / 302 / 283 |
| Needs attention | one line | 793 / 671 / 671 / 385 |
| Achievements | 260 | 408 / 294 / row height |

- Use the same layout classes as the real card, not fixed pixel heights, so later phases don't break the match.
- Inside the hero: `TodayPlan` keeps three lines while a source is pending (known rows first, then blank lines); the level bar keeps 41px while XP is pending. Nothing unknown is shown as zero or done. A day with fewer tasks settles once, by at most about 80px.
- A guest sees placeholders, then the sign-in card (today: text, then the card).

**A3. Late arrivals don't push (3).**
- Header: while loading, reserve New video, the streak pill (86×30), the XP pill from `xl` (158×30) and the avatar (36×36).
- Weekly recap: new `recapExpected(userId, now)` in `celebrations.ts` reads the remembered week **without claiming it**. If this week's recap may still show, reserve its line (50px, 66px on a phone) until XP answers.

**A4. Fade in over the placeholder (4).** `.animate-content-in`: opacity only, 180 ms. Used only where a placeholder was really on screen, so cached visits don't flicker.

**A5. Needs attention (9).** Keep the panel's height while an example loads (today it goes 277 → 158 → 258px), replace "Loading…" with a placeholder, and prefetch a type's example on hover or focus. *Changed from the review:* not the old example under the new heading, which would be wrong for a moment.

**Results (2026-12-01, same delays as §1).** Layout shift 0.339 → **0.000** (1440) and 0.810 → **0.000** (390), also 0.000 at 768 and 1024 and 0.0003 at 1920, with and without the recap, with motion on and reduced. The layout is in the first HTML; "Loading…" never shows. Unusual learners settle once: nothing to resume 0.102 (1440), week request failing 0.126 (390), new learner 0.111 (390), guest 0.096 (390), goal met with no tasks 0.015. Cached return to the Dashboard: no placeholder, no fade.

As built:
- `reveal-content` fades the card's **content**, not the card: fading the navy hero itself flashed the light page through it.
- Signed out is still decided by the server check, so a guest never sees a premature sign-in card; only a *known* stored session skips the wait.
- A rejected session is a 4xx other than 408/429. Anything else (offline, 5xx, rate limit) keeps the stored user.
- `HERO_SURFACE_STYLE` moved to `heroSurface.ts` (the placeholder needs it too).
- The weekly recap claims its week before paint (`useLayoutEffect`), so it takes its place without a gap.
- Not reserved: the second line of wrapped text at 320px, "+N more" counts that depend on the data.

## 4. Phase B: feedback and contrast

- **B1. Buttons (7).** `globals.css` base layer: `cursor: pointer` on enabled buttons, tabs, radios and summaries (Tailwind 4 removed it). `.press`: scale to 0.98 for 120 ms, on primary and secondary buttons, Today rows, chips and tiles.
- **B2. Overlays (5).** `.animate-pop-in` (fade + scale from 0.97, 160 ms): day details, streak popover, account menu. `.animate-dialog-in` (fade + 8px, 200 ms): `ModalDialog`, `AuthModal`, `ConfirmDialog`. Toasts slide in (200 ms) and fade out (160 ms). Popovers and dialogs close at once, so focus returns without a wait. The account menu also moves to the colour tokens.
- **B3. Sliding tab (6).** One decorative `SlidingThumb` behind the existing buttons; roles and keys unchanged. Segments become equal width (`ReviewModeToggle` isn't today). 200 ms.
- **B4. Next flashcard (8).** The next card slides in (16px, 200 ms). **No exit animation**, so grading fast with 1–4 is never delayed. Not on first load.
- **B5. Contrast (12).** `--color-muted` `#6f7891` → `#5f6880`: at least 4.91:1 on white, page, surface and primary-50. This is app-wide. Kudos count in `muted` (the heart keeps its colour; the count is 3.14:1 today).
- **B6. Hero labels (27, new).** Future weekday names and "—" on navy are 3.27:1 and 2.05:1 → `slate-400` (5.91:1).
- **B7. Sticky header (26, new bug).** My Learning, Bookmarks and History wrap the page in `overflow-hidden`, so the header scrolls away. Use `overflow-x-clip`; the results page has the same wrapper.

**Results (2026-12-01).** Checked in Edge with motion on and reduced. Enabled buttons with the arrow cursor: 39 → **0**. Text below 4.5:1 on the Dashboard (hero judged against its lightest part): **none**. The header stays on all six pages (My Learning, Bookmarks, History and the report page fixed). Popovers, the account menu, dialogs and toasts animate in; with reduced motion nothing does. Dialogs close at once with focus back. Both thumbs sit exactly on their segment (0px off). Four cards graded by key in about 0.55 s, all four saved. Layout shift while loading still 0.000. No sideways scroll from 320 to 1920px.

As built:
- `press` replaces `transition-colors` (it includes it) rather than adding to it; two transition classes on one element don't combine.
- A toast that is fading out is `inert`, unannounced and no longer matched by `data-testid="toast"`; under reduced motion it goes at once.
- The sliding card also applies to `/vocabulary/review` (same component). Picking a card from "Up next" doesn't slide it.
- *Added:* error text in the profile dialog was `danger` (3.29:1) → `red-700`. `danger` is now documented as not for text.
- Tests: `dashboard-feedback.test.tsx`, including the contrast of the `muted` token and that no page wrapper stops the header from sticking.

## 5. Phase C: text and headings

- **C1. Sizes (11).** No text below 12px (22 classes today). Sentences go from `text-xs` to `text-sm`: Continue meta, deck line, league zone line, metric notes, diagnostics text. Micro-labels stay 12px. XP under a day gets a compact form (`+1.2k`) so 12px fits seven columns at 320px. Header tabs: `text-sm` from `xl` if it fits with the XP pill at 1280px (measure), else they stay as they are.
- **C2. One heading (13).** New `CardHeading` (16px bold, 32px icon tile, optional sub-line and action): Continue, League, Review deck, Learning performance, Needs attention, Achievements. The hero keeps its own labels. Heading text and levels don't change.
- **C3. Monospace for numbers only (14).** Phrases use the sans font with `tabular-nums`: week count, XP to next level, league reset, "Card 1 of 12", tier names, footer.

**Results (2026-12-01).** Text pieces at 12px or below, 1440px: 205 of 232 → **76 of 238**; below 12px: 62 → **0** (also in popovers, dialogs, the flipped card and the grade buttons). No text below 4.5:1 in any of those states. League names cut off at 1024px: 4 → **0**. Header tabs are 14px from 1280px, and fit there with a 128-day streak and 12,340 XP. Placeholders re-matched: exact from 768px up (hero within 1px); layout shift while loading still 0.000. No sideways scroll from 320 to 1920px. The phone page is about 70px taller than the baseline (4,725 → 4,799px); phase F shortens it.

As built:
- `CardHeading` in six cards. The league's reset time, the tier count and "Tracked since" moved to the line under the title, so headings don't wrap in narrow cards.
- Mono numbers beside 14px text are 13px: JetBrains Mono looks larger.
- A league row's "XP" is for screen readers only where the list is narrower than 19.5rem (phones under 390px, and the 1024px layout), because the name needs the room.
- The weekly count now fits beside its heading from 390px; below that it still takes its own line.
- Still 12px on purpose: micro-labels, badges, the Fill the gap / Meaning switch and "Start review" (larger, they wrap on a 375px phone).
- Not changed: `/leaderboard` keeps its own page headings (it does get the larger rows).

## 6. Phase D: cards

- **D1. Learning performance (15, 20).** Three cards of one height. Accuracy and Pronunciation: the number beside an 88px ring. Active practice: a 96px 7-day chart with day initials and minutes above each bar. *Changed from the review:* visible labels, not a tooltip, so touch works and there are no 7 extra Tab stops. The video counts move under the section heading. Same numbers, no trends or praise.
- **D2. Hero on wide screens (15, 21).** Remove `max-w-3xl` from the track and level so they fill the column. *Changed from the review:* the page is not narrowed, since that width is shared by every page. The practice bar is amber until the goal is met, then teal (8.1:1; purple is 3.0:1).
- **D3. Continue (17).** "Round 2" once (the progress panel). Shade only the bottom of the thumbnail. Larger image with fallback: YouTube answers a missing size with a 120px image rather than an error, so check `naturalWidth` on load. Fade in on load.
- **D4. Needs attention (16).** "Review … mistakes" becomes a secondary button.
- **D5. Achievements (15, 18).** Tiles fill the card; 48px tier-coloured medals; locked ones dashed with a lock; no green dot. Order, names and progress unchanged.
- **D6. League rows (19).** Every row has the same left border width (transparent outside a zone) and kudos padding, which fixes the 3px offset. Medals for 1–3; initials tinted from the name. Still no photos.

**Results (2026-12-01).** Learning performance: accuracy and pronunciation beside rings (79% and 82.4% measured on screen), active practice over a 96px chart with each day's minutes and weekday; the video counts beside the section heading. The hero's track and level fill the column at 1920px; the practice bar is amber until the goal is met. Continue: "Round 2" once; the 1280px thumbnail, falling back to the 480px one after YouTube's 120px placeholder or an error (all four cases checked in the browser), fading in, shaded only behind the mode badge. Needs attention's button is secondary. Achievements: tier-colored medals, dashed and locked ones, tiles filling the card. League: medals for the top three, tinted initials, every row on the same 4px left edge. Placeholders re-matched (exact from 768px up); layout shift while loading still 0.000. No text below 12px or below 4.5:1 in any state checked; the 12px count rose 76 → 91 (the chart's labels, the podium numbers). Phase B's checks all still pass. Page height: 1440px 2,203 → 2,222; phone 4,799 → 4,879 (phase F shortens it).

As built:
- The rings use `pathLength="100"`, so one class (`animate-gauge-fill`) serves any size; smaller in a narrow card (container query). No ring without a value. (Since 2026-12-02 bars and rings no longer fill from empty when they appear, only slide on a change; see the fix notes under phase E.)
- Medal colors are four new tokens (`bronze`, `silver`, `gold`, `diamond`), also used for the podium and the initials' tints. The achievement dialog shows the same medal.
- The round is still named in the Continue line when the progress panel can't show it (no required sentence count).
- The wider left edge on every league row truncates one long generated name at 320 and 360px (with an ellipsis, as designed).
- `/leaderboard` gets the same rows.

## 7. Phase E: shared header and page transitions (10)

- New `src/components/AppChrome.tsx` in the root layout: shows `AppHeader` by pathname on the 7 signed-in routes; the 9 page-level `<AppHeader>` go. **No files move**, because tests and code import 101 distinct `@/app/...` paths.
- Page wrappers change `min-h-screen` → `flex-1`. Vocabulary's fixed height becomes `calc(100dvh − header)`; check it first, it is the fragile one.
- The active tab's background slides between tabs (200 ms).
- `PageTransition`: cross-fade of the page content, 180 ms; the header stays still; off under reduced motion. Use React's `ViewTransition` **through a wrapper with a plain fallback**: Next's bundled React has it, but the installed React 19.2.4 (used by Jest) does not, so a direct import would break every page test.
- *Dropped:* the thumbnail morph. The practice page shows a YouTube player, so there is no matching image.
- Check: back/forward keeps the scroll position; the practice pages are unaffected; unsent practice data is still flushed on leaving a page.

**Results (2026-12-02).** One header, rendered by the root layout (`AppChrome`) and kept as the same element across page changes; in the server's HTML from the first paint. The 9 page-level headers are gone. All 7 pages at 1440, 1024 and 390px lay out exactly as before (header, main, footer, page height, Vocabulary's 632px list: 21 of 21 identical). A tab click cross-fades the page in 180 ms (old `pageOut`, new `pageIn`; the header doesn't animate) and the tab background slides in about 200 ms; it sits within half a pixel of the current tab at every width from 320 to 1920px, including the sideways-scrolling phone tabs. A new page starts at the top under the header; Back returns to the previous scroll position. The practice page has no shared header, and it comes back on the way out. Under reduced motion nothing animates. Layout shift while loading still 0.000; phase B's checks still pass.

As built:
- **Back and Forward don't fade**: Next doesn't run browser history navigation as an animated transition. They swap at once and keep the scroll position.
- **Vocabulary**: not `calc(100dvh − header)`: its root carries `data-fit-viewport`, and `body:has([data-fit-viewport])` takes the screen's height from lg, so the page fills whatever the header leaves without knowing its height.
- **The tab background is not a view transition**: as a separate layer it would either hide behind the header's snapshot or cover its own label. The header persists, so a measured element moved with a CSS transition does it, in every browser; the header's layer in a view transition is live, so the slide shows during the cross-fade.
- **`PageTransition` sits in each page**, not the layout (a layout persists, so its content never enters or leaves). It reads `ViewTransition` from React's module: Next's bundled React has it; the React installed for Jest doesn't, and there the page renders as is.
- Unsent practice data: `NavigationFlushObserver` is unchanged (it watches the pathname in Providers) and its tests pass.
- Tests: `app-chrome.test.tsx` (which pages get the header, one header in the layout, no page sizing that adds the screen's height, the sliding background). The My Learning test now checks the layout's tab instead of a header drawn by the page; the old sticky-header check moved there.

**Fix (2026-12-02): no view transitions.** Reported: tapping between tabs quickly on a phone got stuck, then Safari showed "A problem repeatedly occurred"; the same on a computer. Cause: each page change was a view transition that pictured the whole old and new page (over 4,000px tall on a phone), and while it ran the browser didn't give taps to the header or the tab bar (their own named layers). On the build then deployed, with a 4x slower CPU, 24 quick taps never reached the last tab within 20 s. Now `PageTransition` is a plain `<div data-page>` whose content fades in (`animate-page-in`, opacity, 180 ms; the first page of a visit doesn't); the header and tab bar have no `view-transition-name`; globals.css has no `::view-transition` rules. Same test: all 24 taps land, it settles 68 ms after the last tap, one page change takes 91–196 ms (was 180–446), and no view transition starts. Vocabulary's `data-fit-viewport` moved to that div (`<PageTransition fitViewport>`), and `body:has(> …)` checks only the body's own children. Safari itself couldn't be run here.

**Change (2026-12-02): bars and rings don't refill on every tab change.** Every progress bar, chart bar and ring filled from empty whenever its page appeared, so on each tab change. Measured on a phone (4x slower CPU), going back to the Dashboard: 31–42 layout passes instead of 5–7, and about 1,030 ms of main-thread work instead of about 565 ms; to My Learning, about 590–790 ms instead of about 430 ms. They now show their value as they appear and slide only when it changes on screen (the same classes, transition only). The page fade stays.

**Change (2026-12-02): tabs open a page at the top.** `useScrollRestoration` brings the position back only after Back/Forward (a `popstate`, or a document opened by Back/Forward) or a reload; a tab or link opens the page at the top. It still saves the position while scrolling.

## 8. Phase F: phone

- **F1. Bottom tab bar (22).** `MobileTabBar` below `md` on the signed-in pages: Dashboard, My Learning, Vocabulary, History, **More** (Bookmarks, Leaderboard). The header becomes one 56px row. Safe-area padding; toasts and page end sit above the bar. The practice pages keep their own layout.
- **F2. Shorter page (23).** Performance cards in a swipe row with a visible peek (scroll-snap, no script). Mistake types as an accordion with one open. Achievements in three columns where they fit.
- **F3. Tap areas (24).** At least 40px on touch screens, by enlarging the hit area and not the drawing. Neighbouring areas must not overlap.

**Results (2026-12-02).** Measured with touch emulated (`pointer: coarse`). Dashboard at 390px: header 103 → **57px**; page 4,949 → **4,178px** (320px: 5,203 → 4,438); controls with a touch target under 40px 37 → **0** (320px: 36 → 3, the week's day markers, capped at their 34px column so neighbours don't overlap); overlapping targets 0. The Leaderboard page, which shares the league rows, went from 20 to 0. The bottom bar: 57px, labels fit from 320px, More opens above it (44px rows) and closes on a page change, Escape or a tap elsewhere; it stays put (its own layer) while the page cross-fades. Every page ends above the bar; a toast sits 24px above it. The swipe row: cards 304px at 390px with the next one peeking, all three one height, ending flush at the page edge; a focusable, named region only while it scrolls. Needs attention on a phone: 852 → 528px with the example closed, 862px when a type is picked. Achievements: three columns from an 18rem card (390px phones; two at 320px). From 768px nothing changed: the 14 desktop and laptop layouts are identical to phase E, the bar is hidden and the body has no padding. Placeholders re-matched (390px exact except the deck's existing 16px); layout shift while loading still 0.000. Phases B and E's checks still pass.

As built:
- **Short of the ≤ 3,600px target** (§1): 4,178px. What's left is mostly content: the hero (629px), Continue (704px), the deck (588px), the league (495px). Further options, not built: Continue's thumbnail beside its title on a phone, the league card's rows collapsed to your own, the deck's "Up next" behind a button.
- **The example closes on phones only** (below `md`), not in every narrow card: tablets and small laptops (768, 1024px), whose diagnostics card is also single-column, keep it open as before. It opens below the list when a type is picked rather than under the type itself (that would need the panel twice in the page, or reordering a list by CSS).
- **Safe area:** the bar pads `env(safe-area-inset-bottom)`, which is only non-zero with `viewport-fit=cover`. That isn't set: it would also put the header and page edges under a phone's notch in landscape on every page. Until then iOS keeps its home indicator over the bar's bottom edge, as for any fixed bar.
- The tabs are sized by their labels (`flex-auto`), so "My Learning" fits at 320px.
- The `tap` class is in the components layer, so a positioning utility on the same element still wins; word chips now truncate inside the button.
- Other pages' own small controls: done as a follow-up (below).

**Follow-up: touch targets on the other pages (2026-12-02).** Audited with real data for each page (the earlier audit saw Bookmarks and History only in their error state) and in their tapped states: My Learning (and a filter chosen), Vocabulary (a word selected; the details open), History (cards opened, sessions shown; signed out), Bookmarks. Controls under 40px at 390px: My Learning 13 → 0, Vocabulary 26 → 0 (28 → 0 with a word selected, 5 → 0 with the details open), History 21 → 0 (with its cards opened: 42 controls, none small), Bookmarks 18 → 0; the same at 320px. No overlapping targets; Vocabulary's play and select buttons sit on the card's whole-card "Open details" button and win the tap where they are (existing pattern, now checked as such). By mouse nothing changed: the 15 comparable layouts are identical to phase F, and clicking just above a checkbox still opens the word's details; by touch the same tap ticks it. Also: the Sign in and Retry buttons on every signed-in page.
  - `tap` on buttons and links; a date field or dropdown is 40px tall on touch (`pointer-coarse:h-10`: a field can't carry an invisible target); the vocabulary checkbox sits in a label with touch-only padding cancelled by negative margins, more of it above than below so the play button keeps its own room.
  - Drawn differently on touch only: History's wrapped button rows get 4px more between rows, Bookmarks' "Jump to this spot" 8px more above it.
  - Not checked: the report page (`/results`), whose test data would be a full round report.
  - Tests: `touch-targets.test.tsx`.
- Tests: `phone.test.tsx` (the bar, More, the page ending above it, `tap`, the swipe row's region, the example on demand, the achievement columns). Header tests now look inside the header (jsdom has no CSS, so the bar's tabs are there too); type-button queries in two tests are anchored (`/^Missing word/`), as the example's button also names the type.

## 9. Not in this plan

- **Dark mode (25):** 412 fixed-colour classes in 72 files. Worth its own plan after phase C.
- Glass blur, staggered entrances, hover lifts, endless loops: banned by the design guide, and they would make it feel slower.

## 10. Every phase

1. `npm run lint`, `npm run build`, `npm test`. A test changes only where this plan changes the behaviour.
2. Browser: 320, 390, 768, 1024, 1280, 1440, 1920px; no sideways scroll; reduced motion shows no movement; keyboard and focus return.
3. Before/after numbers for the rows of §1 the phase touches, with screenshots.
4. Docs in the same commit: design guide §6 (new motion classes; "a new card simply appears" → B4; the rule on tabs below `lg` → F1), `frontend-ui.instructions.md`, and this file's status.

Rollback: revert that phase's commit. No phase needs a migration, an API change or a new dependency.

## 11. Decisions

| # | Question | Decision (2026-12-01) |
|---|---|---|
| P1 | Include E (shared header)? It carries the most risk. | **Yes**, after D |
| P2 | Bottom bar tabs | **Dashboard, My Learning, Vocabulary, History, More** (Bookmarks, Leaderboard) |
| P3 | Dark mode | **Later**, separate plan |
