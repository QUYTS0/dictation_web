# Saved words and bookmarks remember their script version: plan

Status: **D1–D3 deployed 2026-12-09 (8f06c4d), after migration `051`; B11 passes on production. D4 (the Mistakes links) deployed 2026-12-09 (24fc8aa); B12 passes. The plan is done.**
Checked against `main` = 1c371e1. **Deploy order** (§10): the dry run, then `051`, then the code.
This closes the last learner-visible gap in `.claude/video-learning-management-plan.md` (§14.5, "jump to source can
drift"). That plan put it off on purpose (§5.7).

> **D0 run on production by the owner, 2026-12-08:**
> - **No bookmarks exist**: the query returned no `bookmarks` rows at all. The bookmark changes carry no data risk.
> - **377 saved words.** 55 are on videos with 2+ versions, and all 55 have the same sentence at their number in 2+
>   versions. So **no word on a multi-version video points at the wrong sentence today**.
> - **43 words (11%) point at a different sentence today**, all on videos with **one** version, and no version
>   matches them. I first read that bucket as hand-edited text. It is more likely the old regenerate:
>   - before Phase 0 (migration 020, Sept 2026), "Regenerate" deleted a script's sentences and wrote new ones **into
>     the same version** (`generate/route.ts` before b52b4b4);
>   - so the version still exists, but its sentence N is now a different sentence.
>
>   The plan as first written left these unlinked, with today's wrong link, so §3 now has a repair pass for them.
>   **D0b** (`supabase/checks/saved_items_drift_unlinked.sql`) counts how many it can repair.
>
> **D0b run on production by the owner, 2026-12-08:**
> - **All 43 had their script rewritten after the word was saved.** That confirms the old in-place regenerate.
> - **12:** the saved sentence is now at exactly one other number. This is an exact repair.
> - **15:** a current sentence contains the saved one, or the reverse. The regeneration merged or split sentences.
> - **10:** the word is in another current sentence.
> - **3:** the sentence at its number still has the word. The link is roughly right already.
> - **3:** none of these.
> - None is past the end of the script, and none has its text at 2+ numbers.
>
> In the 25 merged, split or moved cases, the sentence the link opens today **doesn't contain the saved word**,
> because D0b checks the sentence at the word's own number first. So moving such a word to the only sentence that has
> it can't be worse than today. §3's repair pass has three rules, in order of confidence, and they can repair up to 37
> of the 43.
> - **The other 334 are linked by the backfill**: 279 to their only version, 55 to the current one of several.

## 1. What a learner sees today

A video can have several script versions:
- "Regenerate script" in the practice Settings drawer makes one;
- "Replace the script with a file" makes one;
- the old versions are kept, and one version is current.

The practice page shows one of them. That is the active round's own version if there is an active round, otherwise
the current one (`useDictationSession.ts:154-168, 362`).

A saved word or a bookmark stores only the sentence **number** (`segment_index`) and a copy of the sentence's text. It
doesn't store which version that number belongs to. So after a regeneration with different sentence breaks:

1. **"Jump to this spot" opens the wrong sentence.** The link is `/dictation/<video>?segment=N`.
   - `useSegmentDeepLink.ts` opens sentence N of whatever version the page shows.
   - This affects the Bookmarks page (`bookmarks/page.tsx:329`), the word drawer's source link
     (`VocabularyDetailDrawer.tsx:186`), and the practice page's own saved-word and bookmark cards
     (`LessonSavedItemsList.tsx:183`, `BookmarksList.tsx:101`).
   - It works the other way too: you save during a round on version A, then the round ends and the page shows B.
   - A number past the end of the new script is ignored, and the page just opens at the start.
2. **The bookmark button lies.**
   - The page marks sentence N as bookmarked if any bookmark of the video has number N (`page.tsx:1413`, from
     `useBookmarks`). After a regeneration, B's sentence 5 shows "Bookmarked · tap to remove" because A's sentence 5
     was bookmarked. Tapping it deletes A's bookmark.
   - The database allows one bookmark per number per video (`bookmarks_dedupe_idx`, `006`). A save that matches an
     existing row overwrites its text, time and note (`api/bookmarks/route.ts:74-113`). So two versions can never
     both have a bookmark at the same number.
3. **The card's "Sentence N" header** shows the old number.
4. **Regenerations from before Phase 0 broke links without making a new version.** The old "Regenerate" rewrote a
   script in place. A word saved before that keeps its number, but the one version's sentence at that number changed.
   Today this is the only drift in production: 43 words (D0).

The saved text is never wrong: `sentence_text` and `sentence_context` are copies. Only the link, the number and the
button state are wrong.

## 2. The idea

- Store the script version with each saved word and bookmark, and the sentence's start time.
- When the page shows **the same** version, nothing changes: use the number.
- When it shows **a different** one, open the sentence that is playing at the saved start time. The audio is the
  same video, so times line up across versions even when the sentence breaks don't. Say so in one short line.
- The bookmark button counts only bookmarks from the version on screen.

## 3. Data: migration `051_saved_items_script_version.sql`

```sql
alter table bookmarks
  add column if not exists transcript_id uuid null references transcripts(id) on delete set null;
alter table vocabulary_items
  add column if not exists transcript_id uuid null references transcripts(id) on delete set null,
  add column if not exists start_sec numeric null;   -- bookmarks already have start_sec
```

- **`null` keeps today's meaning:** "version unknown". Old rows, and saves from an old open tab, stay null and behave
  exactly as now.
- **`on delete set null`** matches every other pinned `transcript_id` in the schema. Deleting a version has no route
  or button anyway (§6.9 there).
- **Bookmarks: one per sentence per version.** Drop `bookmarks_dedupe_idx` and add two partial unique indexes, the
  same pattern as `listening_progress` (`026`):
  - `(user_id, video_id, transcript_id, segment_index) where transcript_id is not null`;
  - `(user_id, video_id, segment_index) where transcript_id is null`.
- **Saved words keep their dedupe** `(user, video, segment_index, normalized_term)`. Saving the same word again at
  the same number updates the row, and the update now also moves its version and time to the new save. So the link
  follows the latest save. That merge is rare: the same word at the same number in both versions.
- **Backfill, in the same migration**, for rows with a null `transcript_id`:
  - Find the video's `ready` versions whose sentence at that number has the same text as the saved copy. Case and
    runs of spaces are ignored.
  - If one or more versions match, link the row to the current one if it is among them, otherwise to the newest.
    Matching text at the same number is the same sentence, so any of them is right.
  - For saved words, also copy that sentence's `start_sec`.
  - **Repair pass, for saved words no version matches** (the pre-Phase-0 regenerations, §1.4). It only looks at the
    current version, and only at words whose sentence at their own number **doesn't contain the word**. The first
    rule that finds **exactly one** sentence wins. That word is linked to the current version and its
    `segment_index` and `start_sec` are moved to that sentence:
    - **R1, same text:** a sentence has the saved text. D0b: 12 words.
    - **R2, merged or split:** among the sentences that contain the saved text or are part of it, exactly one has the
      word. D0b: up to 15 words.
    - **R3, the word:** exactly one sentence of the script has the word. D0b: up to 10 words.

    The rules have these limits:
    - Moving the number is the only change to an existing value. The saved text (`sentence_context`) stays as the
      learner saved it.
    - A row is skipped if the move would collide with another saved row of the same word at that number (the dedupe
      index).
    - Two or more candidates means the row is left alone.
  - Otherwise the row stays null and keeps today's link. That covers the 3 words whose sentence still has the word,
    the 3 with no match, anything R2/R3 finds ambiguous, and a word whose sentence the learner edited (PATCH allows
    editing `sentenceContext`).
  - **The owner checks the repair before the migration changes anything.** D1 ships the repair as a read-only dry run,
    `supabase/checks/051_repair_dry_run.sql`. Using the same rules, it shows how many rows each rule would move and
    how many it would skip, with counts only. The owner runs it before applying `051`.
  - The backfill touches only the two new columns and never changes text, notes or review data.
- `supabase/checks/migrations_applied.sql` gets a `051` marker row.
- **Deploy order:** run the migration first, then deploy the code. New code sending `transcript_id` to a database
  without the column would fail the save.

## 4. Saving

- `POST /api/bookmarks` and `POST /api/vocabulary` take an optional `transcriptId`.
- The server checks it on the way in:
  - it must be a version of **this** video, and have a sentence at that number;
  - otherwise the server answers 400.
  - **The server reads `start_sec` from that sentence.** It doesn't trust a time sent by the client.
- Without `transcriptId` (an old tab), the row saves with a null version, as today.
- Callers that pass the shown version (`segments[0].transcript_id`):
  - `useBookmarks.toggleBookmark`;
  - both POSTs in `useLessonCapture.ts` (299, 492);
  - `VocabularySaveButton` on the round report, which uses the round's own version (`results/[sessionId]/page.tsx:91`).
- The PATCH routes (notes, canonical form) don't change.

## 5. Opening a saved sentence

One pure helper in `src/lib/savedSentence.ts`, unit tested:

```ts
savedSentenceHref(item)   // "/dictation/<video>?segment=N&rev=<transcriptId>&t=<startSec>"; rev/t left out when unknown
resolveSavedSentence(segments, { segmentIndex, transcriptId, startSec })
  // -> { index, sameVersion }
```

**`resolveSavedSentence` rules:**
1. `transcriptId` is null, or equals the version on screen → `segmentIndex`, and `sameVersion: true`. This is today's
   behaviour.
2. A different version with a known `startSec` → the sentence whose `[start, end)` contains it. In a gap between
   sentences, the next one; past the end, the last one. `sameVersion: false`.
3. A different version without a time → `segmentIndex` if it exists, else nothing. `sameVersion: false`.

**Where it's used:**
- **Links:**
  - the Bookmarks page and the word drawer build their links with `savedSentenceHref`;
  - `useSegmentDeepLink` reads `rev` and `t` and calls `resolveSavedSentence`;
  - a bare `?segment=N` link works exactly as now.
- **Practice page cards:** the saved-word and bookmark cards use the resolved index for their "Sentence N" header and
  for "Jump to this spot".
- **The notice:** when `sameVersion` is false, show one line: "Saved from an earlier script version. Showing the
  sentence at the same time in the video." On a card it is a small muted label; after a link, it is a polite
  announcement. No dialog, and nothing to dismiss.

## 6. The bookmark button

`bookmarkedSegmentIndexes` counts a bookmark when either:
- its `transcript_id` is the version on screen, or
- its `transcript_id` is null **and** its saved text matches the on-screen sentence at that number. This is the
  legacy case: a match means the same sentence.

Tapping the button deletes only that row. Bookmarking a sentence of version B no longer touches version A's bookmark
at the same number, because the partial indexes (§3) allow both.

## 7. Steps

**Test layers:**
- *Jest* runs here.
- *Real-Postgres* tests are written here but skipped on this machine (no `LOCALDB_ADMIN_URL`).
- *Headless* checks go in the scratch `devlist` harness.

| Step | What | Tests |
|---|---|---|
| **D0** | Read-only count, run by the owner: `supabase/checks/saved_items_drift.sql` (written with this plan). It shows how many saved rows point at a changed sentence today, and how many the backfill can link. | Checked on a PGlite fixture: all 16 counts as expected. **Run on production 2026-12-08** (results at the top). |
| **D0b** | Read-only count, run by the owner: `supabase/checks/saved_items_drift_unlinked.sql`. It sorts D0's 43 unlinked words by where their sentence went: exactly one other number (repairable), several, the word still in the sentence at its number, a partial match, the word elsewhere, or nothing. It also counts how many had their script updated after the save. | Checked on a PGlite fixture with one word per outcome: all 9 counts as expected. **Run on production 2026-12-08** (results at the top). |
| **D1** | Migration `051`, the new columns in the types, the `051` marker, and the repair dry run (§3), which the owner runs before applying `051`. | Real-Postgres, new `saved-items-script-version.integration.test.ts`: applies twice cleanly; A's and B's bookmark at number 5 can coexist; two null-version bookmarks at number 5 can't; backfill links by text and prefers current; an edited word stays null; the repair pass: R1, R2 and R3 each move a word with exactly one candidate; it skips a word with 2+ candidates, one whose move would collide, and one whose sentence still has the word; the dry run's counts equal what the migration moves (both are also run on a PGlite fixture here); FK set null when a version is deleted. |
| **D2** | Saving (§4). | Jest route tests: version stored and `start_sec` taken from the database; another video's version → 400; a number past that version's end → 400; no `transcriptId` → null as today; saving a word again moves its version. Caller tests: each POST sends the shown version. |
| **D3** | Opening (§5) and the bookmark button (§6). | Jest: `resolveSavedSentence` (same version, by time, in a gap, past the end, null version, out of range); `savedSentenceHref`; the practice page opens the time-mapped sentence for a `rev` that isn't on screen, and shows the line; A's bookmark doesn't light B's button, and bookmarking B keeps A; the Bookmarks page and drawer links carry `rev`/`t`. Headless: the same two journeys on a fixture with two versions. |
| **D4** *(optional, separable)* | Mistakes links (`MistakeList.tsx:55,63`). They have the same drift, but the data already exists: an attempt's round has a version, and `attempt_logs.segment_id` gives the time. No migration: the mistakes API returns `transcriptId`/`startSec`, and the list uses `savedSentenceHref`. | Jest: `mistakes-page.test.tsx` link carries `rev`/`t`; route test for the two fields. |

After each step:
- run lint, the build and `npm test`;
- update the before/after report (Updates entry, New marks, what the shots can't show);
- add one line to `DEVICE_CHECKLIST.md`'s "Your list": with the real account, save a word and a bookmark, regenerate
  the script, then use both "Jump to this spot" links.

## 8. Not in this plan

- **Narrowing the Script Versions delete guard.** `041`'s `saved_words` rule blocks deleting any version of a video
  that has saved items. With versions stored, it could block only the linked version. But null rows still need the
  video-wide rule, and deleting has no route or button. Leave it.
- **Showing the saved sentence's own version.** Opening a saved sentence never switches the page to an old version.
  The page keeps showing the round's or the current version, and maps by time. Switching versions mid-round would
  break the round's pinning.
- **Re-linking rows the backfill can't match**, for example by fuzzy text. They keep today's behaviour, and the
  bookmark button ignores them unless the text matches (§6).

## 9. Decisions for you

1. **Build D1–D3?** Recommended: yes. Today's wrong links are the 43 words from old in-place regenerations, and the
   repair pass fixes up to 37 of them. Any learner can press "Regenerate script" today, and that now makes a new
   version, so the drift §1 describes can start on any day.
2. **The repair rules:** all three (recommended), or only R1, the exact-text one (12 words)? R2 and R3 move a word to
   the only sentence that has it, away from a link that today opens a sentence without it.
3. **The notice line (§5):** keep it (recommended), or map silently?
4. **D4, the Mistakes links:** include now, or later?

## 10. Built (2026-12-08): what changed, and how to deploy

**Deploy, in this order** (Supabase SQL editor, then the app):
1. Run `supabase/checks/051_repair_dry_run.sql` (read-only) and look at the counts. `move` rows are exactly the words
   `051` moves; everything else stays where it is.
2. Apply `supabase/migrations/051_saved_items_script_version.sql`. It can be run again safely.
3. `supabase/checks/migrations_applied.sql` now has a `051` row; it should say true.
4. Deploy the code. Code before the migration would fail every save: saves send `transcript_id`, and the bookmark
   dedupe filters on it.

**Dry run on production by the owner, 2026-12-08:** 30 of the 43 move, and 13 stay. There are no collisions.

| Rule | move | ambiguous | word still at number | no match |
|---|---|---|---|---|
| R1, same text | 12 | 0 | 0 | |
| R2, merged or split | 10 | 1 | 2 | |
| R3, the word | 8 | 4 | 1 | |
| none | | | | 5 |

- R2 and R3 move fewer than D0b's "up to 15" and "up to 10". R2 also needs the saved word in the sentence, and
  rules that find 2+ sentences don't move the word.
- **After `051`, run the dry run again.** It should have no `move` rows, and its other rows will have changed. The 12
  R1 words are gone from the list. The 18 that R2 and R3 moved now show as "word still at number": R2 12, R3 9.
  The rest are unchanged: ambiguous R2 1 and R3 4, and no match 5.
  - This holds only if no one regenerates a script in between.
  - The PGlite run checks the same thing.

**`051` applied on production by the owner, 2026-12-09.** The dry run afterwards matched the prediction exactly: no
`move` rows, "word still at number" R2 12 and R3 9, ambiguous R2 1 and R3 4, no match 5. In
`migrations_applied.sql`, every row from `020` to `051` says true. The code (8f06c4d) was deployed the same day,
and `DEVICE_CHECKLIST.md` B11 passes on production. D4 (the Mistakes links) followed: §11.

**D1, the data:**
- Migration `051`: the columns, the two bookmark indexes, the link by text and the repair (R1–R3).
- The repair block is shared word for word with the dry run, and `savedItemsMigration.test.ts` keeps the two the
  same. The first rule with **any** candidate decides, so 2+ candidates under R1 doesn't fall through to R2.
- A word whose sentence at its own number still has the word stays put, as do collisions, including two words of one
  learner moving onto the same sentence (the first one moves).
- The types get optional `transcript_id` (both) and `start_sec` (words). They are optional because old tabs and
  cached responses don't have them.

**D2, saving:**
- `resolveSaveVersion` (`src/lib/savedSentenceVersion.ts`) checks the version is this video's, with that sentence (one
  query with an inner join), and takes `start_sec` from the script.
- Bookmarks dedupe per version, and a version-less save matches only a version-less bookmark.
- A word's version fields are written only when sent, so a re-save from an old tab keeps them.
- Callers send the version on screen: the script popover's save, the bookmark button and the round report's Save
  vocabulary (the round's own version).

**D3, opening:**
- `src/lib/savedSentence.ts`: `resolveSavedSentence` matches by `same` / `text` / `time` / `number`, and
  `savedSentenceHref` builds the links.
- The saved items are resolved once, in `useLessonCapture` and `useBookmarks`; cards, the word dialog, the bookmark
  button and the deep link read `shownIndex`.
- Two choices go further than §5–§6:
  - **Text first, for any version:** an item from another version whose text is a sentence on screen counts as that
    sentence (no line, the button lights).
  - **Old bookmarks by time:** a version-less bookmark whose text is gone is found by its `start_sec` (bookmarks
    always had one), not by its number.
- A sentence's translation and highlights are used only for `same`/`text`, never for a sentence found by time.
- The top bar's bookmark button now has `aria-pressed`. It's a toggle; only the phone sheet's had it.

**Verified:**
- **Migration on PGlite** (PostgreSQL in WebAssembly, in the scratch folder): all of `001`–`050` apply, with
  `uuid_ossp` and a stand-in for the ICU collation that only `037`'s grading uses. On that schema, the dry run, `051`
  and a second `051` pass 23 checks. These cover the counts, links, R1–R3, ambiguity and both kinds of collision,
  re-runs, the bookmark indexes, RLS on the new columns and `on delete set null`.
- **The same cases as a real-Postgres test**, `saved-items-script-version.integration.test.ts`. It's skipped here (no
  `LOCALDB_ADMIN_URL`).
- **Jest:**
  - `savedSentence` (20 tests);
  - the route tests (versions, 400s, old tabs);
  - the cards, drawer and report save button;
  - 4 practice-page tests (links, bookmark button).

  The other-version bookmark test fails on the old hook.
- **Headless:** J1/J2 in `DEVICE_CHECKLIST.md`. On the last commit, the link opened the wrong sentence, and the button
  deleted the old bookmark.
- Lint, the build and `npm test` pass.

## 11. D4 built and deployed (2026-12-09, 24fc8aa): the Mistakes links

No migration. Every wrong answer already has what the link needs:
- **The version:** `attempt_logs.transcript_id`, the round's version when the answer was typed.
- **The time:** the start time of the sentence that `attempt_logs.segment_id` points to.

Older answers are safe to use too. `037` gave a pre-Phase-3 answer a version and sentence only when the sentence's
text matched the answer's `expected_text`. Answers it couldn't confirm have neither, and keep the old link.

**What changed:**
- **`GET /api/history/mistakes`** also returns `transcriptId` and `startSec` for each answer. The sentence's time comes
  through an embed, `segment:transcript_segments!segment_id(start_sec)`. Script sentences are readable by everyone,
  so the embed needs no new access rule.
- **`MistakeItem`** gets both fields, optional, because a page cached before the change doesn't have them.
- **`MistakeCard`** builds both of its links with `savedSentenceHref`: the Mistakes page's video link, and the round
  report's "Sentence N" link (`VideoMistakes`).
  - "Sentence N" on the card stays the number in the answer's own version, because the card is history.
  - The practice page opens the sentence the same way as D3. In the answer's own version, it opens by number. In
    another version, it opens the sentence at the same time and shows the notice.

**Verified:**
- **Jest:** the new `history-mistakes-route.test.ts` (4 tests) covers:
  - the embed;
  - an embedded object and a one-row array;
  - numeric text;
  - an unconfirmed answer;
  - an answer whose sentence is gone.

  `mistakes-page.test.tsx` checks that the link carries `rev` and `t`, and `rev` alone when the time is missing.
- **Headless:** `J3-390` and `J3-1280` in `DEVICE_CHECKLIST.md` pass. J1, J2 and the 19 earlier checks still pass.
- Lint, the build and `npm test` pass: 2,492 tests.
- **The embed against production's PostgREST, 2026-12-09.** Two read-only requests, signed out (anon key):
  - **The route's select** passed relationship resolution and stopped at `42501` (anon can't read `attempt_logs`,
    as intended).
  - **A control with a wrong hint** (`!no_such_column`) was rejected with `PGRST200`.

  So the embed is valid. After the deploy, B12 passed on production (signed in, a regenerated video).
