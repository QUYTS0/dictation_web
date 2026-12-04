# Other tabs polish plan: My Learning, Vocabulary, History, Bookmarks, Leaderboard

Status: **approved 2026-12-02 (§11); phases 1–3 built 2026-12-02 (results below each). Phase 4 rewritten 2026-12-03 (History goes); 4a and 4b built 2026-12-03; phase 5 built 2026-12-03; phase 6 built 2026-12-04 (the plan is done).** Brings the five other tabs up to the Dashboard's polish (`dashboard-polish-plan.md`, phases A–F) and keeps its rules: data honesty, one home per task, no text below 12px, monospace for numbers only, placeholders with the real shape, the design guide's motion rules. Decided on 2026-12-02: **My Learning owns the videos**; **My Learning shows compact rows on phones.** On 2026-12-03: **History goes**; its mistakes become a page opened from the Dashboard, and each video's history lives in My Learning.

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
| **4a. Mistakes page** | History's mistakes as their own page, opened from the Dashboard; History leaves the header and bar | L | **Highest** (navigation) |
| **4b. Video history** | each video's rounds, mistakes and sittings, from My Learning (the report page) | M | Medium |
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

## 6. Phase 4: History goes; Mistakes and each video's history take its place

*Rewritten 2026-12-03 (§11, T1 and T3–T4).* History did two jobs nothing else did: **the full list of your mistakes** (every video, filterable) and **each video's past rounds and sittings**. Its video list and its two totals repeat My Learning and the Dashboard. So History goes, and its two jobs move: the mistakes to a page of their own, opened from the Dashboard; each video's history to My Learning. Two commits.

### 4a. The Mistakes page, and History leaves the navigation (L, highest risk: navigation)

- **New `/mistakes`** (`src/app/mistakes/page.tsx`), built from History's Mistakes section: `PageHeading` "Mistakes" with a line saying what it is; the filters (video, mistake type, from, to), styled like the app's inputs, the date range one row on phones; the list, two columns of mistake cards from `lg` (full width like the other pages, not History's 896px). Placeholders and fade per phase 2.
- **Each mistake shows the wrong words**: the sentence with missing words marked and wrong words struck through, from the existing `wordDiff` (`src/lib/utils/text.ts`), instead of the whole sentence repeated in red. Mistake type badge and date per phase 1; the video's title links to the video.
- **The list is one component** (`src/components/mistakes/MistakeList.tsx`), so 4b shows the same list for one video.
- **Reached from the Dashboard only.** Needs attention's "Review N … mistakes" opens `/mistakes?errorType=…` (today `/history?errorType=…`), and its heading gets an "All mistakes" link. The page highlights the Dashboard tab (`TAB_ROUTES`), and has a "Dashboard" back link above its title.
- **History leaves the header and the phone's bar.** Both become **Dashboard, My Learning, Vocabulary, Bookmarks, Leaderboard**; the phone bar loses its More menu (five tabs fit from 320px, as five do today).
- **Old links keep working:** `/history` redirects to `/mistakes`, its query kept (`next.config.ts`, temporary 307, so it can change later). A report (`/results/…`) now highlights My Learning instead of History.
- **Removed:** `src/app/history/page.tsx`, `HistoryVideoCard`'s card (its round and session pieces move to 4b), the History tab, the More menu. The `/api/history/*` routes stay: 4a uses the mistakes one, 4b the rounds and sessions ones (§9 for the rest).

Check: the bar's five tabs fit at 320px with ≥ 40px targets; `/history` and `/history?errorType=missing_word` land on `/mistakes` with that filter; the Dashboard's links open the right type; the marks match `wordDiff` (missing, extra and wrong words, an empty answer); layout shift ≤ 0.02; no page links to `/history` any more.

**Results (2026-12-03).** `/mistakes`: the way back to the Dashboard, the title, the filters (labelled; video and type side by side from 640px, the two dates always one row, everything one row from 1024px, the count and "Clear filters" at its end), and the mistakes in one column, two from 1024px. Each mistake: the video's title (a link to that sentence, `?segment=`), the date, the type and the sentence number; the sentence with what was missed in a `<mark>`; the answer with the words that weren't in the sentence in a `<del>` ("nothing" for an empty answer). `markMistake` (`src/lib/utils/text.ts`) maps `wordDiff`'s comparison back onto the words as written. `/history` and `/history?errorType=missing_word` answer 307 to `/mistakes` with the query; the Dashboard's "Review … mistakes" opens Mistakes with that type picked. Header: Dashboard, My Learning, Vocabulary, Bookmarks, Leaderboard; a report marks My Learning, Mistakes marks the Dashboard. Checked in the browser (51 checks): no content past the screen's edge at 320–1440px (on every page, also the earlier phases'); fields 40px; touch areas of the way back and the video links reach past their edges; layout shift while loading at most 0.006 (Mistakes) and still 0 (Dashboard); no text below 12px or 4.5:1. The Dashboard lays out exactly as before at 390, 1024 and 1440px. *Changed while building:*
- **The phone bar says "League"**, not "Leaderboard": the five labels need 339px and a 320px phone has 312 (tighter letters only got to 323). With "League" they fit with a gap of at least 4px (tighter letters and no side padding below 360px); the header and the page still say Leaderboard.
- **"All N mistakes" sits on Needs attention's "Mistakes by type" line**, not in its heading: the heading's action already holds "Review … mistakes", and two links there would wrap on a phone. The total is the patterns' sum.
- **A card's title is cut inside its link** (`<span class="block truncate">`), and the grid's columns may be narrower than a card's longest line: at first a long title widened the phone's column past the screen (clipped, not scrolling, so the "no sideways scroll" check missed it; the check now looks at every element's right edge).
- **Below 360px the date fields have 8px padding and 12px text**, so a whole date shows.
- **`HistoryVideoCard` went in 4a**, with its page tests (`history-page`, `history-sessions`): only the History page used it. 4b brings back its sittings list (`SessionRow`, `SessionsSection`) from git history with new tests. `/api/history/videos` stays: the Mistakes page's video filter lists the most recently studied videos from it.

Tests: `mistakes-page.test.tsx` (marking; the page; `?errorType=`; the redirect; nothing links to `/history`), and the header, phone bar, chrome, Dashboard, touch-target, loading and type tests updated.

**Fix (2026-12-03): changing a filter warned "Cannot update a component (`Router`) while rendering a different component"** (reported on `/mistakes`, in development). `usePersistedViewState` (shared by Mistakes, My Learning and Bookmarks) called `router.replace` inside a `setState` updater; React may run an updater while rendering (twice in Strict Mode), so the router was updated during the page's render. Now `update` builds the next value from a ref (so two changes in one event both land), sets it, then writes sessionStorage and the URL itself, once per call. In a dev build, the same steps (type, video, date, Clear filters on Mistakes; three filters on My Learning; typing in Bookmarks' search) gave 3 of these errors with the old hook and 0 with the fix. Test: `usePersistedViewState.test.tsx` (two changes in one event in Strict Mode: the URL replaced once each, never while rendering).

### 4b. Each video's history in My Learning (M)

- **The report page becomes the video's history.** It already has the title and a picker for every round of the video. It gets, under the round's report: **"Mistakes in this video"** (the 4a list, filtered to the video, every round, with the type filter) and **"Study sessions in this round"** (History's sittings list, moved from `HistoryVideoCard` to `src/components/report/`).
- **My Learning links to it from every video with a round**, in progress too (today only after a completed round), as "History" beside Continue. Listening-only videos have no round: their listening progress stays on the card.
- **The report page gets phases 1–2's polish** (it's visited more now): `PageHeading`, `CardHeading` for its sections (today 12px uppercase), the palette, placeholders. It still counts as My Learning in the navigation (4a).
- **Videos removed from My Learning:** their mistakes stay on the Mistakes page, and adding the video again brings back its card and history (as the remove dialog already says). There is no list of removed videos any more (History had one).

Check: from every in-progress and completed card, "History" opens that video's report with all its rounds, its mistakes and the round's sittings; a listening-only card has no "History"; the report page passes phases 1–2's checks (text ≥ 12px, contrast, layout shift ≤ 0.02).

**Results (2026-12-03).** My Learning: "History" (was "Review report", only after a completed round) on every card with a round, opening that round's report; none on a never-practised or Listening-only card. The report page (`/results/…`): "← My Learning" above the video's title (the old "Library" button went to the Dashboard), "Round 2 · last practiced Tue, Dec 1", "Open video" and the round picker beside it; under the round's report, **Mistake breakdown**, **Study sessions** (`RoundSessions`: the round's sittings with their count, and the video's Listening-only ones apart, each list closed until opened; History's list, back from git history) and **Mistakes in this video** (`VideoMistakes`: the Mistakes page's list for one video, every round, its type filter, each mistake linking to its sentence), then the vocabulary. Its surface: `bg-page`, white cards with `CardHeading`s, no blurred blobs or glass; placeholders instead of "Loading…" (the report's holds about a screen, so the footer stays below). Checked in the browser at 320, 390, 768 and 1440px: all sections there, sittings open, mistakes link to their sentences, My Learning the current tab, nothing past the screen's edge (every page rechecked), no page errors; layout shift while loading 0.114 → **0** at 320–1440px; text below 12px 30 → **0** and below 4.5:1 2 → **0**. *Changed while building:*
- **The report's own components got phase 1's rules too** (they're on this page): 20 text sizes of 10–11px → 12px and 10 all-caps labels → sentence case in `RoundReportPanel`, `ShadowingSummaryView`, `AiAssessmentSection`, `RoundActions` and `AIFeedbackCard`. These are shared with the practice page's report views, which get the same sizes. The light report theme's `--green` and `--red` are now the palette's `success-ink` and `danger-ink` (the sentence chips were 3.7:1), and the chips' tint 15% → 10%.
- **A malformed answer from the server doesn't break the new sections** (found through the report tests' generic mock).

Tests: `video-history.test.tsx` (the video's mistakes and filter; the sittings, closed until opened; the page wiring), My Learning and LibraryCard tests ("History"), the report page tests (placeholder by its label), and the report page added to `tabs-type.test.tsx`.

## 7. Phase 5: Vocabulary

- **5a. The four tiles become a filter with counts.** They already are a filter (`aria-pressed`), but they look like statistics, and "Total words" filled purple looks like a highlight rather than "showing: all". A segmented control with `SlidingThumb`: All 12 · New 4 · Learning 2 · Due 6. Same filter values and URL/storage behaviour (§11, Q2).
- **5b. Shorter cards.** The pronunciation button sits beside the word instead of on its own line; the example sentence is one line on phones (two from `sm`); status badges in sentence case ("Due for review" → "Due"). Same content and actions; the card still opens the detail drawer.
- **5c. Keep the fit-to-screen layout** from `lg` (only the list scrolls); measure the list's height before and after.

Check: phone page with 12 words 3,192 → ≤ 2,400px; from `lg` the toolbar stays fixed and the list scrolls; selection, export and the drawer work as before.

**Results (2026-12-03).** The four tiles are one segmented control, "Show words": All · New · Learning · Due with their counts (`tabular-nums`, sans), the white background sliding to the chosen one (`SlidingThumb`, as on the Dashboard's league), each count under its label below `sm` so the four fit at 320px; same filter, `aria-pressed` and test ids. Cards: the play button beside the word, "Due for review" → "Due", the sentence one line on a phone and two from `sm`. Phone page with twelve words 3,202 → **2,381px** (a card 220 → 143px). *Changed while building:* the cards' gap is 16px on a phone (24px from `sm`); without it the page was 2,469px. From 1024px the page still fits the screen and only the list scrolls (629px, was 632). Checked at 320, 390, 768, 1024 and 1440px: segments whole, touch areas ≥ 40px, nothing past the screen's edge; layout shift while loading at most 0.006; no text below 12px or 4.5:1. Tests: `vocabulary-page.test.tsx` (the control and its counts; the card), `vocabulary-card.test.tsx` (one line on a phone).

## 8. Phase 6: Bookmarks and Leaderboard

- **6a. Bookmarks.** ~~The count goes in the title ("Bookmarks (6)") instead of a tile of its own~~ (done in phase 1); "Jump to this spot" becomes a secondary button with an icon; the note's image icon becomes a lucide icon; no divider line above the button.
- **6b. Leaderboard.** Section headings per phase 1; the Leagues list gets a tier-coloured disc per league (existing `bronze`, `silver`, `gold`, `diamond` tokens, plus two new ones for Platinum and Master); the All time "You" row matches the weekly rows.

Check: phone heights (Bookmarks ≤ 2,100px, Leaderboard unchanged ±50px); league colours ≥ 3:1 against the card for the discs.

**Results (2026-12-04).** Bookmarks: "Jump to this spot" is the design guide's secondary button with a play icon (text `primary-700`, 6:1 on its tint, rather than the guide's `primary-600` at 4.5:1, for 12px text); the note shows a lucide note icon (with "Note:" for screen readers) and "Add note" a plus, no emoji; no line above the button. Save and Cancel (editing a note) got touch areas. Leaderboard: each league in the Leagues list has a disc in its colour (`tier-disc`: the fill inside a rim of the same colour darkened, `color-mix` with black); new tokens `platinum` #9fdccb and `master` #c9adf5. The fills alone are 1.55–2.15:1 on the card, the rims **5.6–7.0:1**. The All time "You" row (when you're outside the top five) has your initials, how you appear and "(you)", like your row in the weekly list, and the same height as rows 4–5 (it was "You" alone, 12px shorter); the Dashboard's League card shares it (its All time tab). Phone heights at 390px: Bookmarks 2,232 → **2,014px**, Leaderboard 2,320 → **2,332px** (+12, the "You" row). *Changed while building:* on a phone the bookmark cards have 20px padding and a 16px gap (24px from `sm`), as on Vocabulary: the button alone left the page at 2,142px. Checked at 320, 390, 768, 1024 and 1440px: touch areas of the button, the note and Remove reach 40px without overlapping (20px below the note on touch screens); nothing past the screen's edge; layout shift while loading at most 0.001; no text below 12px or 4.5:1; the Dashboard lays out exactly as before. Tests: `bookmarks-card.test.tsx` (the button, the icons), `leaderboard.test.tsx` (the discs; the "You" row), `touch-targets.test.tsx`.

## 9. Not in this plan

- Removing the `/api/history/sessions` route (History's session-first list, unused after 4a) and its query: a separate cleanup. (`/api/history/videos` still feeds the Mistakes page's video filter.) Renaming the `/api/history/*` routes the Mistakes page and the report page still use.
- A list of videos removed from My Learning (History had one; §6, 4b).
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
| T1 | History and My Learning both list videos | **My Learning owns videos** (2026-12-02). *Then (2026-12-03):* **History goes**; its mistakes become a page linked from the Dashboard only, each video's history moves to My Learning |
| T2 | My Learning on phones | **Compact rows** (2026-12-02) |
| Q1 | History from `lg`: two columns (practice by day, mistakes) or one wide column? | ~~Two columns~~ (2026-12-02); no longer applies (T1) |
| Q2 | Vocabulary's four tiles: a filter with counts, or keep the tiles and only restyle them? | **Filter with counts** (2026-12-02) |
| T3 | Where the mistakes live; the phone bar | **A page opened from the Dashboard only** (no tab); bar and header: Dashboard, My Learning, Vocabulary, Bookmarks, Leaderboard, no More menu (2026-12-03) |
| T4 | My Learning keeps each video's reports and mistakes "like History" | Asked 2026-12-03. Proposed: **the report page becomes the video's history** (every round, the video's mistakes, the round's sittings), linked as "History" from every card with a round (§6, 4b) |
