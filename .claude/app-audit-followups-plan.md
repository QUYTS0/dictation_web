# App audit follow-ups: touch areas, housekeeping, landing page, a plan to split the practice page

Status: **approved 2026-12-07** (the four items below, chosen after the audit in §1); **phases 1–2 built 2026-12-07** (results below each). Phases are built one at a time; each is one commit. Keeps the rules of `dashboard-polish-plan.md`, `tabs-polish-plan.md` and `practice-page-polish-plan.md`: no text below 12px, text at least 4.5:1, no all-caps labels (micro-labels excepted, per `frontend-ui.instructions.md`), touch areas of at least 40px on touch screens, no frosted glass or hover lifts.

## 1. Audit (2026-12-07, `main` = af845bc)

Headless Edge, production build, the sample data of the earlier plans. 16 pages and states (landing, sign-in, the six tabs, the vocabulary review, a round's report, practice: ready, Watch & listen, Shadowing, the round menu, the round report dialog, the New round dialog) at 320, 390, 768 and 1440px.

Passes everywhere: no text below 12px; nothing below 4.5:1; nothing scrolls sideways; layout shift while loading 0–0.004; no page errors; no emoji. All caps: only micro-labels ("Studio", "Today", "Fill the gap"), which the guide allows.

Still wrong (Vocabulary's 16px checkboxes, first counted here, are fine: the tabs plan put a 40×40 label around each on touch screens):

| Where | What | Size now |
|---|---|---|
| Watch & listen, Shadowing | the coach hint's "Dismiss hint" | 12×12 |
| Vocabulary review | the back arrow | 18×18 |
| Report page | "Save vocabulary" | 93×16 |
| Report page, round report dialog | "Continue practice" | 36px tall |
| Round report dialog | "Back to practice", "Open script", "My Learning", "Full report", "Continue in Listening" | 34px tall |
| Round report dialog | "Practice again — new round" | 36px tall |
| Round report dialog | "Review sentence N" (one per sentence listed) | 26px tall |
| Round menu | "View round report", "Practice again — new round" | 36px tall |
| New round dialog | "Cancel", "Start new round" | 38px tall |
| Report page | the round picker | 38px tall |
| Every tab, 768px (tablet) | the top navigation's links | 36px tall |
| Landing | "Sign In" (20px tall), "Get Started" (36px), the Dictation / Listening switch (28px) | see phase 3 |

- **The landing page (`/`)** was in none of the plans. It still has the old style the guide bans (`bg-white/40 backdrop-blur-xl border-white/60`): 6 blurred see-through surfaces, cards that lift on hover. Signed-in visitors go straight to the Dashboard, so it's what new visitors see.
- **Glass elsewhere:** `StatusCard` (still used on the practice page) and the report's `AiAssessmentSection`.
- **Tests:** `transcriptPdf` passes alone but times out in every full `npm test` run, which CI runs.
- **Lint:** 3 warnings (0 errors). The tabs plan left `/api/history/sessions` unused (§9 there).
- **`page.tsx`** of the practice page is 2,453 lines.

## 2. Order

| Phase | What | Size | Risk |
|---|---|---|---|
| **1. Touch areas** | every control in §1's table (not the landing page's) at least 40px to touch | S | Low |
| **2. Housekeeping** | the flaky test, the two glass leftovers, the lint warnings, the unused route | S | Low |
| **3. Landing page** | the app's surfaces instead of glass; touch areas | M | Low |
| **4. A plan to split the practice page** | a written plan only; nothing moves | M (writing) | None |

## 3. Phase 1: touch areas

- Visual sizes stay where a 40px box would crowd the layout; the touch area grows with `.tap` (the 40px area on coarse pointers only), as in the earlier plans. Buttons that are already full buttons (dialogs, the round menu) grow to 40px tall on touch screens (`pointer-coarse:min-h-10`), so desktop keeps its sizes.
- The top navigation at 768px: 40px tall on touch screens.
- Check: §1's list at 320, 390 and 768px goes to 0 (landing aside); desktop sizes unchanged at 1440px; nothing overlaps (two touch areas never cover each other).

**Results (2026-12-07).**
- **Touch areas.** Every control in §1's table is now at least 40px to touch on a phone or tablet:
  - "Dismiss hint" on both practice tips: a 14px icon with a 40px touch area (it was a 12px icon, 12×12 to touch).
  - The review page's back arrow, "Save vocabulary", "Retry", "Review sentence N" and Shadowing's "Show feedback" and "Review sentence": a 40px touch area each, the same size to the eye.
  - Buttons that are already full buttons grow to 40px tall on touch screens only (`pointer-coarse:`): the round report dialog's and the report page's actions (`RoundActions`, `PracticeReportView`), the round menu's items, the New round dialog's buttons and its "Discard them and continue" box, the report page's round picker. Desktop keeps its sizes.
  - The top navigation on tablets: 40px tall on touch screens (36px). Its row scrolls sideways, which would cut an invisible touch area, so the links themselves grow.
  - "Saved" on the report's Save vocabulary button: a check icon instead of the ✅ emoji.
- **Found while checking, and fixed** (all existing problems):
  - **The status line ran under the Previous button** at 768–1023px in Dictation and Shadowing ("6 / 30 · Sentence accuracy 80% · 6/30 practiced"). The control bar's side columns couldn't shrink below their text. Now the line is cut off with "…" 12px before the buttons, and its full text is in a tooltip.
  - **The replay tip covered the open round menu**, hiding "Practice again — new round". The page header was `z-10` and the tips `z-40`; now the header is `z-40` and the tips `z-30`.
  - **Shadowing's first tip covered the panel's tabs** at 768px: it was fixed 80px above the screen's bottom. It points at Record and Evaluate, so it now sits just above the control bar (passed to the layout as `controlBarHint`).
  - **"Sentences" was cut off** ("Sentenc…") in Shadowing, which has a fourth tab, at 320px and in the desktop panel (1024–1440px); phase 6 of the practice plan only checked the three-tab modes. With four tabs they now share the width equally, the tabs have no side padding (their content is centred), and in a tab under 64px the name's letters are slightly tighter.
- **Checked:**
  - **Browser:** the whole-app audit (`allaudit`) at 320, 390, 768 and 1440px: no control below 40px outside the landing page (phase 3), text and contrast still 0, nothing sideways, no page errors. Compared with `af845bc`, one touch-area overlap is new, the replay tip's "Dismiss hint" under the open round menu, and the menu is on top. In every mode at 320–1440px (`a1probe`): no tab name cut off, the status line clear of the buttons. The side panel check of the practice plan's phase 6 still passes.
  - **Tests:** three new ones in `practice-report-layout`: Shadowing's tip sits above the control bar with a 40px "Dismiss hint"; four tabs share the width; the header is above the tips.

## 4. Phase 2: housekeeping

- `transcriptPdf`: find why it times out under load (the full run) and fix the cause; raising the timeout only if the work is genuinely slow.
- `StatusCard` and `AiAssessmentSection`: plain cards (`border-line`, solid background), no blur.
- The 3 lint warnings fixed.
- `/api/history/sessions`: removed with its query and tests, after checking nothing calls it.
- Check: `npm test` passes in full twice in a row; lint 0 warnings; the practice page's loading states and the report look as before.

**Results (2026-12-07).**
- **`transcriptPdf` timed out because the export itself was slow,** not the test. A 120-sentence transcript took 1.7–1.9s alone (4 sentences: 0.15s), and with every suite running at once it passed the 5s limit. Each call that measures text lays it out with fontkit (about 1ms): the line wrapping measured every word separately (0.7s), and drawing measured every line a second time after drawing it (0.8s). Now one export keeps a cache of the word widths it has measured (a transcript repeats most of its words), and a line's last run isn't measured, since nothing comes after it. The same export: 0.65s (1.1s the first time). A real 30-minute transcript is faster to download by the same share. The test's timeout is unchanged.
- **Glass:**
  - `AiAssessmentSection`: the app's card (`rounded-2xl border-line bg-white shadow-xs`), its inner blocks `bg-surface`, and the app's text colours instead of violet and slate. Its `violet-500` and `slate-400` text was about 4.2:1 and 2.6:1; now `text-muted` (4.9:1 or more). No violet is left; the Generate button is `primary-600`, like the app's other actions.
  - `StatusCard` ("Generating transcript…"): a solid `--surface` card without blur. Its Try again button (no caller shows it today) gets a 40px touch area.
  - Two more of the practice page's status cards had a blur over a see-through tint: "Transcript unavailable" and the ready card ("30 sentences ready"). Both lose the blur; they sit on the page's plain dark background, so they look the same.
  - Checked in the browser (`h/p2shots.cjs`, before `af845bc`): the AI card with a saved assessment at 1440 and 390px has no text below 4.5:1 (before: one); "Generating transcript…" and "Transcript unavailable" have no blur; the report's before/after has the shots.
  - Left as they are: the blur on the practice page's solid panels (settings, the phone sheet, the script popover, the tips; `--surface` is opaque there, so it draws nothing), the modal scrims, the hidden-video cover, and the landing page (phase 3).
- **Lint, 0 warnings:** `SentenceWordInput`'s `fontSizePx` prop was removed with the line passing it (`dbe6d8f` had stopped using it on purpose); an `eslint-disable` that disabled nothing was removed; the script popover's image thumbnail keeps `<img>`, with the same one-line exception and reason as the other thumbnails (any host, so `next/image` would need each one listed). ESLint still prints a notice about `.eslintignore`: that is one of the prototype folders `jest.config.ts` already ignores, not a lint warning.
- **`/api/history/sessions` removed:** nothing called it (only its own test). With it went its route test, the `HistorySessionsPage` type and the unused `historySessionsKeys.list` key (two practice-page tests now check the History videos key instead). The database function `fn_history_sessions` stays: dropping it needs a migration, and its integration tests still cover it.
- **Checked:** `npm test` in full twice in a row: 169 suites, 2,390 tests, all passing both times (`transcriptPdf` included). `npm run lint`: 0 errors, 0 warnings. `npm run build` passes.

## 5. Phase 3: landing page

- Keep its content and layout (D1): the hero, the link box with Start Dictation and the mode switch, the three feature cards.
- Surfaces as the rest of the app: the sticky header the guide allows (`bg-white/95 backdrop-blur-md border-b border-line`), solid white cards with `border-line` and `shadow-xs`, no blurred blobs, no hover lift.
- Touch: "Sign In", "Get Started" and the mode switch at least 40px.
- Check: before/after at 320, 390, 768 and 1440px; glass surfaces 6 → 1 (the header); touch 0; text and contrast stay at 0; the link box still starts practice in both modes.

## 6. Phase 4: a plan to split the practice page

A separate document, `practice-page-split-plan.md`: what `page.tsx` holds today (state, effects, handlers, render blocks), which pieces can move into hooks and components with no visible change, in what order, how each step is checked (tests and the browser checks of the polish plan), and what not to touch. Plan only; building it is a later decision.

## 7. Decisions

| # | Question | Proposed |
|---|---|---|
| D1 | Landing page: keep its content and layout, changing only surfaces and touch areas, or redesign it? | **Keep**, surfaces only (a redesign would be its own plan) |
