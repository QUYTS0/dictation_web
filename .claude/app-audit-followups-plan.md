# App audit follow-ups: touch areas, housekeeping, landing page, a plan to split the practice page

Status: **approved 2026-12-07** (the four items below, chosen after the audit in §1); **done 2026-12-08**: phases 1–3 built and phase 4 written 2026-12-07 (results below each); the split plan's steps 0–3 built and its §7 findings fixed 2026-12-07 (`practice-page-split-plan.md`). Phases are built one at a time; each is one commit. Keeps the rules of `dashboard-polish-plan.md`, `tabs-polish-plan.md` and `practice-page-polish-plan.md`: no text below 12px, text at least 4.5:1, no all-caps labels (micro-labels excepted, per `frontend-ui.instructions.md`), touch areas of at least 40px on touch screens, no frosted glass or hover lifts.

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

- First built as planned (D1: content and layout kept, the app's surfaces). After seeing it, the owner chose (2026-12-07, D2–D4): keep the blurred colour blobs and the entrance animation, which they liked; offer all three practice modes clearly; and new copy, since the app is not only Dictation.
- Touch: "Sign In", "Get Started" and the mode switch at least 40px.
- Check: before/after at 320, 390, 768 and 1440px; glass surfaces 6 → 1 (the header); touch 0; text and contrast stay at 0; the link box starts practice in every mode.

**Results (2026-12-07).**
- **Backdrop and motion, the page's own look** (D2), the one deliberate exception to the design guide (now written in the design skill's Anti-patterns and `frontend-ui.instructions.md`):
  - Two blurred colour blobs behind the page, as before, in the app's colours: `primary-300` top left and the Listening blue (`listen`) bottom right, instead of raw `purple-200` / `blue-200` on `#f4f7ff` (now `bg-page`).
  - They sit in a clipped layer of their own (`absolute inset-0 overflow-hidden`, `aria-hidden`), so they never widen the page.
  - The hero, the link box and the feature cards rise in on load (0.5s, the cards a row at a time), as before; under reduced motion they are simply there (`useReducedMotion`). Before, they moved for everyone.
- **Surfaces:** the link box and the six feature cards are the guide's solid card (`rounded-2xl border-line bg-white shadow-xs`), not frosted glass, so text stays crisp over the colour; the cards show an indigo border on hover instead of lifting. The header is the guide's sticky header. Glass surfaces 6 → 1 (the header).
- **Found while checking: the header didn't stay at the top.** The page's outer box hid its overflow (for the blobs), which stops `sticky`: the header scrolled away. The blobs' own layer clips them now, and the header stays at the top.
- **The three modes** (D3): "How do you want to practise?" with Dictation, Listening and Shadowing by the app's names and icons (`MODE_ICONS`), each with a line: "Type each sentence you hear", "Follow along with the script", "Repeat each sentence aloud". Native radio buttons in a fieldset (arrow keys move between them; screen readers hear the group, the mode and its line, and which is chosen; before, nothing said which mode was on, and Shadowing was missing). Three columns from `sm`, rows on a phone. The start button follows the choice ("Start Shadowing"), and Shadowing opens `/dictation/<id>?mode=shadowing`.
- **Copy for the whole app** (D4):
  - Badge "Listen · Type · Speak" (was "Master English through listening"); heading "Learn English from any YouTube video", with "any YouTube video" in indigo (D5; was "Turn any YouTube video into an interactive language lesson", 4 lines on a phone, now 2).
  - Subtitle, one short line (D5): "Paste a link and practise it sentence by sentence." (It was 33 words about typing and AI feedback; a first rewrite listed the three modes, which the mode choice right under it already names.)
  - Six feature cards (were three about Dictation), one short line each (D5): One sentence at a time ("The video waits while you replay, slow down or ask for a hint."); Feedback on every answer ("See the words you missed and ask the AI why."); Pronunciation scores ("Record yourself and see how clearly you said each word."); Your own vocabulary ("Save words from the script and review them with flashcards."); Round reports ("Your accuracy, the sentences to redo and an AI summary."); A daily habit ("A daily goal, a streak and a weekly league."). Each was checked against what the app does (per-word pronunciation scores, flashcard review, round reports with an AI summary on request, daily goal, streak, weekly league).
  - Under the box: "Start without signing in. Sign in to save your progress, words and pronunciation scores." (Shadowing's scores and saving need an account.)
  - Sentence case: "Sign in", "Get started".
- **Brand:** the app header's mark ("DictaLearn", "Studio"); "Get started" in the app's navy (`bg-hero`) instead of `slate-900`.
- **Touch, 40px on touch screens:** "Sign in" (was 44×20), "Get started" (36px tall), each mode (at least 40px; the switch was 28px).
- **A wrong link** is an alert tied to the box (`aria-invalid`, `aria-describedby`), with an icon instead of "⚠". The link box has a name ("YouTube URL"). Feature titles are `h2` (were `h3` under the `h1`).
- **While sign-in is checked:** the page colour only, instead of a grey "Loading…" in the corner. A signed-in visitor still goes straight to the Dashboard.
- **Checked:**
  - **Browser** (`h/p3check.cjs`, `h/p3motion.cjs`, before `6189c48`) at 320, 390, 768 and 1440px: glass 6 → 1 (the header), controls under 40px 3–4 → 0, text below 12px 0, contrast 0, all caps only "Studio" (the brand's micro-label), nothing sideways, no page errors; the header at the top after scrolling (it was 177–500px above it). The link box opens Dictation, Listening (`?mode=listening`) and Shadowing (`?mode=shadowing`); a wrong link shows the alert. The entrance plays with motion on (opacity 0 → 1, 20px up) and nothing moves under reduced motion.
  - **Tests:** `landing-page.test.tsx` (5): solid cards over the blob layer, only the header translucent, no raw colours or hover lifts, the blobs in their own clipped layer; the heading, the subtitle and the six features; the three modes as a radio group whose choice drives the button and the practice link; the wrong-link alert; nothing but the page colour while sign-in is checked. Full `npm test`: 170 suites, 2,395 tests pass. Lint: 0 warnings. Build passes.

## 6. Phase 4: a plan to split the practice page

A separate document, `practice-page-split-plan.md`: what `page.tsx` holds today (state, effects, handlers, render blocks), which pieces can move into hooks and components with no visible change, in what order, how each step is checked (tests and the browser checks of the polish plan), and what not to touch. Plan only; building it is a later decision.

**Result (2026-12-07):** `.claude/practice-page-split-plan.md`. Nothing in the app changed.
- **What the page holds:** 2,456 lines in one component, which still has 19 `useState`, 23 `useEffect` and about 1,065 lines of JSX, after 35 hooks have already been moved out. The plan maps 15 jobs and 15 render blocks to their lines.
- **What moves:** 8 components (the header, the ready card, "Transcript unavailable", the script popover, …) and 10 hooks (Shadowing, the answer box, the script source, the report view, …). The page would be about 900–1,000 lines.
- **How:** 8 steps, one commit each. Step 0 adds tests for the parts no test drives through the page today. Steps 1–3 are render-only or small and take about 850 lines out. Shadowing is the last step (high risk: effect order and the mic).
- **Rules:** move, don't rewrite; keep effect order and dependency lists; same DOM before and after each step.
- **Tests that change on purpose:** two source checks name the file they guard.
- **Found while reading:** touch areas under 40px in states the phase 1 audit didn't open (the script popover, the Undo toast, the phone's score notice, "Transcript unavailable"). They're listed there to fix separately.
- **Decisions D1–D4.** D1 proposes steps 0–3 when the next practice-page work starts.

**Built (2026-12-07):** steps 0–3, `page.tsx` 2,456 → 1,688 lines with the HTML identical in all 50 browser captures, then the touch areas, the popover cut off on a phone and the other findings of the split plan's §7. Steps 4–7 wait until a change needs those parts. Results are in `practice-page-split-plan.md` §4 and §7.

## 6b. Whole-app check (2026-12-08, after the split's steps 0–3 and its §7 fixes)

The §1 audit again: the same 16 pages and states at 320, 390, 768 and 1440px, on a production build of the working tree.
- **Every rule passes everywhere:** no text below 12px, nothing below 4.5:1, nothing under 40px to touch (phones and tablets), nothing sideways, layout shift 0–0.004, no emoji, no page errors.
- **Compared with the run after phase 1 (2026-12-07):** the only changes are improvements. On the landing page, contrast failures went 1 → 0, small touch areas 3–4 → 0 and glass surfaces 6 → 1 (phase 3). The practice page has one glass surface fewer (§7 of the split plan). The list of overlapping touch areas is the same as then: fixed bars and menus over the page, and controls inside a bigger card, all checked in phase 1.
- **Still there, as accepted before:** all caps only in the micro-labels the guide allows ("Studio", "Today", "Weekly consistency track", "Fill the gap"). Glass on the app header (allowed) and 1–3 practice-page panels, where the blur sits on a solid background and draws nothing (phase 2 left these).
- **The practice page's own states** (the split plan's probe: the popover, its note, the notices, the word dialog, "Transcript unavailable", …) are the same as after the §7 fixes, except one fix made here: **the Words list's search box**, the last control under 40px (38px), is 40px tall on touch screens.
- **Tests:** full `npm test` 2,440 pass; lint 0 warnings; the build passes.

## 7. Decisions

| # | Question | Proposed |
|---|---|---|
| D1 | Landing page: keep its content and layout, changing only surfaces and touch areas, or redesign it? | **Keep**, surfaces only (a redesign would be its own plan) |
| D2 | Landing page background (2026-12-07, after seeing phase 3) | **Blurred colour blobs and the entrance animation back** (the owner liked them), in the app's colours; cards stay solid white |
| D3 | Landing page mode switch: remove, or keep and make it clearer? | **Keep, all three modes** (it offered only Dictation and Listening), each with its icon and a line |
| D4 | Landing page copy | **New copy for the whole app**: a subtitle for listen, type and speak; six feature cards in two rows |
| D5 | Landing page copy too long? | **Shorter**: the subtitle "Paste a link and practise it sentence by sentence." (33 → 10 words); each feature card one short line; the heading "Learn English from any YouTube video" (9 → 6 words) |
