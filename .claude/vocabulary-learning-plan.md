# Vocabulary learning: a better review schedule, and word games: plan

Status: **approved 2026-12-10** (§7: every recommendation, as proposed). V0 run on production the same day (§3).
**V1 built 2026-12-10, not deployed** (§8): apply migration `052`, then deploy the code. **Next: V2's mockups.**

## 0. Summary

- **The review feature is barely used.** V0 found one learner with 377 saved words:
  - 333 have never been reviewed;
  - all 377 are due now;
  - there hasn't been a graded review since the review log started (`046`).

  A queue that is "377 due" on day one is a reason to never start. The cap on new words and the games are there to
  fix that, as much as the scheduler is.
- **The plan has two parts:**
  1. **A better schedule (V1):**
     - FSRS (Anki's current scheduler) through `ts-fsrs`, at 90%;
     - re-practice 1 and 10 minutes after a miss;
     - 10 new words a day;
     - every word starts fresh in FSRS, because there is no graded history to carry over.
  2. **Games that feed the same schedule (V2–V5):**
     - "Meet the word" first, for new words;
     - then Listen & Catch, Word Rain, Sentence Builder, the two Gemini games, and Daily Boss.

     Each game is designed in full (§4.4), and mocked up as a clickable page for the owner's approval before it is
     built.
- **The schedule decides which words come up; the game decides how they are asked.** A game result is a grade on the
  same schedule. Recognition-only games can't push a word out to a long interval. XP rules don't change.

## 1. What the research says

| Rule | What it means here |
|---|---|
| **R1, recall beats rereading.** Retrieving a word from memory makes it stick better than seeing it again. Effortful but successful retrieval helps most. | Every game makes the learner produce or choose the word; none just shows it. Choosing from options is weaker than typing, so it counts for less (§4.1, G3). |
| **R2, spacing.** Review just before forgetting, with gaps that grow. FSRS schedules for a chosen "desired retention", the chance you still remember at review time. Anki's FSRS docs suggest 90% to start; higher means more reviews. Anki says FSRS needs fewer reviews than its SM-2 scheduler for the same retention. | FSRS through `ts-fsrs`, at 90% (§4.2). |
| **R3, context.** Retrieval helps as much as rich context does. Isolated word pairs aren't enough. | Every saved word has its real sentence and video. Games use them: the clip, the sentence, a new sentence. |
| **R4, using beats recognising.** In the involvement load research, writing a sentence with a word beats a fill-in, and a fill-in beats reading. | Games climb a ladder: recognise, then recall, then recall in a new context, then use (§4.4, the mix in §4.4.8). The schedule picks the step from how well the word is known. |
| **R5, a failed word comes back soon.** Anki's learning steps bring it back after about 1 and 10 minutes. | Learning and relearning steps in the same session (§4.2). |
| **R6, a steady load.** A cap on new words a day keeps reviews from piling up. | A daily limit on new words (§4.2). |
| **R7, one card, one thing.** | A game asks about one word at a time, even when it shows the whole sentence. |

Sources:
- [Anki FAQ: which spaced repetition algorithm](https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm)
- [FSRS4Anki docs](https://docsearch.algolia.com/mcp/docs/repo/open-spaced-repetition/fsrs4anki)
- [ts-fsrs](https://open-spaced-repetition.github.io/ts-fsrs) ([npm](https://npmjs.com/package/ts-fsrs)): the
  official TypeScript FSRS, targeting FSRS-6; Node.js 20 or later.
- [Spaced repetition benchmark](https://expertium.github.io/Benchmark.html)
- [Involvement Load Hypothesis, systematic review](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9598591/)
- [Repeated retrieval in L2 vocabulary](https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/does-repeated-practice-make-perfect-the-effects-of-withinsession-repeated-retrieval-on-second-language-vocabulary-learning/F14BA8A576CD2563D14CEA46E35D842E)
- [Retrieval and contextual word learning](https://pmc.ncbi.nlm.nih.gov/articles/PMC9285746)

## 2. What the app does today

### 2.1 How it works

- **Scheduler:** `src/lib/utils/srs.ts`, `computeNextReview`. It runs on the server in `POST /api/vocabulary/review`,
  so a client can't choose its own intervals. `fn_record_vocabulary_review` (`046`) stores the new state and adds a
  row to `vocabulary_reviews`, in one transaction.
- **Word state:** `vocabulary_items` has `next_review_at`, `interval_days`, `ease_factor` (starts at 2.5, never below
  1.3), `repetitions` and `last_reviewed_at` (`003`).
- **Status badge:** New (never reviewed), Due or Learning (`getVocabularyLearningStatus`).
- **Queue:** `GET /api/vocabulary/review` returns 20 words with `next_review_at <= now()`, oldest first. New and due
  words are mixed. The route says due-first ordering is a deferred decision.
- **Where reviews happen:** `/vocabulary/review` and the Dashboard's `VocabularyDeck`, with the same queue and cards.
  - There are two card fronts (`ReviewCard`, `reviewControls`): **Fill the gap**, the learner's own sentence with the
    word blanked, and **Meaning**, the word itself.
  - Grades: Again, Hard, Good, Easy (keys 1–4). Space or Enter flips the card.
- **Review log:** `vocabulary_reviews` stores one row per grade, with its time and time zone. Older rows are
  `backfilled`: no grade, just "reviewed once".
- **Rewards** (`048`–`050`):
  - **XP:** +3 for the first review of a word in a local day, for up to 20 words a day.
  - **Streaks, achievements and leagues** count days with reviews.
  - Playing games can't farm XP, because the XP rule pays per word per day.
- **What a word carries:** its sentence (`sentence_context`), Vietnamese translation, definition, phonetic spelling,
  part of speech, image, word audio (Azure TTS, cached), and the video, sentence number, version and start time
  (`051`).

### 2.2 Gaps

| | Gap | Effect |
|---|---|---|
| P1 | "Again" sets the interval to 0, so the word is just due today. There are no minute steps. | A missed word may not come back in the same session, or it comes back at the end of a queue of 20. |
| P2 | Ease only goes down: Again −0.3, Hard −0.15, and only Easy raises it. | A word once marked hard keeps short intervals for good ("ease hell"). V0 counts words at the floor. |
| P3 | Fixed first steps (1 day, then 6), and no randomness in the gaps. | Words saved on the same day keep coming due on the same day. |
| P4 | No credit for remembering an overdue word. | A word remembered after a long break gets the same next gap as one reviewed on time. |
| P5 | No limit on new words, and new and due words are mixed by date. | Saving 30 words on one video means 30 more to review the next day. |
| P6 | Every grade is the learner's own opinion. | There's nothing to check it against. Games give results the app measures. |

## 3. V0, the count: results

`supabase/checks/vocabulary_review_baseline.sql` (read-only). Checked on a PGlite fixture (36 of 36 values as
expected), then **run on production by the owner, 2026-12-10:**

| Section | Result |
|---|---|
| words | **377 saved words, 1 learner.** 333 never reviewed. None saved in the last 30 days. |
| due | **All 377 due now:** 333 never reviewed, and 44 reviewed before. All 44 are overdue by 30+ days. Nothing comes due in the next 7 days, because everything already is. |
| schedule | The 44 reviewed words have short intervals: 13 at 0 days (last grade Again) and 31 at 1–6 days. The longest is 1 day. None is at the ease floor, and 29 are below the starting ease. |
| reviews | **0 graded reviews.** The only history is the 44 backfilled rows `046` wrote: the reviews happened before the log existed, and their grades weren't kept. |
| grades, recalled % by gap | Empty: there are no graded reviews to measure. |

**What it changes:**
- **FSRS runs on its default parameters.** There's no personal history to learn from (§6).
- **No history replay.** §4.2's switchover was to replay each word's graded reviews, and there are none. Every word
  starts as an FSRS "new" card on its first review after V1.
  - The 44 reviewed words lose nothing: their SM-2 state is at most 1 day, and they are 30+ days overdue, so they
    are as good as new.
  - They stay in the "due" part of the queue, because they were reviewed before. So day one is 44 due words plus 10
    new ones.
- **Introducing the 333 new words takes about 34 days at 10 a day.** The Vocabulary page says so ("333 words waiting
  · 10 a day"), instead of "377 due".
- **Run V0 again about a month after V1.** That gives the first real grades and forgetting curve, to check 90%
  against.

## 4. Design

### 4.1 One memory model, many ways to practise

- **G1, one schedule.** Every game result becomes a grade (Again, Hard, Good or Easy) for the same word, through the
  same server route as the card review. No game keeps a schedule of its own.
- **G2, the server decides what counts.**
  - **A result reschedules a word only when the word is due, new, or in a learning step.**
  - **Otherwise it's logged as practice** (`scheduled = false`) and doesn't move the word's next review: for example,
    a word played twice in a day, or "extra practice" when nothing is due.
  - The client never says which kind a result is.
- **G3, the game type caps the grade:**
  - **Recognition** (choosing from options): at most Hard for a word already learned. For a new word, it's the first
    step into learning.
  - **Recall** (typing or building it): up to Easy.
  - **A hint, a replay, or a second try** lowers the grade one step.
- **G4, the grade comes from the result,** not a button:
  - wrong, or gave up: Again;
  - right on the second try or after a hint: Hard;
  - right: Good;
  - right, first try, no help, and faster than the learner's own median for that game: Easy.

  The median comes from `response_ms` and needs 10 or more results in that game; until then there's no Easy. Never a
  fixed timer.
- **G5, nothing is lost by leaving.** Each answer is saved as it's given, with a client-made id so a resend is never
  counted twice. Leaving mid-game asks nothing.

### 4.2 The schedule (V1)

- **FSRS through `ts-fsrs`,** computed on the server as today:
  - desired retention: 90%, fixed;
  - learning steps: 1 and 10 minutes; relearning step: 10 minutes;
  - randomness in the gaps (FSRS's "fuzz") on;
  - longest interval: 1 year;
  - default parameters (§3).
  - Before adding it, check: the package's licence; Node 20 on the host; that it stays out of the browser bundle.
- **The queue,** one shared function used by the review route, the Vocabulary page's counts and the Dashboard deck
  (replacing `isVocabularyItemReviewable`'s rule):
  1. learning and relearning steps that are due (they come back within the session);
  2. due reviews, the most likely to be forgotten first;
  3. new words, up to **10 a day**, fixed. "A day" is the learner's local day, the same as for XP and streaks.

  When the queue is empty: "All done for today." Extra practice is offered (G2), never more new words.
- **The grade buttons show FSRS's next gap for each grade,** as today (`formatReviewInterval`).
- **Migration `052`:**
  - **`vocabulary_items` gets FSRS's state:** `fsrs_stability`, `fsrs_difficulty`, `fsrs_state` (new, learning,
    review, relearning), `fsrs_lapses` and `fsrs_step`. All are nullable: null means "not yet reviewed under FSRS",
    which the server treats as a new card.
  - **The SM-2 columns stay**, for old tabs and rollback. `next_review_at` stays the one due date every screen reads.
  - **`vocabulary_reviews` gets:**
    - `source` (`card`, `meet`, `listen`, `rain`, `builder`, `new_scene`, `write`, `say`; default `card`);
    - `response_ms` (nullable);
    - `scheduled` (default true);
    - `client_review_id` (unique per user, for G5).
  - **A new function, `fn_record_vocabulary_review_v2`,** stores the FSRS state and the log row in one transaction,
    and returns the same row on a resent `client_review_id`. `046`'s function stays until no old tab can call it.
- **Status badges** (New, Learning, Due) are worked out from the same queue rule, so a badge never disagrees with the
  queue.

### 4.3 The game frame (V2, shared by every game)

**Where games live:**
- **`/vocabulary/play`:** the game picker.
  - A navy hero at the top, "Today: 44 to review · 10 new". Its one amber action is **Play today's words**, which
    picks the games itself (Daily Boss from V5; before that, the best single game for the queue).
  - Below it, one white card per game, each with:
    - a small illustration (inline SVG, drawn for the app, no stock art);
    - its name and one line of what you do;
    - the ladder step it trains;
    - how many of today's words it can use ("12 words ready"), or why it can't be played yet ("Needs words you've
      met").
- **`/vocabulary/play/[game]`:** one game. It has its own top bar, like `/vocabulary/review`, and isn't a tab route.
- **Entry points:**
  - the Vocabulary page's review hero gets **Play** beside **Review**;
  - the Dashboard's vocabulary deck gets a **Play** link;
  - the plain card review stays.

**One screen layout for every game**, phone first, from 320 px:
- **Top bar:**
  - **✕ Leave**, on the left;
  - **progress:** "Word 3 of 12" (sans, `tabular-nums`), with a thin bar under the top bar (`bg-line` track,
    `bg-primary-600` fill; one-shot slide on change);
  - **hearts:** Daily Boss and Word Rain only;
  - **combo:** "×3", in `reward`. It appears from 3 right in a row.
  - **🔈 sound toggle:** off by default, remembered per device.
- **The stage:** the navy hero surface (`HERO_SURFACE_STYLE`), the page's one dark moment. It holds the prompt: the
  sentence with its gap, the falling word, the clip.
- **The answer area:** white, below the stage. It holds the input, option buttons or tiles, at least 48 px tall on
  touch.
- **The feedback sheet:** slides up from the bottom over the answer area after each answer (`animate-pop-in`, origin
  bottom, 200 ms).
  - **Right:** a `success` tint and a check.
    - It shows the word, its meaning and the full sentence, with ▶ to hear the clip.
    - It moves on by itself after 900 ms, unless the learner taps "Stay". "Pause after each word" in the game's ⋯
      menu turns this off.
  - **Wrong:** a `danger`-tinted border with `danger-ink` text.
    - It shows "The word was **resilient**" and the learner's answer struck through, as on the Mistakes page.
    - It waits for **Got it** (Enter).
- **The end screen:** a white card on the page.
  - **The run:**
    - words played;
    - right first time, as "9 of 12" (mono);
    - best combo;
    - the new words met.
  - **What changed:** "5 words now due in 3+ days", in plain words. FSRS's numbers are never shown.
  - **XP:** from the existing rules, with the existing `animate-xp-gain` float.
  - **Actions:** **Play again** (the next words in the queue) and **Back to Vocabulary**.
  - **A perfect run** gets `ConfettiBurst` and a toast.

**Motion** (design guide §6):
- Motion only on a change: an answer, a combo step, the sheet.
- **Right:** the check pops in (`POP_IN`), and the combo counter bumps (`BUMP`).
- **Wrong:** the input shakes once, 300 ms. This is a new one-shot keyframe, `SHAKE`, in `src/lib/motion.ts`.
- Nothing loops, except a game's core movement (Word Rain's falling) while a run is live.
- **Under reduced motion, nothing moves:** feedback appears in place, and Word Rain plays in its still mode (§4.4).

**Sound** (off by default):
- short tones from `src/lib/utils/chime.ts`:
  - right: two rising notes;
  - wrong: one low note;
  - combo of 5 and 10: a three-note run;
  - end of run: a short chord.
- No music, nothing looping, and never over a playing clip.

**Keyboard and screen readers:**
- **Keys:**
  - Enter checks, and Enter again continues;
  - 1–4 pick an option;
  - Space replays the clip, but not while typing;
  - Esc leaves.
  - Hints are shown on desktop only (`pointer-coarse:hidden`).
- **Screen readers:**
  - every result is announced in a polite live region ("Right. Resilient: kiên cường");
  - every control is a real button with a name that says what it does;
  - timed games always have an untimed way to play.

**Phone keyboard:**
- In typing games, the input stays above the on-screen keyboard (`visualViewport`), and the stage shrinks, not the
  answer area.
- The page doesn't jump when the keyboard opens or closes.
- Autocorrect, autocapitalise and spellcheck are off on answer inputs.

**Data:**
- **`GET /api/vocabulary/play?game=<id>&size=12`.** The server picks words by the queue (§4.2) and keeps those the
  game can use. Each word comes with what that game needs:
  - the clip (§4.4.2);
  - wrong options (§4.4.3);
  - tiles (§4.4.4);
  - a generated sentence (§4.4.5).
- **Answers post to `POST /api/vocabulary/review`,** with `source`, `responseMs` and `clientReviewId`. The server
  applies G2 and G3, so the client can't claim a higher grade than the game allows.

**How a session runs (V1's learning steps):**
- A word answered Again comes back after the 1-minute step, in the same run.
- A run of 12 words can play more than 12 rounds: the progress says "Word 3 of 12 · 2 coming back".

### 4.4 Each game in detail

Each game below is designed in full, and mocked up as a clickable page for the owner's approval before it is built.

#### 4.4.1 Meet the word (V2): new words only

- **Purpose:** you can't recall a word you've never learned. Every new word is met once before any game tests it.
- **Screen:**
  - **On the stage:**
    - the word, large (`text-3xl` bold, white);
    - its phonetic spelling (mono, slate-300);
    - part of speech as a chip;
    - 🔊 to hear the word (the cached Azure TTS audio).
  - **Below the stage:**
    - the Vietnamese translation;
    - the definition;
    - the saved image, if there is one;
    - the learner's own sentence, with the word highlighted (`mark`, primary tint);
    - **▶ Hear it in the video:** the clip (§4.4.2).
- **Flow:** read and listen, then **Got it** to continue. Then one quick check: the sentence with a gap and the first
  letter shown; type the word.
  - Right: the word enters learning (Good, `source = meet`). It comes back at 1 and 10 minutes, in whatever game the
    run is playing.
  - Wrong: the answer is shown, and the word enters learning as Again.
- **New words are met in pairs** (a run of 12 has at most 10 new words, met two at a time between other words), so a
  run never starts with ten introductions in a row.

#### 4.4.2 Listen & Catch (V2): recall, then hear it

- **The idea:** the learner's own sentence with the word missing, on the stage. First recall it from context. Then
  the video plays the real moment as a reward, or as a second chance.
- **Why not bleep the word in the video:** the app can't change YouTube's audio, and it only knows each sentence's
  start and end, not each word's. So the clip always plays the whole sentence, and is used after the first try
  (feedback), or as the help that costs a grade (second try).
- **Screen:**
  - **On the stage:**
    - the sentence, large (`text-xl`, white), with the word replaced by a gap the word's length (underscores in a
      `rounded-md bg-white/10` box);
    - the word's Vietnamese translation, small, under it, as the hint;
    - a small 16:9 thumbnail of the video, dimmed, with ▶. It isn't playable before the first try.
  - **Answer area:** one input ("Type the missing word"), and **Check**. Below it, a quiet link: **I don't know**,
    which counts as a miss.
- **Flow:**
  1. **Type it.** Right (the dictation checker's rules: case, punctuation and accents ignored; `checkAnswer` in
     `src/lib/utils/text.ts`):
     - Good, or Easy if fast;
     - the sheet slides up and **the clip plays once**, with the word lighting up in the sentence. Hearing it right
       after recalling it is the reward.
  2. **A near miss** (one letter off, `hasSpellingError`): "Almost: check the spelling". One more try, and right
     then is Hard.
  3. **Wrong, or I don't know:** the clip plays now, and the sentence stays gapped. "Listen and try again." Right
     after listening is Hard; wrong again is Again, and the answer is shown.
- **The clip:**
  - **The player:** the existing `YouTubePlayer` in a small frame on the stage. Muted autoplay is never relied on:
    the clip starts from the learner's tap or answer.
  - **Where it starts and stops:** it seeks to the sentence's start (`start_sec` from `051`, or the sentence found
    by `resolveSavedSentence` when the word has no version), and pauses at the sentence's end plus 0.3 s.
  - **Replay:** ▶ is always there once allowed. Before the first try, replay counts as the help (Hard at best).
  - **No clip** (video unavailable, no matching sentence, or the player fails to load within 5 s): the word's TTS
    audio plays instead, with "Video not available: hearing the word instead". The game never waits on YouTube.
- **Edge cases:**
  - a word saved as a phrase ("take off"): the gap covers the whole phrase, and the answer accepts the phrase;
  - the word appears twice in its sentence: both gaps;
  - a sentence the learner edited so the word isn't in it: the game falls back to Meet's check (first letter
    shown).

#### 4.4.3 Word Rain (V3): recognise, fast

- **The idea:** a word falls down the stage. Tap its meaning before it lands. Fast, light, good for a short break.
- **Screen:**
  - **On the stage:** one word at a time falls from the top in a white pill (`rounded-full bg-white px-4 py-2
    text-hero font-bold`). The bottom edge of the stage is "the ground", a thin `reward` line.
  - **Answer area:** four meaning buttons in a 2×2 grid. Vietnamese is the default; a ⋯ menu switches to English
    definitions.
- **Flow:**
  1. **The word falls,** taking 6 s at the start. Every 5 right answers in a row take 0.5 s off, down to 3 s.
  2. **A right tap:** the pill bursts into a few dots (one-shot, 250 ms), the combo goes up, and the next word starts
     at once.
  3. **A wrong tap:** the wrong button gets a `danger` border, and the right one is outlined in `success`. The word
     stays and keeps falling, so the learner can still tap the right one: Hard at best (G3).
  4. **The word lands:** one heart is lost (3 per run), with the right answer shown for 1.2 s. Again.
  5. **The run ends** after 12 words or 0 hearts. With 0 hearts, the words not yet played go back to the queue,
     ungraded.
- **Wrong options:**
  - 3 of the learner's own other words, the same part of speech when possible;
  - never a word with the same meaning, or one whose meaning contains this one's;
  - Gemini isn't used.
  - It needs 4 or more saved words with meanings; until then, Word Rain isn't offered.
- **Grades (recognition, G3):** a new word met in this run enters learning; a learned word gets at most Hard, and a
  miss is Again.
- **Still mode** (reduced motion, or picked in ⋯ as "Calm"): the word doesn't move. It sits on the stage with a
  number counting down (6, 5, 4…), and with "Calm" the count is off entirely. Same grades.
- **Performance:** the fall is one CSS `transform: translateY` animation per word, on the compositor. No
  `requestAnimationFrame` loop, and no layout changes while it falls.

#### 4.4.4 Sentence Builder (V3): rebuild your sentence

- **The idea:** your saved sentence, cut into pieces and shuffled. Put it back together. The target word's piece is
  one of them, so the word is recalled in its place in the sentence.
- **Screen:**
  - **On the stage:** "Rebuild your sentence with **resilient**", with the word's Vietnamese translation under it.
    Only the word's translation is stored with a saved word, not the sentence's.
  - **Answer area:**
    - **a "build line":** empty slots, one per piece, `border-dashed border-line`;
    - **under it, the shuffled pieces:** white tiles with `border-line` and `press`.
- **Flow:**
  - Tap a piece to move it to the next empty slot; tap a placed piece to send it back. On desktop the pieces can also
    be dragged, but tapping is the main way.
  - **Check** when every slot is full:
    - right pieces in the right place turn `success`;
    - wrong ones turn `danger` and jump back to the pool;
    - one more try.
  - **Grades:**
    - right first time: Good;
    - right on the second try: Hard;
    - wrong twice, or **Show me**: Again, with the sentence shown in order and the target word highlighted.
- **Pieces:**
  - The sentence is split into 4–8 pieces. Short sentences split into words; long ones into phrases, at punctuation
    and every 2–3 words.
  - The target word is always a piece of its own.
  - Repeated pieces ("the" twice) are interchangeable when checking.
  - Sentences over 25 words aren't used. The word goes to another game.
- **Grade cap:** Good. Order is partly guessable, so a first-time win isn't strong enough for Easy.

#### 4.4.5 Same Word, New Scene (V4): the word in a sentence you've never seen

- **The idea:** knowing a word means knowing it outside the one sentence it was saved from. Gemini writes a new,
  short sentence with the word in the same sense, and the learner fills the gap.
- **Screen:** the same as Listen & Catch, without the video:
  - a small "New sentence" chip on the stage;
  - after answering, the sheet shows the new sentence and the learner's own one, one under the other.
- **The sentences:**
  - Gemini makes three once per word, when the word reaches about a week of stability, using the saved sentence to
    pin the sense.
  - They are stored in a new owner-only table, `vocabulary_examples`, with the item, the text, the model, the time
    and a `flagged` flag.
  - **A generated sentence is kept only if it:** contains the word, or a form of it the checker accepts; is 6–20
    words long; and isn't the saved sentence.
  - **⚑ This sentence is wrong** (in the sheet) flags it, and it isn't used again.
- **Flow and grades:** as Listen & Catch steps 1–3, without the clip. The help is the first letter, which costs a
  grade step.
- **Cost:** one Gemini call per word, once. If it fails, the word plays in another game and generation is retried
  the next day.

#### 4.4.6 Write It (V4): use the word yourself

- **The idea:** the strongest step on the ladder. Write your own sentence with the word.
- **Who gets it:** only words with 3+ weeks of stability, and at most 2 per run. Writing is slow, and it's meant to
  feel like a final level.
- **Screen:**
  - **On the stage:** the word, its meaning, and "Write a sentence about your own life using **resilient**".
  - **Answer area:** a text area (2–3 lines) and **Check**.
- **Gemini's verdict:**
  - Gemini gets the word, its sense (the saved sentence), and the learner's sentence. It must answer `correct`,
    `partly` or `wrong`, with one line of feedback in Vietnamese.
  - Its answer is validated. An answer outside that shape is a "Couldn't check: try again", never a grade.
  - **Grades:** correct = Good; partly = Hard, with the feedback; wrong = Again, with the feedback and a model sentence.
  - The learner's sentence isn't kept after the check. Only the grade is logged.
- **Limits:** 10 checks a day per learner, with `src/lib/rateLimit.ts` and a server-side count.

#### 4.4.7 Say It (V5): practice only

- **The idea:** say the word, then its sentence, and see the pronunciation score.
- It uses Shadowing's recorder and Azure scoring, so it's under Shadowing's daily quota.
- **Practice only** (`scheduled = false`), because pronunciation isn't memory. It never moves the schedule.
- It's offered on the end screen ("Say today's words") rather than inside runs, because each try costs an Azure
  evaluation.

#### 4.4.8 Daily Boss (V5): today's words as one run

- **The idea:** "Clear today's words" in one sitting of about 5 minutes.
- **The boss** is the day's queue: a bar on the stage, "Today's words: 54 left". Each right answer chips it down
  (one-shot slide).
- **Mix:** the frame picks the game for each word by the ladder:
  - new: Meet, then Word Rain or Sentence Builder;
  - learning: Sentence Builder or Listen & Catch;
  - a few weeks' stability: Listen & Catch or Same Word, New Scene;
  - 3+ weeks: Write It, now and then.

  No more than 3 in a row of one game.
- **Hearts:** 3 for the run.
  - At 0, the run ends kindly: "Good effort: 7 cleared. The rest wait for next time."
  - Nothing is lost (G5).
- **Ending:** every word cleared shows "Today's words: cleared", with a check on the boss bar, `ConfettiBurst` and a
  toast. That's the only celebration in the app for this, once a day, remembered per user in `localStorage`.
- **No extra XP** (decision 6). The run earns what its reviews earn.

## 5. Steps and checks

| Step | What | Checks |
|---|---|---|
| **V0** | The count. | Done: production results in §3. |
| **V1** | **Built 2026-12-10 (§8).** FSRS, learning steps, the queue (10 new a day), `052`, the badges, the "333 waiting · 10 a day" copy. | Jest: the scheduler wrapper (each grade; steps return in minutes; fuzz in bounds; an overdue word recalled gets a longer gap); a word with no FSRS state starts new; queue order and the daily cap, by local day; the route's idempotency. Real-Postgres and PGlite: `052` applies twice; the v2 function's checks, row-level security and resend. Headless: a review where Again brings the word back after 1 minute, the grade buttons showing FSRS's gaps, and the Vocabulary page's counts. |
| **V2** | The game frame (§4.3), Meet the word, Listen & Catch. **The frame and both games are mocked up first**, as a clickable page with every state (right, near miss, wrong, no clip, the end screen) at 390 and 1280 px, and approved by the owner. | Jest: G2–G5 on the server; the play route's choice of words; the checker's near-miss rule; clip start and stop; the no-clip fallback. Headless: phone and desktop runs, keyboard only, reduced motion, a word from an older script version. The before/after report. |
| **V3** | Word Rain and Sentence Builder, mocked up first. | Jest: wrong options are never the answer or a synonym, and come from the learner's own words; recognition capped at Hard; hearts; still mode; splitting into pieces; interchangeable repeats. Headless at 320, 390 and 1280 px; a frame-time check that Word Rain's fall doesn't change the layout. |
| **V4** | `vocabulary_examples`, Same Word New Scene, Write It, mocked up first. | Jest: generated sentences are rejected for each rule; a flag removes one; Gemini's answer is validated, and a bad one is never a grade; the daily limit. Cost per word and per check written down. |
| **V5** | Daily Boss and Say It, mocked up first. | Jest: the mix rules, hearts, a kind end, practice-only scoring. Headless: a full run. |

After each step:
- run lint, the build and `npm test`;
- update the before/after report;
- add real-device checks to `supabase/DEVICE_CHECKLIST.md`: a real phone for every game, with sound and the on-screen
  keyboard.

## 6. Not in this plan

- **Learning the learner's own memory.** FSRS can fit its parameters to one learner's history. There are 0 graded
  reviews today (§3), so everyone uses the defaults. Re-run V0 a month after V1.
- **Words from outside videos** (word lists, imports), and **competitive or multiplayer games**.
- **Changing XP, achievements or leagues for games.**
- **A dark theme for the games:** the design guide has no dark theme yet.

## 7. Decisions (approved by the owner, 2026-12-10)

1. **V0:** run (§3).
2. **FSRS,** through `ts-fsrs`, not SM-2 with fixes.
3. **Desired retention:** 90%, fixed to start.
4. **New words a day:** 10, fixed to start. A learner setting can come later.
5. **Games, in order:** Meet the word and Listen & Catch (V2), then Word Rain and Sentence Builder (V3), then the
   Gemini games (V4), then Daily Boss and Say It (V5).
6. **XP for games:** unchanged.
7. **Every game is designed in full, and mocked up for approval before it is built** (the owner, 2026-12-10: "each
   game … very detailed, smooth, fun, beautiful, modern").

## 8. V1, as built (2026-12-10, not deployed)

**To deploy:** apply `supabase/migrations/052_vocabulary_fsrs.sql` in the SQL editor, then deploy the code. Until 052
is applied the new review route answers 503 and the stats route 500 (it reads `was_new`). After both: device checklist
B13 (`supabase/DEVICE_CHECKLIST.md`).

**What was built:**
- **The scheduler,** `src/lib/vocabulary/schedule.ts` (server only): `ts-fsrs` **5.4.2**, FSRS-6, with §4.2's settings.
  `ts-fsrs` 6.x needs Node 24 and CI runs Node 20, so 5.x (MIT, Node ≥20, same FSRS-6). The build was checked: none of
  the browser files contains it.
- **The queue rules,** `src/lib/vocabulary/reviewQueue.ts` (browser and server): 10 new words a day, the local day,
  learning steps, the grade-button labels, and the session order.
- **`GET /api/vocabulary/review?tz=`:** learning steps due, then due words by lowest recall chance (words with no FSRS
  state first, oldest due first), then new words, and the first 20 of that, each with `review_preview` (seconds per
  grade). It also returns `total`, `newToday`, `newLimit`, `newWaiting`. `?mode=practice`: learned words that aren't
  due, lowest recall chance first, no previews.
- **`POST /api/vocabulary/review`:** computes FSRS from the stored state when the word is new, due or in a step, and
  writes through `fn_record_vocabulary_review_v2`; otherwise sends no state, and the function logs practice. A review
  landing in between (`stale_review_state`) is re-read once, then 409. Takes `source`, `responseMs`, `clientReviewId`.
- **`GET /api/vocabulary/stats?tz=`:** `reviewable` = due + new words still allowed today; adds `newToday`,
  `newLimit`, `newAvailable`. The badges (New, Learning, Due) keep their rule; a word in a step reads Learning until
  its step has passed, then Due, matching the queue.
- **Screens:** the review page and the Dashboard deck keep a missed word in the session and show it again when its
  step has passed (or at once when nothing else is left), marked "Again: another try" on the review page. A retry after
  a failed save resends the same `clientReviewId`. The review page's end: "Keep going" when today's queue is longer
  than the batch; otherwise "All done for today" / "You're all caught up" with "N new words waiting · 10 a day", and
  **Extra practice**. The Vocabulary page's line adds "333 words waiting · 10 a day".
- **Removed:** `src/lib/utils/srs.ts` (SM-2) and `isVocabularyItemReviewable` (it described the old queue).

**Decided while building (not in §4.2):**
- **`vocabulary_reviews.was_new`,** a fifth new column: the review was the word's first scheduled one. The daily cap
  counts these in the learner's local day, so practice and the old SM-2 words never use the allowance.
- **New words come newest saved first.** Words from a video just watched are fresher in memory (R3). The backlog of
  333 is still worked through at 10 a day when nothing new is saved.
- **A learning step counts as due early** (G2): grading a word in a step before its minute has passed still moves its
  schedule, so the session can show it early when nothing else is left (like Anki's "learn ahead").
- **The function, not the route, has the last word on G2:** it re-checks under a row lock and logs practice if the
  word isn't new, due or in a step, whatever the route sent.

**Checks:** Jest: the scheduler (16), the queue rules (14), the review route (19), the stats route (7), the deck and
review page (23 in `review-deck.test.tsx`), and the whole suite. PGlite, 001–051 then `052` twice: 43 checks
(scratch), mirrored in `src/__tests__/integration/vocabulary-fsrs.integration.test.ts` (real PostgreSQL; skipped on
this machine). Headless K1–K4 at 390 and 1280 px, 8 of 8 (`supabase/DEVICE_CHECKLIST.md`), including a real 61-second
wait for the 1-minute step.
