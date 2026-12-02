# Other tabs polish plan: My Learning, Vocabulary, History, Bookmarks, Leaderboard

Status: **approved 2026-12-02 (§11); phases 1–3 built 2026-12-02 (results below each).** Brings the five other tabs up to the Dashboard's polish (`dashboard-polish-plan.md`, phases A–F) and keeps its rules: data honesty, one home per task, no text below 12px, monospace for numbers only, placeholders with the real shape, the design guide's motion rules. Decided on 2026-12-02: **My Learning owns the videos, and History becomes "what I practised"**; **My Learning shows compact rows on phones.**

The three fixes from 2026-12-02 (no view transitions, tabs open at the top, no bar refill) are committed as `4431866`; the baseline below includes them.

## 1. Baseline (measured on `4df9970` + those fixes)

Headless Edge, production build, sample data (4 videos, 12 words, 6 bookmarks, a league of 12, 8 mistakes), simulated API delays (300–900 ms). Load numbers are for comparing before and after, not live numbers.

| Measure | My Learning | Vocabulary | History | Bookmarks | Leaderboard | Target |
|---|---|---|---|---|---|---|
| Layout shift while loading, 390px | 0.114 | 0.093 | **0.419** | 0.114 | **0.945** | ≤ 0.02 (Dashboard: 0.000) |
| Layout shift while loading, 1440px | 0.017 | 0.063 | 0.112 | 0.005 | 0.151 | ≤ 0.02 |
| Text pieces below 12px | 12 | 16 | 23 | 1 | 3 | 0 |
| Phone page height (390px) | 2,133 | 3,192 | 3,556 | 2,266 | 2,227 | ≤ 1,300 / ≤ 2,400 / shorter / ≤ 2,100 / same |
| Content width at 1440px | 1,360 | 1,360 | 896 | 1,360 | 1,360 | 1,360 on every tab |
| "Loading…" text while signing in | yes | no (blank) | yes | yes | yes | never |

What moves while loading:
- **Leaderboard:** a blank 320px box, then the whole page drops 207px when the league arrives (the "Resets Mon 07:00" sentence and the real ladder).
- **History:** "Loading history…", then the video cards push Mistakes down 416px.
- **My Learning, Bookmarks:** the placeholder is shorter than the content, so the footer jumps off screen.
- **Vocabulary:** the toolbar moves 4px when the title arrives.

## 2. Order

Each phase is one commit and can ship alone. The shared phases come first, so the tab phases build on them.

| Phase | What | Size | Risk |
|---|---|---|---|
| **1. Shared basics** | headings, text sizes, dates, colours, monospace | M | Low, wide |
| **2. Loading without jumps** | placeholders with the real shape on all five tabs | M | Medium |
| **3. My Learning** | compact rows on phones, one row of filters | M | Low |
| **4. History** | practice by day + mistakes; video cards removed | L | **Highest** (changes what the page shows) |
| **5. Vocabulary** | filter with counts, shorter cards | M | Medium (the page that fits the screen) |
| **6. Bookmarks and Leaderboard** | small fixes, league colours | S | Low |

## 3. Phase 1: shared basics

- **1a. One page heading.** New `src/components/PageHeading.tsx`: title 24px (30px from `sm`), extra bold like the Dashboard's; optional count ("My Learning (4)"), sub-line in 14px muted, optional actions on the right. Used by the five tabs and their sign-in cards. Vocabulary keeps its status line as the visible title ("6 words are due"), in this style; the hidden `<h1>` stays. Fix **"1 word are due" → "1 word is due"** (bug).
- **1b. One section heading.** Move `CardHeading` from `src/app/dashboard/components/` to `src/components/` (Dashboard imports updated, nothing else changes there). Used for Leaderboard's This week / Leagues / All time / Your privacy and History's sections. No more 12px uppercase section titles on these tabs.
- **1c. Nothing below 12px.** Status and mode badges 10px → 12px; dates 11px → 12px; stat labels 10px uppercase → 12px sentence case ("Total words"); Vocabulary's filter-panel labels the same; Leaderboard's zone legend and "Updated hourly" 11px → 12px.
- **1d. Dates.** New `formatShortDate(iso)` in `src/lib/utils/time.ts`: "Mon, Dec 1", with the year only when it isn't this year (the Dashboard's `formatDayKey` style). Replaces every `toLocaleDateString()` on these tabs. Today "12/1/2026" reads as 12 January to a Vietnamese reader, and the format changes with the browser's language. Recent activity on cards uses the existing `formatLastActive` ("today", "yesterday", "3 days ago").
- **1e. Colours from the palette.** New `Badge` (`src/components/Badge.tsx`) with one tinted pair per tone: neutral `bg-surface text-muted`, in progress `bg-primary-50 text-primary-700`, completed `bg-success/10 text-success-ink`, due / legacy `bg-reward/15 text-reward-ink`, listening `bg-listen/10 text-listen`, errors `text-danger-ink`. *Changed while building:* the palette's `success`, `reward` and `danger` are 2.75, 1.92 and 3.29:1 as text on white (the design guide's own `text-success` chip was 2.5:1), so four tokens join the palette: `success-ink` #18766a, `reward-ink` #9a5a00, `danger-ink` #b3424a and `listen` #07699f, each at least 4.7:1 on white, `surface` and its own tint. The purple "Dictation" chip becomes `ModeBadge` (neutral, with the mode's icon). Destructive buttons keep `ConfirmDialog`'s red-600 (shared app-wide).
- **1f. Monospace for numbers only.** "12 in your group" and similar phrases go to the sans font with `tabular-nums`.

Check: text below 12px = 0 on all five tabs; no text below 4.5:1; the Dashboard unchanged (same layout numbers as now).

**Results (2026-12-02).** Text pieces below 12px: My Learning 12, Vocabulary 16, History 23, Bookmarks 1, Leaderboard 3 → **0 on every tab**, at 390, 1024 and 1440px. Text below 4.5:1 (3:1 for large text), checked on every visible text piece at 390 and 1440px: **none** on the five tabs or the Dashboard (a control run with the old colours and sizes reports both). One title style on all five tabs (`PageHeading`) and `CardHeading` on the Leaderboard's four sections and History's two; no all-caps labels, no monospace phrases; dates read "Tue, Dec 1" or "3 days ago"; "1 word is due" (the Dashboard's `vocabularyHeadline`). *Done early:* Bookmarks' count moved into the title (6a's first item), since `PageHeading` takes a count. The Dashboard and the report page lay out exactly as before at 390, 1024 and 1440px. Pages grew where sentences went from 12 to 14px and sections got headings: History +57px (1440) / +142px (390), Leaderboard +63 / +113px; Bookmarks −82px at 390 (no tile). Layout shift while loading unchanged (phase 2).

## 4. Phase 2: loading without jumps

- **2a. Placeholders with the real shape** (`Skeleton`, same layout classes as the real content, `aria-busy` + the existing `aria-label`s), used for the sign-in wait, the `Suspense` fallback and each list:
  - My Learning: 4 cards (phase 3: rows on phones) and the filter row.
  - Vocabulary: the status filter and 6 cards in the list (replaces "Loading vocabulary…").
  - History: day groups with session rows, and mistake rows (phase 4's layout).
  - Bookmarks: 4 cards.
  - Leaderboard: the heading with its reset line, 10 ladder rows, the Leagues and All time cards.
- **2b. Reserve what arrives late.** Leaderboard: the "Resets …" sentence always has its line (the time fills in). *Changed while building:* it moved into the league card's heading line ("12 in your group · Resets Mon 07:00", as on the Dashboard's league card), so the page's intro never changes. History: Mistakes no longer sits below a list of unknown length (phase 4). The footer stays below the fold while a list loads (placeholders at least the screen's height).
- **2c. Fade in over the placeholder** (`animate-content-in`, opacity only), only when a placeholder was on screen, so a cached return doesn't flicker (as on the Dashboard). This replaces Bookmarks' and Vocabulary's staggered slide-in and hover lift (`motion.div` / `motion.article`, banned by the design guide).

Check: layout shift ≤ 0.02 at 390 and 1440px on every tab, motion on and reduced; "Loading…" text never shows.

**Results (2026-12-02).** Layout shift while loading (same simulated delays as §1):

| | My Learning | Vocabulary | History | Bookmarks | Leaderboard |
|---|---|---|---|---|---|
| 390px | 0.114 → **0** | 0.090 → **0.005** | 0.408 → **0** | 0.114 → **0** | 0.945 → **0** |
| 1440px | 0.017 → **0** | 0.062 → **0.001** | 0.200 → **0.001** | 0.005 → **0.001** | 0.170 → **0** |

Also measured at 320, 768, 1024 and 1920px: at most 0.006, except My Learning at 1920px (0.012): six placeholder cards make two rows of four, the sample's four videos one, so the footer comes up once. In the browser at 390 and 1440px, every tab: no "Loading…" text in any frame; its placeholder shows, then is gone; the content is marked to fade in; a return by tab shows the content at once (no placeholder, no fade); a guest gets the sign-in card. How it's built: each tab has one shell (header, main, footer) for the first HTML (the `Suspense` fallback, which used to be "Loading…" without a footer), the sign-in wait (which used to be "Loading…", or nothing on Vocabulary and Bookmarks) and the data wait; the lists swap `*Skeleton` for content inside a `useReveal` slot. Shared: `SkeletonLine` and `CardHeadingSkeleton` (`src/components/Skeleton.tsx`, now also used by the Dashboard's placeholders) and `useReveal` (`src/hooks/useReveal.ts`, moved from the Dashboard page). The loaded pages lay out exactly as before (21 of 21 at 1440, 1024 and 390px), apart from the Leaderboard's intro losing its reset line (20px shorter at 390px). Placeholders for History's current video cards; phase 4 replaces them with its own. Tests: `tabs-loading.test.tsx`.

## 5. Phase 3: My Learning

- **3a. Compact rows below `sm` (640px).** Thumbnail 112×63px on the left (`mqdefault.jpg`, 320px, enough for that size), title (2 lines) on the right, then the status badge, the progress bar with "26/58 sentences", "Listened 72%" and the last activity, then Continue (and Review report when there is one). From `sm` the current grid of cards stays. Same data, links and order.
- **3b. Delete away from the title.** The trash icon moves to the end of the action row, as a quiet icon button. The confirm dialog stays.
- **3c. Filters in one row.** On phones the five filters stay one line and scroll sideways (snap, fading edge); from `sm` they fit as now.

Check: phone page with 4 videos 2,133 → ≤ 1,300px; tap targets still ≥ 40px; no sideways page scroll at 320px.

**Results (2026-12-02).** Phone page with four videos: 2,133 → **1,190px** at 390px (1,206 at 360, 1,296 at 320); the first card 470 → 185px. Below 640px each video is a row: a 112×63px thumbnail (YouTube's 320px image) beside the title (14px, two lines at most) and its badges; under both, the coverage and its bar, listening and the last activity (one line when they fit), and the actions. From 640px the card is as before (the 480px image). Remove moved to the end of the actions at every width, so the title row lost the button's extra 3px (1440px page 1,244 → 1,238). Filters: one line below 640px, scrolling sideways with the last one fading (at 639px all five fit); from 640px they wrap as before. Touch: every filter, Continue, Review report and Remove answers a tap just outside its drawn edge at 320–768px ("Review report" had no touch area before). No sideways page scroll from 320 to 1440px. Layout shift while loading 0 at 320, 390, 639, 640, 768, 1024 and 1440px (placeholder re-matched). Tests: `library-page.test.tsx` (phone layout).

## 6. Phase 4: History becomes "what I practised"

- **4a. Practice by day.** Replace "Videos you studied" with study sessions grouped by day, newest first, from the existing `/api/history/sessions` (no server change; 20 per page, "Show older"). Day header: "Today", "Yesterday", "Mon, Dec 1", with that day's estimated active time. Each session row: video title (links to the video), modes used (icons), estimated active time, sentences practised, latest accuracy (when there were dictation answers), and "Round 2 report" when the session belongs to a round. Listening-only sittings show the minutes listened.
- **4b. Summary line.** The two stat tiles become one line under the heading: "11h 27m practised · 3 videos completed" (same numbers, from the Dashboard summary).
- **4c. Mistakes show the wrong words.** Each mistake shows the sentence with missing words marked and wrong words struck through, from the existing `wordDiff` (`src/lib/utils/text.ts`), instead of the whole sentence repeated in red. Error type badge and date per phase 1. Filters keep their behaviour, styled like the app's inputs; on phones the date range is one row.
- **4d. Full width.** History moves from `narrow` (896px) to `wide` like the other tabs. From `lg`: two columns, practice by day on the left, mistakes on the right (§11, Q1). Below `lg`: one column, practice first.
- **What moves elsewhere:** the per-video cards and "Rounds and sessions". Videos live in My Learning (with Continue and Review report); every round of a video stays reachable from its report page (the round selector); videos no longer in the Library still appear here through their sessions. `HistoryVideoCard` and its tests are removed; the `/api/history/videos` routes stay for now (§9).

Check: every session in the sample appears once under the right local day (also around midnight and across a week); the report links open the right round; mistakes' marks match `wordDiff`; layout shift ≤ 0.02.

## 7. Phase 5: Vocabulary

- **5a. The four tiles become a filter with counts.** They already are a filter (`aria-pressed`), but they look like statistics, and "Total words" filled purple looks like a highlight rather than "showing: all". A segmented control with `SlidingThumb`: All 12 · New 4 · Learning 2 · Due 6. Same filter values and URL/storage behaviour (§11, Q2).
- **5b. Shorter cards.** The pronunciation button sits beside the word instead of on its own line; the example sentence is one line on phones (two from `sm`); status badges in sentence case ("Due for review" → "Due"). Same content and actions; the card still opens the detail drawer.
- **5c. Keep the fit-to-screen layout** from `lg` (only the list scrolls); measure the list's height before and after.

Check: phone page with 12 words 3,192 → ≤ 2,400px; from `lg` the toolbar stays fixed and the list scrolls; selection, export and the drawer work as before.

## 8. Phase 6: Bookmarks and Leaderboard

- **6a. Bookmarks.** ~~The count goes in the title ("Bookmarks (6)") instead of a tile of its own~~ (done in phase 1); "Jump to this spot" becomes a secondary button with an icon; the note's image icon becomes a lucide icon; no divider line above the button.
- **6b. Leaderboard.** Section headings per phase 1; the Leagues list gets a tier-coloured disc per league (existing `bronze`, `silver`, `gold`, `diamond` tokens, plus two new ones for Platinum and Master); the All time "You" row matches the weekly rows.

Check: phone heights (Bookmarks ≤ 2,100px, Leaderboard unchanged ±50px); league colours ≥ 3:1 against the card for the discs.

## 9. Not in this plan

- Removing the `/api/history/videos` routes and their queries once phase 4 has shipped (a separate cleanup; the report page's round list stays).
- Dark mode (still its own plan).
- Search or sorting on My Learning, new statistics, or any server change.

## 10. Every phase

1. `npm run lint`, `npm run build`, `npm test`. A test changes only where this plan changes the behaviour.
2. Browser: 320, 390, 768, 1024, 1280, 1440, 1920px; no sideways scroll; reduced motion shows no movement; keyboard and focus return; touch targets ≥ 40px (pointer: coarse).
3. Before/after numbers for the rows of §1 the phase touches, with screenshots. The Dashboard's numbers must not change.
4. Docs in the same commit: design guide (`PageHeading`, `CardHeading`'s new home, `formatShortDate`, the `listen` token), `frontend-ui.instructions.md`, and this file's status.

Rollback: revert that phase's commit. No phase needs a migration, an API change or a new dependency.

## 11. Decisions

| # | Question | Decision |
|---|---|---|
| T1 | History and My Learning both list videos | **My Learning owns videos; History = practice by day + mistakes** (2026-12-02) |
| T2 | My Learning on phones | **Compact rows** (2026-12-02) |
| Q1 | History from `lg`: two columns (practice by day, mistakes) or one wide column? | **Two columns** (2026-12-02) |
| Q2 | Vocabulary's four tiles: a filter with counts, or keep the tiles and only restyle them? | **Filter with counts** (2026-12-02) |
