# Practice page split plan: `src/app/dictation/[videoId]/page.tsx`

Status: **approved 2026-12-07** (phase 4 of `app-audit-followups-plan.md`; D1–D4 as proposed): **steps 0–3 built**, §7's findings fixed; steps 4–7 wait until a change needs those parts (D1).

The goal is a page file a person can read: one place that wires the practice page together, with each job in its own hook or component. **Nothing visible changes**: same DOM, same behaviour, same requests, same copy and classes. Every step is a move, not a rewrite.

## 1. What `page.tsx` holds today (`main` = 6189c48)

**2,456 lines** in one component, `DictationPage` (lines 117–2441), plus a 14-line skeleton helper. Earlier work already moved a lot out: the page calls **35 hooks** (the session, the preferences, lesson capture, bookmarks, the new-round flow, the recorder, …) and renders the components in `components/`. What's left inside:

- **19 `useState`, 16 `useRef`, 23 `useEffect`, 30 `useCallback`, 4 `useMemo`**;
- **6 `eslint-disable … exhaustive-deps`** (lines 158, 475, 502, 519, 530, 1341): dependency lists that are deliberately incomplete;
- about **1,065 lines of JSX** (lines 1375–2440).

### Logic (lines 117–1342)

| # | Job | Lines (about) | What's there |
|---|---|---|---|
| L1 | Setup | 117–175 | params, auth, player store, the page's 19 `useState`, the preference hooks, streak |
| L2 | Same-round continuation (`?round=…&mode=shadowing`) | 149–159, 913–953 | read once from the URL; switch to Shadowing; apply it once the round is known, or explain why it can't be (`continuationIssue`) |
| L3 | The session | 177–237 | `useDictationSession` (61 lines, most of them to destructure its 51 values) |
| L4 | The round report view | 239–251, 321–341, 905–912, 954–968, 1024–1034 | open on completion, close on video/account change, pause the player when open, how it was opened (menu or completion), where focus returns, Back to practice, Open script, Review sentence |
| L5 | Mode switch | 343–360 | leave the report, save the mode for the video |
| L6 | Practice activity | 286–319, 362–369 | Listening coverage, activity pulses, the playback-sample handler, Listening resume, the answer/hint/recording activity sources |
| L7 | **Shadowing** | 260–284, 370–828 | **about 480 lines**: recorder, speech recognition, playback of my take, the evaluation engine and quota, per-sentence evaluations, saving takes, waits for evaluations running elsewhere, resets, the first-run tip, auto-opening the Evaluation tab, Word Match after each take, the persistence view, the score badge, Evaluate, View details, the phone's score notice |
| L8 | Panel data | 830–865 | bookmarks, script translation, vocabulary highlights (already hooks) |
| L9 | `?segment=` deep link | 867–882 | jump to a bookmarked sentence once the resume check is done |
| L10 | Script source | 884–895, 1064–1121 | regenerate (asks first), Try again (doesn't), pasting a transcript, loading an .srt/.vtt (asks first when a script exists), experimental auto-transcribe filling the paste box |
| L11 | The answer box | 897–903, 1123–1143, 1173–1213, 1325–1342 | the typed value, the last submitted answer, the hint panel, the reset signal, Check, auto-advance on an exact match, clear on a new sentence, focus, the Shift+Space tip, the chime on a correct answer, the box's status |
| L12 | New round and the Round menu | 970–1034 | pending local work, `useNewRoundFlow`, `roundMenuModel` |
| L13 | Player controls | 1036–1062, 1159–1171, 1297–1319 | play/pause, keyboard shortcuts, fullscreen, re-sync when the video is shown again, playback speed |
| L14 | Lesson capture | 1243–1295 | `useLessonCapture` (33 values), the saved words and sentences lists |
| L15 | Derived flags | 1173–1241, 1321–1330 | `shouldShowInput`, `isPracticing`, `practiceShaped`, the video block, the title, the ready card's loading state |

### Render (lines 1375–2440)

| # | Block | Lines | Size |
|---|---|---|---|
| R1 | The hidden file input and the "Replace the script?" question | 1377–1402 | 26 |
| R2 | The new-round dialog | 1403–1410 | 8 |
| R3 | **The header** (title, streak, download, bookmark, shortcuts, Round menu, Settings, fullscreen, panel toggle, account) | 1411–1512 | 102 |
| R4 | "This round can't be continued" | 1515–1540 | 26 |
| R5 | Settings and Script versions | 1549–1597 | 49 |
| R6 | `DefaultLayout` (the player, the control bar, the answer box; **about 70 props**) | 1610–1694 | 85 |
| R7 | The report view and the visitor's fallback | 1701–1731 | 31 |
| R8 | "Generating transcript…" | 1735–1742 | 8 |
| R9 | **"Transcript unavailable"** (Try again, paste, upload, auto-transcribe, the paste box) | 1744–1855 | 112 |
| R10 | **The ready card** (Start / Resume / completed round, Or switch to, its loading shape) | 1857–1963 | 107 |
| R11 | "Round complete" bar | 1965–1978 | 14 |
| R12 | The lesson panel (`RightPanelTabs`, about 45 props) | 1986–2059 | 74 |
| R13 | **The script selection popover** (preview, save word/phrase/sentence, bookmark, note) | 2061–2304 | 244 |
| R14 | The phrase hover preview | 2306–2351 | 46 |
| R15 | Tips and notices: Shadowing's first-run tip (1350–1373), the Shift+Space tip, "Removed … Undo", the phone's score notice | 1350–1373, 2354–2438 | 113 |

## 2. What goes where

All new files sit in `src/app/dictation/[videoId]/`, like the hooks and components already there: hooks at the folder's top level (`useX.ts`), components in `components/`. Each starts with `"use client"`, as the folder's files do.

### Components (render only: props in, callbacks out; the JSX moves as it is)

| New file | Takes | Lines out of `page.tsx` |
|---|---|---|
| `components/PracticeHeader.tsx` | R3 | ~100 |
| `components/ContinuationBlockedNotice.tsx` | R4 | ~25 |
| `components/TranscriptFailedCard.tsx` | R9, and R1's question (`ScriptReplaceConfirm`; built in step 2 here rather than in its own file) | ~130 |
| `components/ReadyCard.tsx` | R10, R11, `READY_BUTTONS`, `ReadyCardButtonsSkeleton` | ~135 |
| `components/ScriptSelectionPopover.tsx` | R13 | ~240 |
| `components/PhraseHoverPreview.tsx` | R14 | ~45 |
| `components/PracticeNotices.tsx` | R15: `ShadowingFirstRunTip`, `ReplayTip`, `UndoRemoveToast`, `MobileScoreNotice` | ~110 |

### Hooks (state, effects and handlers; each is called **where its code was**)

| New file | Takes | Gives the page |
|---|---|---|
| `useShadowingContinuation.ts` | L2 | `continuation`, `continuationIssue`, `continueShadowing(start)` |
| `useRoundReportView.ts` | L4, around the existing `useReportViewLayout` (unchanged) | `reportOpen`, `openedFromMenu`, `viewFromMenu`, `viewFromPage`, `backToPractice`, `openScript`, `reviewSentence`, `closeReport` |
| `usePracticeActivity.ts` | L6 | `listeningCoverage`, `noteInteraction`, `handlePlaybackSample` |
| `usePracticePanel.ts` | the panel's state from L1 and L7: open/closed, the tab, `rightPanelRef`, "the learner picked a tab", the unread Evaluation dot, View details' scroll | `panel` handlers |
| `useShadowingPractice.ts` | the rest of L7 | the recorder, Word Match, Evaluate, the persistence view, the score badge, the notices' state |
| `useSegmentDeepLink.ts` | L9 | nothing (an effect) |
| `useScriptSource.ts` | L10 | the question's state, regenerate/try again/load a file, paste, upload, auto-transcribe |
| `useAnswerWorkspace.ts` | L11 | the value, Check, auto-advance, reset, the hint panel, `hasUnsentDraft`, `clear()`, the box's status |
| `useFullscreen.ts` | fullscreen from L13 | `isFullscreen`, `handleToggleFullscreen` (the name the page already used) |
| `usePlayerSync.ts` | re-sync on show and the playback speed from L13 | nothing (effects) |

**What stays in `page.tsx`:** L1, L3, L5, L8, L12, the shortcuts, L14, L15 and the wiring of `DefaultLayout`, `RightPanelTabs` and `SettingsDrawer`. These are the places where the jobs meet, so a reader sees them in one file.

**Expected size:** about **900–1,000 lines** (from 2,456). Most of what's left is the three big prop lists (R5, R6, R12, about 210 lines) and the hook calls. Making those lists shorter means changing the components' props, which is out of scope here (§8, D3).

## 3. Rules for every move

1. **Move, don't rewrite.** Copy the code as it is, including comments. No renaming inside the moved code, no "while I'm here" fixes (found problems go in §7). `git diff --color-moved=dimmed-zebra` must show the moved blocks unchanged, apart from the new function edges.
2. **Effect order is kept.** React runs one component's effects in the order they're declared, including those inside custom hooks, so a hook is called at the spot where its first effect used to be. Where the code wasn't in one piece, check that nothing in between relies on the order. Known cases:
   - **Shadowing:** the effect that saves a take (line 553) fills `clipOriginRef`, and the Word Match effect after it (line 579) reads it in the same commit. Both go into `useShadowingPractice` in that order, with nothing between them. (Today the Word Match effect falls back to the same scope if the entry is missing, so swapping them would show nothing. The order is kept anyway.)
   - **Video or account change:** the report closes (line 323) before the takes reset (line 435). `useRoundReportView` is called before `useShadowingPractice`.
   - **New sentence:** the answer box clears (line 1204) after the Shadowing discard (line 515) and before the focus effect (line 1209). All three keep that order.
3. **Dependency lists are kept exactly**, including the 6 deliberately incomplete ones and their `eslint-disable` comments. "Fixing" one changes when it runs.
4. **Same identities.** Every `useCallback`/`useMemo` keeps its dependencies, so children get the same functions and objects as before. A hook's returned bundle is a new object on each render, so it **never goes into a dependency list**; pages and hooks destructure the members they need (as the page already does with `recordings` and `recorder`).
5. **Render-time ref writes stay as they are** (`rightPanelTabRef.current = rightPanelTab`). Moving one into an effect makes it a render late.
6. **No `React.memo`, no context, no state library.** They change when things render, which is a behaviour change. They could be a later, measured step.
7. **Test ids, roles and names stay** (`practice-area`, `continuation-blocked`, `fullscreen-top-edge`, "Toggle lesson panel split view", …). The tests find the page by them.

## 4. Order

One commit per step. After every step the app works, all tests pass and the page is the same.

| Step | What | Lines out (about) | Risk |
|---|---|---|---|
| **0. Safety net** | tests for the parts no test drives through the page (§5), and the browser baseline | 0 | None |
| **1. Popover, preview, notices** | `ScriptSelectionPopover`, `PhraseHoverPreview`, `PracticeNotices` | 400 | Low: render only |
| **2. Cards and header** | `PracticeHeader`, `ReadyCard`, `TranscriptFailedCard`, `ContinuationBlockedNotice`, `ScriptReplaceConfirm` | 390 | Low: render only |
| **3. Small hooks** | `useFullscreen`, `usePlayerSync`, `useSegmentDeepLink` | 60 | Low |
| **4. Answer box and script source** | `useAnswerWorkspace`, `useScriptSource` | 170 | Medium: auto-advance, the draft check of the new-round dialog, effect order on a new sentence |
| **5. Report and continuation** | `useRoundReportView`, `useShadowingContinuation` | 130 | Medium: focus return, open-on-completion, the order on video/account change |
| **6. Practice activity** | `usePracticeActivity` | 50 | Medium: what counts as practice time. One test changes on purpose (§5) |
| **7. Panel and Shadowing** | `usePracticePanel`, then `useShadowingPractice` | 480 | **High**: effect order, refs read by async work, the mic. Its own two commits |

Steps 1–3 already take about 850 lines out and carry the least risk. They're worth doing even if steps 4–7 wait.

**Step 0 result (2026-12-07):**
- **Tests:** 15 new tests in `practice-report-layout.test.tsx` (§5), all passing against the page as it is; the 43 above them are unchanged. Full `npm test`: 2,411 pass. Lint: 0 warnings.
- **Browser baseline:** a production build of `main` (1e106af; `page.tsx` is the same as in 6189c48). 23 states at 320, 390, 768 and 1440px, 50 captures in all:
  - ready, practising, a wrong answer, a correct answer, the hint;
  - Words, Sentences, Settings, the phone's More sheet;
  - the Round menu, the report, the new-round dialog;
  - Watch & listen, Shadowing;
  - the script popover, the phrase preview, "Removed … Undo", "Transcript unavailable", the Shift+Space tip.
- **Normalisation:** each capture's HTML has scripts removed, React's generated ids and the player's clock normalised, and animations frozen for the screenshot.
- **Is the check stable?** Two runs of the same build: the **HTML is identical in all 50**; 48 of 50 screenshots are identical, and 2 differ by 38–47 pixels (text anti-aliasing).
- **The rule for each step:** the HTML must be identical. A screenshot that differs by more than about 50 pixels gets looked at.
- **Where the tools are:** the scratch scripts `splitdom.cjs` (capture) and `splitdiff.cjs` (compare), with the fixtures of the earlier plans. The baseline can be retaken from 1e106af if the scratch folder is cleared.
- **Found:** the popover cut off on a phone, and two more small touch areas (§7).

**Step 1 result (2026-12-07):** `page.tsx` **2,456 → 2,072 lines**.
- **New files:**
  - `components/ScriptSelectionPopover.tsx`: `ScriptSelectionPopover` and `PhraseHoverPreview`;
  - `components/PracticeNotices.tsx`: `ShadowingFirstRunTip`, `ReplayTip`, `UndoRemoveToast` and `MobileScoreNotice`.
- **How it was moved:** a script cut the six blocks out by line number and checked that each is byte-identical to the committed page apart from indentation. The props carry the names the JSX already used (`showReplayHint`, `setShowReplayHint`, …), so not one line inside a block changed. The two code comments became the components' doc comments. Eleven imports left the page with the blocks.
- **Test changed on purpose:** `practice-type.test.ts`'s monospace exception moved from `page.tsx` to `PracticeNotices.tsx`, which now holds the `<kbd>`.
- **Checks:**
  - full `npm test`: 2,419 pass (the type rules now also run on the 2 new files);
  - lint: 0 warnings; type check clean; the build passes;
  - browser: the **HTML is identical to the baseline in all 50 captures** and no page errors. 46 of 50 screenshots are identical; 4 differ by 29–80 pixels of text anti-aliasing (at most 16 colour levels).

**Step 2 result (2026-12-07):** `page.tsx` **2,072 → 1,736 lines**.
- **New files:**
  - `components/PracticeHeader.tsx`: the fullscreen strip and the header (back link, title, Round menu, Practice/Words/Sentences/Settings, shortcuts, download, account);
  - `components/ReadyCard.tsx`: `ReadyCard` and `RoundEndBar` ("Round complete"), with `READY_BUTTONS` and `ReadyCardButtonsSkeleton`, which only the card used;
  - `components/TranscriptFailedCard.tsx`: `TranscriptFailedCard` and `ScriptReplaceConfirm`, the "replace the script?" question both of its buttons lead to. It sits with the card instead of in its own file: the two share the `ScriptConfirm` type and nothing else uses the question;
  - `components/ContinuationBlockedNotice.tsx`.
- **How it was moved:** as in step 1. The seven blocks are byte-identical to the committed page apart from indentation. The props carry the names the JSX already used. The one line changed outside a block: the page's `useState<null | "regenerate" | "load">` became `useState<ScriptConfirm>`, the same type under a name the card exports. Twenty-two imports left the page with the blocks.
- **Checks:**
  - full `npm test`: 2,435 pass (the type rules now also run on the 4 new files); no test changed;
  - lint: 0 warnings; type check clean; the build passes;
  - browser: the **HTML is identical to the baseline in all 50 captures** and no page errors. 45 of 50 screenshots are identical; 5 differ by 12–43 pixels of text anti-aliasing.
- **One change to the check itself:** with the Round menu now inside `PracticeHeader`, React gives its menu a different generated id (`_R_39anpfiv7bb_` → `_R_d92npfiv7bb_`, in `aria-controls` and `id`). React makes that id from where a component sits in the tree, so a move changes it and nothing else. The compare tool now blanks these ids in both captures. Before blanking, it checks that every `aria-controls`, `aria-labelledby`, `aria-describedby` and `for` still points at an element on the page, so a broken link between a button and its menu would still show. The only one it finds is `lesson-panel`, which the baseline has too (§7).

**Step 3 result (2026-12-07):** `page.tsx` **1,736 → 1,688 lines**.
- **New files** (at the folder's top level, like its other hooks):
  - `useFullscreen.ts`: the `isFullscreen` state, the `fullscreenchange` listener (so leaving with Esc counts) and `handleToggleFullscreen`;
  - `usePlayerSync.ts`: re-syncing the player when the video is shown again, and the playback speed. Its `previousShowVideoRef` moved with it; nothing else used it;
  - `useSegmentDeepLink.ts`: the `?segment=` jump and its "applied once" ref.
- **How it was moved:** a script cut the five pieces out by line number. Each is byte-identical to the committed page, at the same indentation. Each hook is called on the line where its first effect was, so the page's 23 effects still run in the same order. Two lines that sat with the page's other state moved into the hooks: `useState` for `isFullscreen` and `useRef` for `previousShowVideoRef`. Their place among the page's hooks has no effect on behaviour. Nothing else used them, and the ref's first value (`showVideo` on the first render) is the same. The hooks' parameters carry the names the code already used, typed from `useDictationSession`, so not one line inside a block changed. The one dependency list in these blocks (`segments.length`) is unchanged.
- **Checks:**
  - full `npm test`: 2,435 pass; no test changed. The first full run had 1 failure in the practice page's tests ("completed-round report"), while the production build ran at the same time. The file then passed 58/58 four times on its own, and the full suite passed. A wait that timed out under load, not the move;
  - lint: 0 warnings; type check clean; the build passes;
  - browser: the **HTML is identical to the baseline in all 50 captures** and no page errors. 44 of 50 screenshots are identical; 6 differ by 3–80 pixels of text anti-aliasing. The 80 (the Words list at 1440px, at most 9 colour levels) are the same pixels step 1 showed against this baseline.

## 5. How each step is checked

**Every step:**
- `npm run lint` (0 warnings), `npm run build`, the full `npm test` (2,395 tests today).
- `practice-report-layout.test.tsx` (43 tests that render the whole page with the network mocked) passes **unchanged**. It covers the report, the Round menu, the new-round flow, continuation, loading, the hint, phones, Settings and the first-run tip.
- `git diff --color-moved` shows moves, not edits.

**Tests that change on purpose (and only these):**
- `listening-tracker.test.ts` pins `page.tsx` as the only caller of `useActivityPulse` and `useListeningCoverage`. In step 6 it names `usePracticeActivity.ts` instead. The rule it guards (only the practice page records practice) stays.
- `practice-type.test.ts` lets `page.tsx` use monospace for the `<kbd>Shift + Space</kbd>` tip. In step 1 that exception moves to `components/PracticeNotices.tsx`. New files in the folder get its other rules (no text below 12px, no all caps, no emoji) without any change, because it walks the folder.
- `resumePlayback.test.tsx` copies `handleTogglePlayback` "as in page.tsx". Its comment gets the new location if that code moves (it doesn't in this plan).

**Step 0: tests for what nothing drives through the page today.** They're in `practice-report-layout.test.tsx` (its own `describe`, so the 43 tests above it are untouched), written against the current page, and must pass before and after each step:
- **Transcript unavailable:** Try again regenerates without asking; Paste transcript focuses the box; Upload opens the file picker directly when there's no script; the paste box saves.
- **The script selection popover:** the preview, "Already saved as …", Word/Phrase only when the selection fits, Sentence, Bookmark, Note (Escape closes the note **and the popover**), the help text, Word saves.
- **The phrase hover preview:** the canonical form, the translation, the pattern, "No translation found"; it goes on leave.
- **"Removed … Undo"** brings the item back, and nothing is deleted.
- **The Shift+Space tip:** shown the first time the answer box appears, not once seen, gone after 5 s.
- **The phone's score notice:** shown when a score lands while the Evaluation tab isn't open on a phone, gone after 6 s; View details opens the tab.
- **`?segment=1`** opens at sentence 2 (the control bar's counter), after the resume check.
- **The chime** on a correct answer (sound is on by default). The milestone chime isn't tested: it needs a run of correct answers.
- **Shadowing, one take:** saved once, for its own sentence and round; the Evaluation tab opens and shows its Word Match.
- **Fullscreen:** the top-edge strip appears and the header slides away; leaving puts it back.

**In the browser** (production build in a scratch copy, as in the earlier plans; Edge headless):
- the polish plan's walk-through at 320, 390, 768 and 1440px: ready to start, practising, a wrong answer, a correct answer, the hint, each panel tab, Settings, the phone's More sheet, the report, the Round menu, the new-round dialog, loading. Plus what this plan moves: "Transcript unavailable", the script popover, the phrase preview, the tips;
- **the DOM is compared before and after each step:** the page's HTML in each state, with the player's clock taken out, must be identical. Screenshots must match too. This is the check for "nothing visible changed"; the usual measures (text size, contrast, touch areas, layout shift, page errors) must stay the same;
- Shadowing needs a microphone, so as in the polish plan it isn't driven in the browser. Its tests (step 0, `phase4-shadowing-client`, `shadowing-*`) carry it.

## 6. What not to touch

- **`useDictationSession.ts` (1,687 lines) and `useLessonCapture.ts` (1,093 lines).** They're the next largest files, but they're already separate, well tested, and hold the rules for saving answers and rounds. Splitting them would be its own plan.
- **`DefaultLayout`, `RightPanelTabs`, `SettingsDrawer` and their props.** Shorter prop lists would mean grouping props, which changes those components and their tests (D3).
- **Behaviour, copy, classes, timings and the server calls.** Nothing in §7 is fixed as part of a move.
- **The `/listening/[videoId]` redirect, the player theme, the stores.**

## 7. Found while reading (not part of the split): fixed 2026-12-07, after step 3

All fixed in one change after step 3, then checked in a browser (§7 check below). What was found, and what changed:
- **Touch areas under 40px on a phone** (the app's rule: full buttons grow to 40px tall on touch screens with `pointer-coarse:min-h-10`; small controls keep their look and get an invisible 40px area with `.tap`):
  - the script popover: Word, Phrase, Sentence, Bookmark and Note were 36–38px tall, now 40px on touch screens. "Play pronunciation" (a 13px icon), the note's ✓ (31×23) and "Retry" get `.tap`;
  - "Undo" on the "Removed …" toast (24px tall) and "View details" on the phone's score notice: `.tap`;
  - "Transcript unavailable": Try again, Paste transcript, Upload SRT or VTT, the auto-transcribe buttons (34px) and "Use this transcript" (36px): 40px on touch screens;
  - the word dialog: "More vocabulary actions" (36×36) and "Edit" (30px tall) grow to 40px on touch screens. The browser check found three more in the same dialog, now `.tap`: "Play pronunciation" (28×28), "View in video" and "Details" (both 16px tall);
  - "Round complete" → "View round results" (36px): `.tap`, like the ready card's buttons;
  - the script's ⓘ "Show meaning" on a phone (16×16): **24×24, not 40**. It sits in running text; a 40px area would cover the words beside it and on the lines above and below, which open the word popover when tapped. 24×24 is WCAG 2.5.8's minimum. A code comment in `ScriptTab.tsx` says why.
- **The script popover was cut off on a phone**: for a word near the left edge, 78px of it was off-screen at 390px and 80px at 320px. Its side margin (20% of the screen, 24–160px) was less than half its width (160px). Now `popoverCenterX` (`helpers.ts`) keeps it 8px inside both edges even at its widest, and its CSS max-width is the screen less those 8px. It also gets `w-max`: a fixed box with `left` set shrinks to the room right of `left`, so its width depended on where it was. The **phrase preview** had the same problem with no edge check at all (centred on the phrase); it now uses the same function. Near the desktop panel's right edge it can sit up to 24px further left than before, because the function allows for its widest (256px).
- **Leftover blur:** removed from the popover, the phrase preview, the Undo toast and the score notice (on the solid `--surface`, so they look the same).
- **The panel button pointed at a missing element:** `aria-controls="lesson-panel"` is now set only while the panel is open.

**§7 check (browser, the committed step 3 against this change):** the step 0 states plus four new ones (the popover's note, the word dialog, the phrase preview from ⓘ on a phone), at 320–1440px, measuring every control's touch area (`.tap` included) and whether the popover and preview are on screen.
- **Phone (390px):** the popover went from 7 controls under 40px to 0 (the 2 left are the ⓘ, now 24×24), and "Transcript unavailable" from 3 to 0. The Undo toast went from 1 to 0, and the word dialog from 5 to 0.
- **Position:** the popover at 390px is at 8–328 instead of −78–234; at 320px, 8–312 instead of −80–208. At 1440px it's where it was (955–1275).
- **New overlaps:** none real. The check flags the ⓘ's 24px area against "More help" and the Shift+Space tip by 1–3px. In those states the ⓘ is scrolled out of view inside the script panel, so a tap there can't reach it.
- **Still under 40px, not on this list:** the Words list's search box, 38px tall on a phone and a tablet. Fixed 2026-12-08: 40px on touch screens (`pointer-coarse:min-h-10`).
- **Tests:** a new `popoverPosition.test.ts` (5 tests). Full `npm test` 2,440 pass; lint 0 warnings; type check clean; the build passes.

## 8. Decisions

| # | Question | Proposed |
|---|---|---|
| D1 | Build the split, and when? | **Steps 0–3 when the next practice-page work starts** (they're low risk and take ~850 lines out); steps 4–7 only when a change needs those parts, since each is a medium-to-high-risk move for readability alone |
| D2 | Where do the new files go? | **This folder**: hooks at the top level, components in `components/`, as today |
| D3 | Shorten the prop lists of `DefaultLayout` (about 70), `RightPanelTabs` (about 45) and `SettingsDrawer` (about 30) by grouping them? | **Not in this plan.** It changes those components and their tests; a later plan, after the split shows which groups are natural |
| D4 | Fix §7 during the split? | **No**: separately, so each change is checked on its own |
