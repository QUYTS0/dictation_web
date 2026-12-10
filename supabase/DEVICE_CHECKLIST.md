# Device checklist: video learning management (Phases 6, 8, 9 and their follow-ups)

One list for today's app. It replaces the manual checklists in `PHASE6_RUNBOOK.md` §8 (47 items),
`PHASE8_RUNBOOK.md` §5 (7) and `PHASE9_RUNBOOK.md` §5 (6). None of those boxes was ever ticked, and many
described the History page, which has since been removed (`.claude/tabs-polish-plan.md` 4a/4b).

Written 2026-12-08 against `main` = `1c92662`, plus the two fixes this check found (below).

## How each item is covered

| Mark | Meaning |
|---|---|
| ✅ `P1` | Run in a headless browser on 2026-12-08 against a production build with **faked API data** (Edge, desktop 1440 px, phones 320/390 px with touch). It proves what the screens do and which requests they send, not what the server decides. The script: `devlist.cjs` in the session's scratch folder; its checks are listed under "Headless run". |
| 🧪 | A Jest test that runs in `npm test`. |
| 🗄 | A test on real PostgreSQL (`src/__tests__/integration/…`). It runs only with `LOCALDB_ADMIN_URL` set, so it was last run on the other machine when its phase was built, not here. |
| ☐ | Needs you: a real iPhone, your real Supabase project or Azure. These are "Your list". |
| — | Obsolete: the screen it describes no longer exists. |

## Found and fixed by this check

1. **Phone: the Round menu ran off the left edge of the screen** (by 80 px at 320 px wide, by 10 px at 390 px), so
   "View round report" and "Practice again — new round" were cut off. The menu hangs from the Round button's right edge,
   and on a phone the button sits in the middle of the header. It now moves itself back on screen when it opens, 8 px
   from the edge (`shiftIntoViewportX`, `RoundMenu.tsx`; tests in `popoverPosition.test.ts`).
2. **Report page: after choosing another round with the keyboard, focus fell to the page.** The page is rebuilt for
   each round on purpose (no state carries over), so the dropdown was a new element. The dropdown now takes focus back
   when it was the one that changed the round, and only then (`RoundSelector.tsx`; test in `round-report.test.tsx`).

## Your list

Three short sessions. Tick them here.

**A. iPhone, Safari, portrait.** The layout already passed headless at 320 and 390 px. This is for what only real
Safari does: the native picker, momentum scrolling, the safe areas and real taps.

- [ ] A1. Practice page: Round ▾ opens a menu fully on screen (fixed today), and "Practice again — new round" opens a
  dialog that fits, with tappable buttons. The header never scrolls sideways.
- [ ] A2. Round ▾ → View round report: the report is the only content under the header, with no sideways scroll.
  "Back to practice", "Open script", "Continue in …", "Practice again" and every "Review sentence N" can be tapped.
  "Open script" shows the panel below the report and the page scrolls as one.
- [ ] A3. Report page (My Learning → a card's History): "Viewing round" opens the native picker; long option text is
  cut off, not overflowing. In the Shadowing section, "Show more", "More feedback" and "Show feedback" can be tapped and
  nothing scrolls sideways.
- [ ] A4. Settings → Script → Script versions: a bottom sheet that scrolls and closes with ✕.

**B. Your real account, on desktop.** One run through the real server, about 10 minutes. The server rules
behind each step have real-PostgreSQL tests (🗄 below); this checks that they are connected in production.

- [ ] B1. Add a new video URL → the practice page opens (no mode choice); My Learning shows it as "Not started". Add
  the same URL again → still one card, same "Added" date.
- [ ] B2. Answer a sentence, reload → it's still answered. Switch modes and reload a few times → the Round button
  still shows the same round number.
- [ ] B3. Start the video with YouTube's own button, then Round ▾ → View round report → the sound stops (the real
  YouTube player; headless used a stand-in).
- [ ] B4. Leave mid-video and come back → the same sentence, and nothing plays by itself. In Listening, play to about
  1:30, go to the Dashboard and come back → the first Play starts at about 1:30.
- [ ] B5. Switch to Shadowing, then open the video's plain link in another browser → it opens in Shadowing.
- [ ] B6. Finish a round (or use one you finished) → Round ▾ → Practice again — new round → Start new round → Round N+1,
  sentence 1, same mode. On the card, History → "Viewing round" lists both rounds; Round N shows its own numbers.
- [ ] B7. Remove a video from My Learning → it stays gone after a reload; its report URL (`/results/<round id>`) still
  opens. Add it again → one card, with its history.
- [ ] B8. A video you regenerated with different content: Script versions lists both, the newest "Current", the older
  "Kept — a practice round uses it" and "Used by your round N" while your round uses it.
- [ ] B9. Sign out and in as another account → none of the first account's videos, filters or reports appear.
- [ ] B10. (Only if you still have one.) A legacy "Completed earlier (unverified)" round's report opens with that label.
- [x] B11. **Passed on production, 2026-12-09 (the owner).** (After migration 051, `.claude/saved-items-script-version-plan.md`.) On a video with no round in progress,
  save a word and bookmark a sentence, then Settings → Regenerate script. If the new script splits sentences
  differently, the Bookmarks page's and the word's "Jump to this spot" / "Open source video" open the same spoken
  sentence, with "Saved from an earlier script version…" at the bottom. The bookmark button on the new script's
  sentence at the old number isn't lit, and bookmarking it keeps the old bookmark (both are in the Sentences tab).
- [x] B12. **Passed on production, 2026-12-09 (the owner).** (After D4 is deployed, `.claude/saved-items-script-version-plan.md` §11.) The Mistakes page loads and
  shows your mistakes. Then, on a video whose script you regenerated after making a mistake in it, the mistake's
  video link (and "Sentence N" in the round report's "Mistakes in this video") opens the sentence you typed, with
  "Saved from an earlier script version…" at the bottom.
- [ ] B13. (After migration 052 and the V1 deploy, `.claude/vocabulary-learning-plan.md` §8.) The Vocabulary page
  says "44 words are due" and "333 words waiting · 10 a day" (or your numbers). Start review: a never-reviewed word's
  buttons read Again 1m, Hard 6m, Good 10m, Easy 2d. Grade one word Again and go on: about a minute later it comes
  back, marked "Again: another try". After the due words, at most 10 new words come today. When the queue is empty,
  Extra practice opens with a note and no gaps on the buttons. On a phone, the same in the Dashboard's review deck.

**C. Azure (optional: each costs a pronunciation evaluation).** The hook tests cover the same paths.

- [ ] C1. Shadowing: record a take, evaluate it, reload → the take and its score are still there.
- [ ] C2. While recording, Round ▾ says "Stop recording to view report". After stopping, open and close the report →
  the take, its save status and any running score are unchanged (DevTools → Network: no second
  `POST /api/practice/attempt` or `/evaluate`).
- [ ] C3. Delayed re-read: throttle the network, or block `/api/practice/attempts` for a moment, after a new score on a
  sentence that already had one. The take shows "Saved · updating the round summary…" while "This round" keeps its
  earlier numbers. When the request goes through, the summary matches `/results`. Blocked: the tab says the summary
  couldn't refresh; unblock and press **Refresh summary** → it updates, with no repeated requests and no new
  `POST /api/practice/evaluate`.

Not on your list, because tests cover them in full: the streak across local midnight (🗄 `phase6-corrections`
"Asia/Ho_Chi_Minh 00:30 …", 🧪 `streak.test.ts`), and the Shadowing summary's counts and wording (🗄
`shadowing-summary-audit`, 🧪 `shadowing-summary-audit`, `shadowing-evaluated-coverage`, `shadowingSummary`).

## Every old item, and where it is covered now

### Phase 6 §8

**1. Dashboard, Library, Continue Learning** (the Library is now My Learning)

| Old item | Now |
|---|---|
| Add a new URL → practice page opens; card "Not started" | ✅ `L1` (the label) · 🧪 `new-video-dialog` · 🗄 `phase6-library` "1–2" · ☐ B1 |
| Add the same URL again → one card, same date | 🗄 `phase6-library` "1–2" · ☐ B1 |
| Listened N% without practice; in Continue Learning; no round | ✅ `L1` ("Listened 37%", no History button) · 🗄 `phase6-library` "3". The "History entry" part — |
| Practice again → "In progress" and "Completed before"; Dashboard counts both | ✅ `L1` (both badges) · 🧪 `dashboard-summary-completed` · 🗄 `phase6-library` "4, 13, 14, 21" |
| Remove → the dialog says what is kept; gone after reload; report opens; Add restores | ✅ `L2` (dialog text, one `DELETE`, card gone) · 🗄 `phase6-library` "6, 26", `phase6-corrections` "1–8" · ☐ B7 |
| Remove, open it elsewhere, switch modes, answer → still gone; Add → one card in that mode | 🗄 `phase6-corrections` "1–8", "10". "Open from History" — (use its report URL) |

**2. Resume, modes and revisions**

| Old item | Now |
|---|---|
| Shadowing, then a plain link on another device → Shadowing | 🧪 `session-resume-route` · 🗄 `phase6-library` "last mode is a convenience write" · ☐ B5 |
| Listening checkpoint (1:30, seek back, leave without playing) | 🧪 `resumePlayback`, `listening-tracker` · 🗄 `phase5-listening` · ☐ B4 |
| Dictation/Shadowing resume at their sentence; Play/Space/Replay/Pause; nothing autoplays | 🧪 `resumePlayback`, `resumeTarget`, `practice-report-layout` · ☐ B4 |

**3. Round results**

| Old item | Now |
|---|---|
| A round over two sittings: whole-round numbers, first try, best run, lists; same after reload | 🧪 `round-report` · 🗄 `phase6-library` "16–18" |
| Video and panel hidden; Open script; Back restores the layout; one scroll area | ✅ `P1`, `P8` · 🧪 `practice-report-layout` |
| Video playing → View round results → the sound stops | ✅ `P1` (the app pauses its player) · ☐ B3 (the real YouTube player) |
| iPhone: report only, no sideways scroll, everything tappable, Open script below | ✅ `P8` (390 px) · ☐ A2 |
| Review sentence N (no autoplay, no new round); Continue in …; Practice again asks | ✅ `P9`, `P2` · 🧪 `practice-report-layout` |
| A completed round opened from the Library: nothing restarts by itself | 🧪 `phase6-practice-page` · 🗄 `phase6-library` "reads never create rounds" |

**3b. Round menu**

| Old item | Now |
|---|---|
| Desktop mid-video: report → Back: same sentence, typed text, panel, nothing plays, focus on Round | ✅ `P1` |
| Shadowing while recording: "Stop recording to view report"; take and score unchanged | 🧪 `roundMenu`, `practice-report-layout` · ☐ C2 |
| Completed round → Practice again: Cancel sends nothing; Start sends exactly one restart; Round N+1, same mode | ✅ `P2` (from an active round) · 🧪 `practice-report-layout` · 🗄 `phase3-authoritative` "restart from a COMPLETED round" · ☐ B6 |
| An unsent answer is disclosed | ✅ `P3` |
| Listening-only: Round ▾ explains there's no round; nothing is created; Listening % unchanged | ✅ `P5` · 🗄 `phase5-listening` "2." |
| Keyboard: ↓ opens on the first item, ↑/↓, Escape returns focus; Space never plays | ✅ `P4`. "Escape in the Zen menu" — (Zen mode was removed in the practice plan's phase 5) |
| iPhone: header without sideways scroll; the menu fully on screen; the dialog fits and can be tapped | ✅ `P6-320`, `P6-390` (**found the menu off screen; fixed**) · ☐ A1 |

**4. History** — the page was removed. Its parts now live on the My Learning card's **History** button, which opens the
round's report with "Viewing round", "Study sessions" and "Mistakes in this video".

| Old item | Now |
|---|---|
| One card per video with sessions and rounds | — (the list). The card: ✅ `L1`; the sessions: 🧪 `video-history` |
| "Rounds and sessions" → an older round's own report | ✅ `R1` · 🧪 `round-report` "3, 4", "5, 7, 9" · 🗄 `historical-round-report` · ☐ B6 |
| "Study sessions in round N" rows | 🧪 `video-history` "Study sessions" |
| Listening-only: no round, no report link | ✅ `L1` (no History button) · 🗄 `phase6-library` "3" |
| A removed video still in History | — · its report URL still opens: 🗄 `phase6-library` "6, 26" · ☐ B7 |
| Practising an older video moves it to the top; Load more never repeats a video | — (the list) |
| Mistakes still filter and load more | ✅ `H1`, `M1` · 🧪 `mistakes-page` |
| Round 2 started → open round 1 from the card and from its URL; only GETs | ✅ `R1` · 🧪 `round-report`. The card's button is now "History" (not "Review report"); step 4 — |
| Report page selector, desktop: section kept; Back/Forward/Reload; loading header; keyboard; 1 round; over 50 rounds | ✅ `R1`, `R2`, `R3` (**found focus lost after a keyboard change; fixed**) · 🧪 `round-report` ("Loading Round 2's report…") |
| Report page selector, iPhone | ✅ `R4` (320 px) · ☐ A3 |

**5. Accounts**

| Old item | Now |
|---|---|
| Another account sees nothing of the previous one | 🗄 `phase6-corrections` "11", `historical-round-report`, `phase5-listening` "isolation" · 🧪 `auth-shadowing-cache` · ☐ B9 |

**6. Learning streak (local days)**

| Old item | Now |
|---|---|
| After local midnight; before and after; idle across midnight | 🗄 `phase6-corrections` (four tests) · 🧪 `streak` |

**7. Shadowing summary**

| Old item | Now |
|---|---|
| "Shadowing recordings k/M", "N of M sentences scored by Azure", nothing claims it's fully evaluated | 🧪 `shadowing-evaluated-coverage`, `shadowing-summary-audit` · 🗄 `shadowing-summary-audit` "points 1–3, 6, 8, 9" |
| "This round" shows the same N/M and averages as the report and the Dashboard | 🗄 `shadowing-summary-audit` "points 1, 5, 16, 17, 19", "point 12" |
| "Shadowing summary · Round N" words, "Show more" | 🧪 `shadowing-report-section` |
| A repeated word; a skipped word under "Not recognized" | 🧪 `shadowingSummary` |
| History → an older round's summary stays collapsed | — · on the report page: 🧪 `shadowing-report-section` |
| A score saved through "Retry saving" shows without a reload | 🧪 `shadowing-report-restore` · 🗄 `shadowing-summary-audit` "point 4" |
| iPhone: fits; the buttons can be tapped | ☐ A3 |
| Delayed re-read; blocked re-read and Refresh summary; first score of a sentence | 🧪 `shadowing-result-order` · ☐ C3 (optional, costs evaluations) |

### Phase 8 §5

| Old item | Now |
|---|---|
| Dictation: saved; a retry doesn't duplicate; completion is the server's | 🧪 `phase3-submission-client` · 🗄 `phase3-authoritative` "idempotency", "completion" · ☐ B2 |
| Resume: same sentence, no new round | 🗄 `phase3-authoritative` "resume" · ☐ B4 |
| Mode switch / reload: same round | 🗄 `phase6-library` "last mode is a convenience write" · ☐ B2 |
| Shadowing: record, evaluate, reload | 🗄 `phase4-shadowing` · ☐ C1 |
| Listening-only: resumes at its checkpoint; still no round | ✅ `P5` · 🗄 `phase5-listening` · ☐ B4 |
| Restart: asks; a new round; the old report still opens | ✅ `P2` · 🗄 `phase3-authoritative` "restart" · ☐ B6 |
| Reports: completed and legacy rounds show their labels | 🗄 `phase6-library` "5", "20" · ☐ B10 |

### Phase 9 §5

| Old item | Now |
|---|---|
| Settings → Script versions; a bottom sheet on iPhone; ✕ / Escape | ✅ `P7-390`, `P7-1440` · 🧪 `script-versions-dialog` · ☐ A4 |
| Two versions: Current, "Kept — a practice round uses it", "Used by your round N" | ✅ `P7` (faked versions) · 🗄 `phase9-script-versions` "lists every revision…", "#56" · ☐ B8 |
| Regenerating identical content adds no version | 🗄 `transcript-revision-publish` "5.", "7." |
| Preview version N; practice stays on its version, no reload, no new round | ✅ `P7` |
| No delete or clean-up button, also for an admin | ✅ `P7` (no button) · 🗄 `phase9-script-versions` "#74" |
| Removing the video keeps its versions | 🗄 `phase9-script-versions` "removing a video from a personal Library never touches the shared transcript" |

## Headless run (2026-12-08, 19 of 19 passed)

| Id | What it checks |
|---|---|
| `P1` | Practice (1440 px): with a sentence playing and a word typed, Round ▾ → View round report pauses the video and says "Round in progress"; Back to practice → the same sentence, the typed word, the same panel, nothing playing, focus on the Round button; no writes. |
| `P2` | Shadowing: Practice again — new round → "End this round and start a new one?"; Cancel sends nothing; Start sends exactly one `POST /api/session/restart`; Round 3, still Shadowing. |
| `P3` | A typed, unsent answer: the dialog says it will be discarded. |
| `P4` | Keyboard on Round ▾: ↓ opens on the first item, ↓/↑ move, Escape closes and returns focus; Space on an item doesn't play the video. |
| `P5` | A Listening-only video: the menu explains there's no practice round; no restart or answer requests. |
| `P6-320`, `P6-390` | Phones: the header and page don't scroll sideways; the Round menu and the new-round dialog are fully on screen; the dialog's buttons are at least 40 px tall. |
| `P7-390`, `P7-1440` | Script versions with two faked versions: Current, "Kept — a practice round uses it", "Used by your round 2"; Preview version 1 shows its sentences; closes (✕ on the phone, Escape on desktop); the practice script is unchanged, same URL, no writes, no delete/remove/clean-up button. At 390 px it's a bottom sheet that scrolls. |
| `P8` | Report view at 390 px: the video is hidden, no scroll area inside the report, no sideways scroll; Open script shows the panel below. |
| `P9` | Review sentence 3 selects sentence 3; nothing plays; no writes. |
| `R1` | `/results/r2?section=shadowing`: ↓ on the focused dropdown → `/results/r1?section=shadowing`, focus still on the dropdown; Back → r2, Forward → r1, Reload → r1; the Shadowing tab stays; only GETs. |
| `R2` | One round: "1 round", the dropdown disabled. |
| `R3` | 60 rounds: "60 rounds", 50 options, "Show older rounds (10 more)" → 60 options. |
| `R4` | 320 px: the dropdown fits; no sideways scroll. |
| `L1` | My Learning cards: "Not started"; "Listened 37%" with no History button; "In progress" + "Completed before" with History → `/results/<round>`. |
| `L2` | Remove: the dialog says rounds, answers, recordings, reports and listening progress are kept; exactly one `DELETE`; the card goes. |
| `H1` | `/history?errorType=missing_word` → `/mistakes?errorType=missing_word`, and the list asks for that filter. |
| `M1` | Mistakes: two "Load more" presses → 23 rows, none repeated. |

Added with migration 051 (`.claude/saved-items-script-version-plan.md`, D3), the same day, 3 of 3 passed. One bookmark
saved on an older script version at sentence 6, whose sentence started at 37.9 s, which is sentence 10 in the version
on screen:

| Id | What it checks |
|---|---|
| `J1-390`, `J1-1280` | Bookmarks page → Jump to this spot: the link carries `rev` and `t`; the practice page opens at 10/30 with "Saved from an earlier script version…". On the last commit it opened 6/30, with no line. |
| `J2-1280` | Practice page, round at sentence 6: the bookmark button isn't lit; the Sentences tab card says "Sentence 10 · Saved from an earlier script version"; the button sends one `POST` with the version on screen and lights up. On the last commit the button was lit, and tapping it sent `DELETE` for the old bookmark. |

Added with D4 (the Mistakes links), 2026-12-09, 2 of 2 passed. The same old sentence, as a wrong answer typed on the
older version:

| Id | What it checks |
|---|---|
| `J3-390`, `J3-1280` | Mistakes page → the mistake's video link: it carries `rev` and `t`; the practice page opens at 10/30 with "Saved from an earlier script version…". On the last commit (8f06c4d) the link was `?segment=5` and opened 6/30, with no line. |

Added with vocabulary plan V1 (FSRS, migration 052), 2026-12-10, 8 of 8 passed, against faked server answers that
reply like the V1 server:

| Id | What it checks |
|---|---|
| `K1-390`, `K1-1280` | Review page: the grade buttons read 1m, 6m, 10m, 2d from the server's preview; screen readers hear "Again, next review in 1 minute" etc. |
| `K2-390`, `K2-1280` | Again on word 1, then (after a real 61 s wait) Good on word 2: word 1 comes back before word 3, marked "Again: another try"; each answer sends a UUID `clientReviewId` and a `responseMs`. |
| `K3-390`, `K3-1280` | Nothing left today: "You're all caught up … 323 new words waiting · 10 a day, more tomorrow."; Extra practice shows its note, and its buttons have no gaps. |
| `K4-390`, `K4-1280` | Vocabulary page: "44 words are due" with "333 words waiting · 10 a day"; the Dashboard deck's buttons show the same gaps. |
