# Practice page polish plan: `/dictation/[videoId]` (Dictation, Watch & listen, Shadowing)

Status: **approved 2026-12-04 (§11: D1–D4 as proposed); phases 1–3 built 2026-12-04, phases 4–6 2026-12-05 (results below each).** Brings the practice page up to the polish of the Dashboard and the tabs (`dashboard-polish-plan.md`, `tabs-polish-plan.md`) and keeps their rules: no text below 12px, no all-caps labels, text at least 4.5:1, placeholders with the real shape, touch areas of at least 40px, icons instead of emoji, monospace for numbers only. It keeps the page's **dark/amber player theme** (`player-theme.css`, from `dictation-player-redesign-plan.md`, phases 1–2) and its layout; Theater and Focus layouts (that plan's phase 3) stay out.

`/listening/[videoId]` redirects to `/dictation/[videoId]?mode=listening`: one page, three modes, so this plan covers all three. Shadowing needs a microphone and wasn't driven in the browser; it gets the shared fixes (phase 1) and is checked by its tests.

## 1. Baseline (measured on `HEAD` = phase 6 of the tabs plan)

Headless Edge, production build, sample data: a video of 30 sentences, an active round at sentence 6 (5 practised), 5 saved words, 2 bookmarks, a translation; a stand-in YouTube player (a grey box whose clock runs). States walked: ready to start, practising, a wrong answer, a correct answer, the hint, each panel tab, Settings, the phone's More sheet, loading with the tabs' simulated delays.

| Measure | 390px | 1440px | Target |
|---|---|---|---|
| Text pieces below 12px (practising) | 66 | 65 | 0 |
| … with Settings open | +40 | +39 | 0 |
| Text below 4.5:1 (practising) | 50 | 50 | 0 |
| … with Settings open | +12 | +12 | 0 |
| All-caps labels | 61 (+10 in Settings) | 61 (+10) | 0 |
| Touch areas below 40px (phone) | 4 in the header; up to 17 in the panel and Settings | — | 0 |
| Layout shift while loading | **0.040** | 0.001 | ≤ 0.02 (tabs: ≤ 0.006) |
| Emoji as icons | ⏳ (loading), 💡 (hint), 📝 (bookmark note), 📄 (load a file) | same | none |

Where the numbers come from:
- **The script list** (right panel): every sentence's "0:21 · SENTENCE #6" is 9px, all-caps and 3.45:1 (×30). It's most of the counts above.
- **One colour:** `--text-faint` (#6b6b76) is 3.45:1 on `--surface` and 3.18:1 on `--surface-2`, and it's used for text 126 times (19 more in `src/components`). #8a8a96 would be 5.3 / 4.9:1.
- **Small text elsewhere:** the status line ("6/30" 11px), the panel tabs' counts (10px), the speed "1×" (11px), "Tap to reveal" (11px), the answer cards' "Correct sentence" / "Your answer" (11px; "Your answer" 3.18:1), the streak counter "0" (3.18:1), Settings' descriptions (11–11.5px) and shortcut keys (10px).
- **All caps:** the script labels, Settings' section labels (VIDEO SIZE, PRACTICE MODE, SCRIPT, PRACTICE INPUT MODE, KEYBOARD SHORTCUTS), "WORD" on every saved word, "SAVED SENTENCES" / "BOOKMARKS", "ORIGINAL" / "TRANSLATION" (subtitle visibility).
- **Phone touch areas:** back arrow 24×24, round menu 73×32, Settings 32×32, split view 32×32; in the panel, the word filters (26px tall), a bookmark's "Sentence 4" link (16px), Edit (20px) and remove (20×20); in Settings, every segment and button (28–34px tall).

What else the walk-through found:
1. **Loading looks broken for a moment.** Until the data arrives the title reads "Video vid0" and the practice area shows a **light grey** "⏳ Loading transcript…" card on the dark page, its second line nearly invisible (`StatusCard`, shared with light pages, so left light in the redesign). On a phone the video block then shrinks 86px (364 → 278px), the 0.040 shift.
2. **After an answer, there is no verdict.** A wrong answer turns the wrong words red in the input (good), but nothing says what to do next. After the next sentence starts, the last answer shows as two equal cards, "Correct sentence" and "Your answer", whether it was right or wrong: the learner compares them by eye.
3. **The hint takes two taps.** The Hint button opens a card saying "💡 Need a hint?" with a "Show hint" button; only that shows the first level (first letters). The button already said "hint".
4. **"0" in the control bar** is the run of correct answers (`ComboStreak`), with no label; at 0 it looks like a broken counter.
5. **The phone can't bookmark the sentence or switch modes from the practice view.** Bookmark, download, keyboard shortcuts and fullscreen are `md:` only (hidden below 768px), and the More sheet has only the status, Reset and subtitle visibility. Switching between Watch & listen, Shadowing and Dictation is at the bottom of Settings ("Practice input mode"), below the script-regeneration buttons.
6. **The round menu says "Round"** on a phone, without its number.
7. **The panel's tabs are icons only** (a page, a "T", three lines) with counts; their names exist only for screen readers (Script, Vocabulary, Sentences).
8. **Settings mixes everything in one list:** Audio Mode and Zen Mode look like buttons with a sparkle, not switches (their state isn't shown); Video size; Auto-advance; Easy/Hard; three amber "Regenerate …" buttons (they cost AI calls and replace data, but look like the main actions; two of them ask with the browser's plain `confirm()`); load a file; versions; then the mode switch, in a card inside the scrolling drawer; then the shortcuts. On a phone it opens as a sheet over the whole page.
9. **The Sentences tab has two lists that sound alike:** "Saved sentences" (sentences saved to Vocabulary) and "Bookmarks", both 11px all-caps headings; the bookmark note still has the 📝 emoji the Bookmarks page dropped (tabs plan, 6a).
10. **Saved words** carry a "WORD" badge each, even when the list is filtered to Words; the translation is amber like the accent.
11. Good, and kept: the page never scrolls sideways (320–1440px); nothing is cut off; from 768px it fits the screen (only the panel scrolls); every button has a name and a tooltip with its shortcut; no page errors in any state.

## 2. Order

Each phase is one commit and can ship alone.

| Phase | What | Size | Risk |
|---|---|---|---|
| **1. Readable everywhere** | one colour, text sizes, sentence case, icons for emoji | M (wide, mechanical) | Low |
| **2. Loading** | a dark placeholder with the page's shape, no light card, no shrink | S | Low |
| **3. Answer feedback** | a verdict after each answer, one-tap hint, the streak counter | M | **Medium** (the practice loop) |
| **4. Header and controls on phones** | touch areas, bookmark and mode in reach, round number, labelled panel tabs | M | Medium |
| **5. Settings** | grouped, switches that show their state, regeneration out of the way | M | Low |
| **6. Side panel** | script list labels, Words and Sentences tabs | S | Low |

## 3. Phase 1: readable everywhere

- **1a. `--text-faint` → #8a8a96** (`player-theme.css`): ≥ 4.9:1 on every player surface. One change fixes most of the 50 contrast failures. Where faint text is decoration (the "·" separators), it stays decoration.
- **1b. Nothing below 12px.** Script labels 9px → 12px; status line, speed, "Tap to reveal", the answer cards' labels, tab counts → 12px; Settings' descriptions → 12px; shortcut keys → 12px.
- **1c. Sentence case.** "SENTENCE #6" → "Sentence 6"; Settings' and the panel's section labels; "ORIGINAL" / "TRANSLATION".
- **1d. Icons, not emoji:** ⏳ → a spinner, 💡 → `Lightbulb`, 📝 → `StickyNote` (as on the Bookmarks page), 📄 → `FileUp`.
- **1e. Monospace for numbers only.** The hint's text keeps its monospace (letter shapes line up), and the keys in the shortcut list stay `<kbd>` in monospace (they're keys, not words); words in monospace elsewhere → sans.

Check: text below 12px = 0, below 4.5:1 = 0, all-caps = 0 in every state walked (§1), both widths; the page lays out as before apart from the larger labels (measure the script list's row height before and after).

**Results (2026-12-04).** In every state walked (ready, practising, a wrong and a correct answer, the hint, the three panel tabs, Settings) at 320, 390, 768, 1024 and 1440px: text below 12px 65–66 (+39–40 with Settings) → **0**; text below 4.5:1 50 (+12) → **0**; all-caps labels 61 (+10) → **0**; no page errors. `--text-faint` is #8a8a96 (4.9:1 on `--surface-2`, 5.3 on `--surface`, 5.8 on `--bg`). 66 text sizes of 9–11.5px → 12px and 34 all-caps labels → sentence case in 25 files ("0:21 · Sentence 6"; the panel's count bubbles 17 → 20px to fit); the badges that showed raw data in capitals (a saved item's type, a part of speech) now start with a capital. Emoji → lucide icons: ⏳ 🔄 ❌ 🔁 📋 📄 🎙 (loading, processing and failed states), 💡 (hint), 📝 (notes), ⚡ ("First try"), 🎉 (round complete); `StatusCard` takes an icon. Monospace stays for keyboard keys, the hint's and the input mask's letters and the raw score data; phonetics, phonemes and a word's pattern → sans. *Also:* "Exit Zen Mode (Esc)" was white at 30% on black (2.4:1), now 60%. The layout is unchanged apart from the larger labels: the page heights are the same at every width; the script list's rows grew with their labels (9 → 12px). Tests: `practice-type.test.ts` (no text below 12px, no all-caps, no emoji, monospace only where it stays, the theme's text colours ≥ 4.5:1 on every surface).

*Found while measuring (for phase 4):* below 358px the control bar is wider than the screen; on a 320px phone "More" (Reset, subtitle visibility) is all but cut off. It was 356px wide before this phase (2px more now, from the 12px labels).

## 4. Phase 2: loading

- **2a. A dark placeholder with the page's shape** for the transcript wait: the input area and the control bar as `Skeleton` shapes in the player's colours, replacing the light `StatusCard` here (a `tone="dark"` variant or a player-only placeholder; the light card stays for the other pages that use it). "Processing" and "failed" keep their messages, on a dark card.
- **2b. The title** holds a line placeholder instead of "Video vid0" until the title arrives.
- **2c. No shrink on phones:** the video block has its final height from the first frame (the 86px change).

Check: layout shift while loading ≤ 0.006 at 320, 390, 768, 1024 and 1440px; no light card in any frame; "processing" and "failed" still say what's happening.

**Results (2026-12-04).** Layout shift while loading (the tabs' simulated delays), each mode, 320 / 390 / 768 / 1024 / 1440px: **Dictation 0 / 0 / 0.005 / 0.003 / 0.001** (390px was 0.040); **Watch & listen 0 / 0 / 0.005 / 0.003 / 0.001** (was 0.047 / 0.055 / 0.132 at the first three); **Shadowing** the same (was 0.034 / 0.042 / 0.119). The same with reduced motion. No light box and no "Video vid0" in any frame.
- **Dictation:** the ready card is its own placeholder: the same card and sentence, a grey bar for the count, grey buttons of the real ones' sizes (how many from the resume check when it's in, else two for a signed-in learner, one for a guest); it turns green when the transcript is in. Its buttons are one per row below 640px (full width, words on one line; before, "Resume at sentence 6" wrapped onto two lines beside "Start new round"), so the ready page is 24px taller at 390px. The title is "30 sentences ready" (was "Transcript ready - 30 sentences", two lines at 320px).
- **Watch & listen and Shadowing** skip that card and land in practice, so their placeholder is the practice block's shape: the phone's fixed-height sentence area with grey lines, the coverage line (Watch & listen) and the control bar; the page around it is laid out as for practising.
- **The title** is a grey line until the video's title arrives ("Loading the video…" for screen readers); **the script list** shows eight grey rows instead of "Script is not available yet."; **"Translating…"** above the list (it pushed the list down a line and back) is for screen readers only, each sentence's "…" already shows it; **the translation under the sentence** keeps its line with a grey bar until it arrives (it grew the block by 28px from 768px). **"Generating transcript…"** and the failed state are on dark cards (`StatusCard` now in the player's colours; it's only used here).
- *Found and fixed while measuring:* **a signed-in learner's transcript loaded twice.** Before sign-in settled the page took the guest path and fetched the current transcript, then the resume check fetched the round's pinned revision again (the title and card flickered between the two). `useDictationSession` now waits for sign-in before deciding who's a guest: one resume check, one transcript load. The "Checking for saved progress…" line no longer appears and disappears under the placeholder (screen readers still hear it).

Tests: `practice-report-layout.test.tsx` (Dictation: the card as its own placeholder, no "Video vid1", no "Script is not available yet.", then "4 sentences ready" and "Resume at sentence 4"; Watch & listen: the practice block's placeholder, no ready card), `useDictationSession.test.tsx` (nothing fetched while sign-in is checked, then one resume check and one pinned transcript load; a guest still gets the current transcript; the first fails without the fix).

## 5. Phase 3: answer feedback (the practice loop)

- **3a. A verdict line under the input after Enter:** "Correct" (green, with a check) or "2 words to fix" (red), with the next step ("Press Enter for the next sentence" / "Fix the red words and press Enter, or use a hint"). It's read out to screen readers (`aria-live`). The red words in the input stay.
- **3b. The last sentence's cards** say whether it was right: "Sentence 6 · correct" / "Sentence 6 · 2 words wrong" in its heading, with the wrong words marked in "Your answer" (the Mistakes page's `markMistake`). Labels 12px (phase 1).
- **3c. One tap for a hint:** the Hint button shows the first level (first letters) at once; the card then offers "More help" as today. Hints stay recorded exactly as now (`hintLevelUsed`).
- **3d. The streak counter** shows only from 2 correct in a row, with a label ("3 in a row"), instead of a bare "0".

Check: right, wrong, empty and retried answers each show the right verdict and next step; hint levels 1–4 reach the server as before; screen readers hear the verdict; tests for each.

**Results (2026-12-04).** Checked in the browser at 320, 390, 768, 1024 and 1440px (a wrong answer, the hint, a reset and a right answer, then two more right in a row):
- **The verdict** sits under the input in a line of its own that is always there in Dictation (empty before an answer), so it never moves the control bar or the panel. A wrong answer: "✕ 2 words to fix · fix the red words and press Enter, or use a hint" ("· then press Enter" on a phone, where the longer one wrapped). The count is the words the input shows in red, from the same test, so it goes down as they're fixed; at 0, "All fixed · press Enter to check". A right answer: "✓ Correct", or "Correct on the first try", for the moment before the next sentence. Read out to screen readers (`aria-live`). The line costs Dictation 20px between the input and the translation.
- **The last sentence's cards** start with "Sentence 6 · Right on the first try" or "Sentence 6 · 2 words wrong at first, then corrected". The second card is "Your first answer" when it was wrong (it always showed the first answer, labelled "Your answer" even when the sentence ended right). The marks were already there.
- **One tap on Hint** shows the first letters; "More help" goes on from there; closing and reopening keeps the level reached. The level reaches the server with the answer as before.
- **The streak** shows from 2 right in a row: the count, with "in a row" beside it on a wide screen, and "3 correct answers in a row" for screen readers and as a tooltip. On a phone its place is kept while hidden, so the bar's buttons don't move. *Found while checking:* its numbers were white on orange at 2.8 and 3.6:1 (they never showed before, since 0 was grey); the two orange levels now have dark numbers (6.6 and 5.2:1), and the top level's colour cycle uses a darker orange and amber (5.2 and 5.0:1 under white).
- *Found, not fixed (outside this phase):* the input box is 79px tall with its placeholder and 74px with an answer's words at 768px and up, so the panel below moves 5px at 768px on the first answer (from 1024px only the space under the input changes). At 320px the streak sits in the part of the control bar that's past the screen's edge (4a′).

Tests: `answer-feedback.test.tsx` (the red-word count after a wrong answer, all fixed, and before an answer; every verdict; the cards' heading and label; the streak at 0, 1 and 3), `practice-report-layout.test.tsx` (one tap on Hint on the page: first letters, More help, reopening keeps the level).

## 6. Phase 4: header and controls on phones

- **4a′. The control bar fits from 320px** (it's 358px wide; "More" and, from phase 3, the streak are cut off below that).
- **4a″. The input box keeps one height** with or without an answer (79 vs 74px at 768px and up; the panel moves 5px at 768px).
- **4a. Touch areas ≥ 40px** for the back arrow, round menu, Settings and split view (the `tap` class, which the player doesn't use yet), and the bar's buttons stay ≥ 40px.
- **4b. In reach on a phone:** the More sheet gets **Bookmark this sentence** and **Practice mode** (Watch & listen / Shadowing / Dictation), at the top, above Reset.
- **4c. The round menu shows its number** on a phone ("Round 2").
- **4d. The panel's tabs get their names:** "Script", "Words 5", "Sentences 2" (icon and word from `sm`; on a phone, if three don't fit at 320px, the word under the icon, as the phone tab bar does). See D4.
- **4e. The back arrow** goes back to where you came from (My Learning or the Dashboard), not always the Dashboard (D3).
- **4f. The last sentence's cards only after a mistake** (D7): after a first-try answer both cards hold the same text, and the verdict and the streak already said it, so they don't show. After a corrected answer they do; on a phone as one line ("Sentence 6 · 2 words wrong at first", tap to see the cards), so the control bar and the panel move about 20px instead of about 100px, and only after a mistake. Desktop shows the cards as now (they fill empty space there).

Check: every control in the header, the bar and the More sheet ≥ 40px at 320–768px; bookmark and mode switch work from the More sheet; nothing cut off at 320px.

**Results (2026-12-05).** Checked in the browser at 320, 360, 390, 430, 768 and 1440px:
- **4a′. The phone bar fits** on one line in every mode from 320px (it was 341px wide in a 286px row at 320 and 360px; Watch & listen also overflowed at 320). The streak left the bar on phones: it's a badge on the input box ("🔥 2 in a row", from 2 right in a row). The speed button shows only where the row has room for it, and the sentence counter leaves Shadowing's row when it's narrow; both are in the More sheet. Measured: Dictation and Watch & listen show the speed from 360px, Shadowing from 390px. With Shadowing's scoring set up (a third middle button, not in the sample data) a 320px row still doesn't fit: More wraps to a second line rather than being cut off.
- **4a″. The input box keeps one height.** Its placeholder sat on the text's baseline and made its line 5px taller than a line of typed words; it's top-aligned now (74 → 74px when typing starts, at 768 and 1440px).
- **4a. Touch areas.** The back arrow, the round menu, Settings and split view on a phone; Download, Bookmark, Shortcuts, Fullscreen and Reset on a tablet; the ready card's buttons; the More sheet's close button and Show/Blur/Hide. In the ready, practising and wrong-answer states no control is below 40px to touch at 320, 390 or 768px (the panel's Words and Sentences tabs and Settings are phases 5–6).
- **4b. The More sheet** has Bookmark this sentence, Practice mode (Listening, Shadowing, Dictation) and Playback speed above Reset, every button ≥ 40px. Its status line is two lines on a narrow phone ("Sentence 9 / 30" in bold, then the accuracy); it broke mid-phrase at 320px.
- **4c. The round's number** shows on a phone: "Round 2", and "#2" below 360px so the video's title keeps some room (still "Round 2" to screen readers).
- **4d. Every panel tab is named**: Script, Words, Sentences (Evaluate in Shadowing). In a narrow tab the name sits under its icon and count, from 7.5rem beside them; all three whole from 320px. The word tab is "Words" now (it was "Vocabulary", shown only when selected).
- **4e. The back arrow** returns to the page the learner came from, using the browser's Back, so My Learning's scroll and filters come back; "Back to My Learning", "Back to Bookmarks" and so on. Opened directly or reloaded: "Back to Dashboard" (it went to `/`). AppChrome notes each page as it's shown (`src/lib/navigation/previousPage.ts`).
- **4f. The last sentence's cards** show only after a first answer with mistakes (D7). On a phone they're one line ("Sentence 6 · 2 words wrong at first, then corrected · See what"), opening on a tap; from 768px they're open.
- **The streak, revised (D8, 2026-12-05).** On a phone the streak is the control bar's animated tile, 36px, on the input box's top-left corner (it was a plain "2 in a row" badge), with the same levels, colours and effects as on desktop; its rings aren't clipped (the stage leaves at least 12px above it). On every width the tile shows the number alone ("in a row" beside it is gone); hovering it shows "2 correct answers in a row", and screen readers hear that. The verdict line says the streak for the moment before the next sentence: "✓ Correct on the first try · 2 in a row" (from 2).
- The earlier phases still hold: loading shifts at most 0.005 in every mode and width; no text below 12px or 4.5:1, no all-caps and nothing cut off in any state from 320px (at 320px the bar had two elements past the edge before).

Tests: `practice-phone-controls.test.tsx` (where the learner came from; the back arrow both ways; the cards' phone toggle), `practice-report-layout.test.tsx` (the More sheet: bookmark, speed, mode, its order; the tabs' names), and the tests the new labels changed (`vocabularyPanel`, the round menu's label, Shadowing's counter, the cards' heading).

## 7. Phase 5: Settings

- **Grouped:** **Practice** (mode: Watch & listen / Shadowing / Dictation, at the top; Easy / Hard; Auto-advance), **Display** (Hide video, a switch; video size), **Script** (load a file, versions, then the three Regenerate actions as quiet secondary buttons; "Regenerate script" and "Load a file", which replace the script and the session's progress, ask in the app's `ConfirmDialog` instead of the browser's plain `window.confirm()` they use today), **Keyboard shortcuts** (desktop only, closed until opened).
- **Audio mode becomes "Hide video"** (D5): a switch showing On/Off, remembered per learner (today it resets on every visit), and the hidden video shrinks to a thin bar with the play position instead of a 16:9 dark cover, so a phone gains about 210px above the input. Why keep it: many videos have subtitles burned into the picture, and lips can be read; hiding the video makes the learner listen.
- **Zen mode goes** (D5): Fullscreen (header), the Large video size and the panel toggle already do what it does. Removed: the Settings button, the Z shortcut and Esc to leave it (and their lines in the shortcut lists), the darkened backdrop, its exit button, `RoundMenu`'s "zen" style and the panel's Zen positions (about 38 places across `page.tsx`, `DefaultLayout`, `RoundMenu`, `SettingsDrawer`, `useKeyboardShortcuts`, `ProgressBar`); tests updated (`practice-report-layout`, `resumePlayback`, `roundMenu`). A learner who used it loses the one-key "everything out of the way": see D6.
- Segments and switches 40px tall on touch screens; section labels per phase 1; the mode cards no longer a card inside the drawer.

Check: every setting does what it did (tests per control); Hide video is remembered across visits and its bar keeps the page from jumping; nothing refers to Zen mode any more (code, shortcut lists, tests); Settings fits a 390×844 phone without the mode switch being below the fold.

**Results (2026-12-05).**
- **Grouped.** Settings reads Practice, Display, Script, then Keyboard shortcuts. Each group's heading is amber and bold with an icon (a cap, a screen, a page, a keyboard), and its settings sit in a card, one row each with a line between them, so a heading can't be taken for a setting (D11; at first the headings were white like the settings' names).
  - **Practice:** Difficulty (Easy / Hard); then Auto-advance, Sound effects and Auto Word Match as switches; Shadowing's usage box when it applies. No mode switch (D9, below).
  - **Display:** Hide video, then Video size.
  - **Script:** Load a .srt or .vtt file and Script versions first; then a line ("If the script, its translation or its highlighted words look wrong, make them again:") and the three Regenerate actions as quiet rows with an icon in their own card (they were amber, like the main actions).
  - **Keyboard shortcuts:** from 768px only, closed until opened.
  - The "card inside the drawer" is gone.
- **The mode is no longer in Settings** (D9, the same day). The control bar has it: the mode button on wide screens, and Practice mode in More on a phone (4b). Before practice starts in Dictation there's no control bar yet, so the ready card has a line, "Or switch to: Listening · Shadowing", with two outlined buttons that stay together. On a narrow card the label goes on the line above them. They're 40px to touch on a phone, and the card doesn't jump while it loads (0–0.001).
- **Switches show their state.** On/off settings are switches with a track (amber and to the right when on) that screen readers hear as on or off. Before, Audio and Zen mode were plain buttons with a sparkle, and Auto-advance said "On"/"Off" as text.
- **Asking first.** "Regenerate script" and "Load a .srt or .vtt file" (when there's a script to replace) ask in the app's dialog, dark on this page ("Regenerate the script?", "Replace the script with a file?"), not the browser's `confirm()`. Escape closes only the question; Settings stays open. `ConfirmDialog` has a `tone="dark"` for this.
- **Hide video** (D5) is a switch in Display, remembered across visits (`dictation.hide-video`).
  - It covers the video as Audio mode did. The box keeps its 16:9 size, so nothing on the page moves when it's switched (D10). The cover's box now says "Video hidden · 00:25 / 02:10" and has a "Show video" button; it said "Audio focus mode is enabled. Video is hidden." The player plays on, unseen.
  - First built as a 48px bar, which moved the input up 132–420px. That moved too much when switched, so it went back to the cover (D10). With the cover, the early script in a route `layout.tsx` that kept the bar from jumping on load wasn't needed any more, and it's gone; opening the page with it on doesn't jump (0–0.002).
- **Zen mode is gone** (D5): the Settings button, Z and Esc (and their lines in the shortcut lists), the dark backdrop, the exit button and the Zen round menu, the panel's Zen position and the second panel button. Also gone: `ProgressBar`'s "zen" tone, and the video's larger Zen height (72vh).
- **Fullscreen hides the top bar** (D6). It slides up out of view. It comes back when the pointer reaches the top edge (it stays while the pointer is on it) or a key moves focus into it, then leaves again. The Fullscreen button's tooltip says so. Esc leaves fullscreen as before, and the bar is back in place.
- **Touch.** Every setting is at least 40px to touch on a phone: switches, the choices, the Script buttons, Close and Dismiss.
- **Checked:**
  - **Browser** (`p5practice`) at 320, 390, 768 and 1440px:
    - Settings has no text below 12px, nothing below 4.5:1 and no all caps; that includes the bar, the question and the open shortcuts.
    - Nothing in Settings scrolls sideways, and Z does nothing.
    - Fullscreen was checked at 1440px.
  - **Tests:** six new tests in `practice-report-layout`:
    - the groups;
    - Hide video (the cover, nothing moves, remembered, Show video);
    - remembered on the next visit;
    - Regenerate asks in the app's dialog;
    - Load a file asks first;
    - Z does nothing.

  The Zen round-menu test became "Z does nothing".

## 8. Phase 6: side panel

- **Script:** "0:21 · Sentence 6" at 12px, readable colour (phases 1a–c); the current sentence's highlight unchanged.
- **Words:** the filter chips get touch areas; the "Word" badge only on phrases ("Phrase"), since most entries are words; the translation in `--text` muted, not the accent.
- **Sentences:** "Saved to Vocabulary" and "Bookmarks" as the two headings (sentence case); a bookmark row like the Bookmarks page's card (note icon, "Jump to this spot", touch areas for Edit and Remove).

Check: the three tabs at 390 and 1440px: text, contrast, touch areas; jumping to a bookmark still seeks the video.

**Results (2026-12-05).**
- **Script:** unchanged; phase 1 had already made its labels "0:21 · Sentence 6" at 12px in a readable colour.
- **The tabs:** the open tab no longer cuts its name off on a phone. At 390px it put the icon beside the name from 120px wide and showed "Sentenc…"; now it does that only from 152px, so on a phone, and in the desktop panel, every tab stacks its icon over its name, as the desktop already did. The tab's content starts 8px below the tabs (it touched them).
- **Words:**
  - Only a phrase has a badge, "Phrase", in a quiet outline. Before, every row had an amber "Word" or "Phrase".
  - The translation is muted grey, not amber; the sentence under it is the fainter grey, at 12px.
  - The All / Words / Phrases chips are 30px tall and 40px to touch on a phone (26px before), and so are the search's clear button and "Clear search".
- **Sentences:**
  - Two named lists, each with an icon, a count and a line saying what it holds: **Saved to Vocabulary** ("Sentences you saved to review on the Vocabulary page.", a book) and **Bookmarks** ("Spots in this video to come back to.", a bookmark). Before: "Saved sentences" and "Bookmarks", small grey labels.
  - **One card for both,** like the Bookmarks page's in the dark theme (`PanelCard.tsx`): "Sentence 4" and a Remove button (a bin, 32px, 40px to touch) on top, the sentence at 14px, then "Jump to this spot". Before, a bookmark's only way back was its amber "Sentence 4" link (16px tall), with a 20px "Edit" and a 20×20 "×".
  - **A bookmark's note** shows with a note icon; tapping it edits it, and a bookmark without one says "Add note" (the 20px Edit button is gone).
  - **A saved sentence** shows once: it was shown twice, as the term and as its sentence. It has no "Sentence" badge (the list's name says it), shows its translation and note, and gets "Jump to this spot" too.
  - The lists no longer scroll inside the tab (each was capped at 208px with its own scrollbar); the tab scrolls as one.
  - Empty lists say how to fill them: "Select words in the script, then choose Sentence." and "Use the bookmark button to save a sentence for later."
- **Checked:**
  - **Browser** (`p6panel`, sample data plus a phrase, a saved sentence and notes) at 320, 390, 768 and 1440px:
    - each tab, and a bookmark's note being edited: no text below 12px, nothing below 4.5:1, no all caps; everything 40px to touch on a phone;
    - no tab name cut off with any tab open;
    - jumping to a bookmark moves the practice to its sentence ("10/30").
  - **Tests:** `sentencesTab.test.tsx` (new, 7 tests): the two lists' names, counts and lines; a saved sentence once; Jump; Remove; editing and adding a note; no emoji; the empty lists. `vocabularyPanel`: only a phrase has a badge.

## 9. Not in this plan

- The redesign's phase 3 (Theater and Focus layouts, a mode switcher popup).
- Splitting `page.tsx` (2,387 lines): a refactor of its own, with its own risk.
- A light theme for the player, or the app's dark mode.
- Shadowing's scoring views (only phase 1's text rules reach them), the report dialogs (`PracticeReportView`, already polished as part of the report page in tabs-plan 4b), the New round dialog.

## 10. Every phase

1. `npm run lint`, `npm run build`, `npm test`.
2. Browser (the stand-in player and sample data from this audit): 320, 390, 768, 1024, 1440px; each state in §1; reduced motion; keyboard shortcuts still work; touch areas ≥ 40px.
3. Before/after numbers for the rows of §1 the phase touches.
4. Docs in the same commit: `dictation-player-redesign-plan.md` (what changed in its theme), the design guide where a rule is new, and this file's status.

## 11. Decisions

| # | Question | Proposed |
|---|---|---|
| D1 | Keep the dark/amber player theme, or move the page to the app's light theme? | **Keep dark** (approved in the redesign; video pages read better dark). This plan fixes it from within |
| D2 | Hint: one tap shows the first letters (3c), or keep "Need a hint? → Show hint"? | **One tap** |
| D3 | Back arrow: back to where you came from, or always the Dashboard? | **Where you came from** (My Learning when you started there), the Dashboard when opened directly |
| D4 | Panel tabs: names with the icons, or icons only as now? | **Names** ("Script", "Words 5", "Sentences 2") |
| D5 | Audio mode and Zen mode: worth keeping? | **Approved 2026-12-04:** keep Audio mode as a remembered "Hide video" switch that shrinks the video to a bar; remove Zen mode (duplicates Fullscreen, Large and the panel toggle) (§7) |
| D6 | Should Fullscreen also hide the top bar (what Zen mode added)? | **Yes** (2026-12-04): one button clears the screen |
| D7 | Keep the last sentence's cards (Correct sentence / Your answer)? | **Keep, only after a first answer with mistakes; one line on a phone, tap to open** (2026-12-05) (§6, 4f) |
| D8 | The streak on a phone: the same animation as desktop? | **Yes** (2026-12-05): the animated tile on the input box's corner, the number alone everywhere, its meaning on hover, the count in the verdict line |
| D9 | Keep the mode switch in Settings, now that the control bar has it? | **No** (2026-12-05): out of Settings; the Dictation ready card, which comes before the control bar, gets "Or switch to: Listening · Shadowing" |
| D10 | Hide video: a 48px bar (the input moves up) or the 16:9 cover? | **The cover** (2026-12-05): the bar moved the page too much when switched |
| D11 | Settings' group headings looked like settings | **Keep the names**, make them amber with an icon and put each group's settings in a card (2026-12-05) |
