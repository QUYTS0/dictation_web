# Video titles: plan

Status: **closed 2026-12-10: not needed** (T0 run on production; see the results below). T1–T3 are not built, and
there's no migration.
This follows up on an accepted limitation in `video-learning-management-plan.md`: "`videos.title` and `duration_sec`
are often empty."

> **T0 run on production by the owner, 2026-12-10:**
> - **5 of 22 videos have no title.** None stores its own ID as the title.
> - **All 5 are old.** 1 was added in April, and 4 in August, around when the retry on script load was added
>   (2026-08-25). Every video added since September has a title.
> - **None is in use.** All 5 count as never opened: no study session, and in nobody's My Learning.
>   - Shown in the app: 0 in My Learning, 0 with a mistake, 1 with a saved word or bookmark. That one shows as
>     "Video <id>" on the Bookmarks page.
>   - 4 have a ready script.
> - **Nothing is still happening:** every video opened in the last 7 or 30 days (1 and 3) has a title, and so does
>   every video added in the last 30 days (2).
> - **`duration_sec` is empty on all 22,** as expected. Nothing writes or reads it.
>
> **Decision:**
> - **T2 isn't needed:** lookups don't fail for videos in use.
> - **T3 isn't worth a script for 5 unused rows.** The app retries a missing title whenever a video's script loads,
>   so any of the 5 that someone opens again fills itself in, unless YouTube no longer has it.
> - **T1 (the display fix) stays optional.** It would only change how a future failure looks. Today it would change
>   one bookmark's label.
> - Reopen if a new video turns up without a title. Running T0 again shows it in "added in the last 30 days" or
>   "opened in the last 30 days".

## 0. Summary

- **Titles are fetched today, but nothing records when a fetch fails.** The app asks YouTube's oEmbed for a title when
  a video is added, and again every time its script loads while the title is still empty. A failed lookup returns
  null without a trace.
- **We don't know how many titles are missing, or why.** `supabase/checks/video_titles_missing.sql` (T0) counts them
  without changing anything. It shows where a missing title shows, and whether titles still go missing today.
- **The fix depends on that answer (§4):**
  - **T1, a display fix:** always, and small.
  - **T2, a second title source:** only if titles still go missing for videos opened recently.
  - **T3, a one-off backfill:** only if old videos are what's left.
- **`duration_sec` stays out.** Nothing writes it, and nothing reads it.

## 1. What a learner sees

| Where | With no title it shows |
|---|---|
| My Learning card (`LibraryCard.tsx:80`), Dashboard "Continue learning" (`ContinueLearningCard.tsx:98`) | "Video dQw4w9WgXcQ" |
| Practice page top bar (`page.tsx:1244`), round report header (`results/[sessionId]/page.tsx:184`), Bookmarks page (`bookmarks/page.tsx:262`) | "Video dQw4w9WgXcQ" |
| Mistakes page: each card (`MistakeList.tsx:70`) and the video filter (`mistakes/page.tsx:144-145`) | the bare ID, "dQw4w9WgXcQ" |
| My Learning's remove dialog (`library/page.tsx:127`) | "“dQw4w9WgXcQ” will disappear…" |
| Script download (`transcriptExport.ts:155`) | file name `video-dQw4w9WgXcQ` |

**A blank title shows as nothing at all.** Every fallback above uses `??`, which only catches null. A title of `""`
or `"   "` renders as an empty heading or link. T0 counts these with the missing ones.

## 2. How titles are filled today

- **When a video is added,** `POST /api/video/resolve` calls `fetchYouTubeVideoTitle` (`src/lib/youtube.ts`). That
  asks YouTube's oEmbed, with a 3 s timeout, and the route stores the title only if one came back.
- **When a script is generated,** `POST /api/transcript/generate` upserts the video row without a title. A video that
  reaches the app this way starts with no title.
- **Every time a script loads,** `GET /api/transcript/[videoId]` checks the title. If it's still empty, the route asks
  oEmbed again and stores the answer if one comes. Each lookup can add up to 3 s to that page load.
- **oEmbed answers null for:**
  - a private or deleted video (404);
  - a video whose owner turned off embedding (401). The app's player couldn't play such a video anyway.
  - a timeout;
  - YouTube refusing the server. Caption fetching already meets this: `YOUTUBE_BOT_BLOCKED` and
    `YOUTUBE_RATE_LIMITED` in `src/lib/youtubeCaptions/`.

  The function logs nothing for a non-OK answer, so none of these leave a trace.
- **`videos.duration_sec`:** no code writes it and none reads it. The player gets the length from YouTube when it
  plays, and listening coverage uses the script's own times.

## 3. T0, the count (read-only, run by the owner)

`supabase/checks/video_titles_missing.sql` returns one table with these columns:
- `section` and `metric`: what the row is about;
- `videos`: how many videos that is;
- `missing`: how many of them have no title.

"No title" means null, empty or only spaces. The query returns counts only, never a title or an ID.

| Row | What it answers |
|---|---|
| all: videos | How big the problem is. |
| all: title is its own ID | Whether something once stored the ID as the title. It counts as a title, so the app shows the ID with no "Video" prefix. |
| where it shows: My Learning, ready script, a mistake, a saved word or bookmark | Whether learners see it, or it's only rows nobody uses. |
| still happening: opened in the last 7 / 30 days | **The key row.** Opening a video loads its script, which retries the title. A video opened recently that still has no title means oEmbed is failing for it from the server today. |
| still happening: added in the last 30 days | The same signal, for new videos. |
| still happening: never opened | Old or abandoned rows: a backfill's job, not a live bug. |
| duration_sec | Confirms nothing fills it (expected: every video is missing it). |
| by month added | Whether it's getting better or worse. |

"Opened" is approximated by a study session, or by activity on the video in someone's My Learning. A guest's visit
leaves no trace, so the "opened" rows undercount.

Checked on a PGlite fixture (migrations `001`–`051`, five videos, one per case): all 12 counts as expected.

## 4. The fix, by what T0 shows

**T1, display (always; small, no data change).**
- **One helper, `videoTitle(title, videoId)`,** in `src/lib/utils/`. It treats a blank title as missing and returns
  "Video <id>". Every place in §1 uses it.
  - The Mistakes card and its filter stop showing the bare ID.
  - A blank title no longer shows as an empty link.
- **The server trims titles before storing them,** so a blank answer is never stored.

**T2, a second source (only if "still happening" isn't near 0).**
- **Try the player request as well.** When oEmbed answers null, `fetchYouTubeVideoTitle` makes the request that
  `innerTubeClient.ts` already makes for captions: InnerTube `player`, as the Android client. Its answer carries
  `videoDetails.title`.
  - It's the same request, so it adds no new kind of dependency on YouTube.
  - If YouTube is blocking the server, this request is blocked too, but the two endpoints are limited separately.
- **Log why a lookup failed** (status, or timeout), so the next look doesn't need a query.
- **Optional: remember a failed lookup.** A missing title currently costs every script load up to 3 s.
  - Migration `052` would add `videos.title_checked_at`.
  - The script GET would then retry at most once a day per video.
  - Only worth it if T0 shows many opened videos without titles (decision 3).

**T3, a one-off backfill (only if old, unopened videos are most of what's left).**
- **A script the owner runs locally:** `scripts/backfill-video-titles.mjs`. It uses the service-role key from
  `.env.local` and looks titles up the same way as the app: oEmbed, then the player request.
- **One video a second,** so YouTube isn't hammered.
- **`--dry-run` by default.** It prints only counts: found, still missing, and why.
- **It writes only `title`,** and only where it's empty.

**Not considered further:**
- **Titles reported by the browser's YouTube player** (`getVideoData().title`). `videos` is shared by every learner,
  so a title one browser sends would show to everyone, and nothing could check it.
- **Filling `duration_sec`:** nothing reads it. If a later screen needs a length, the player request carries
  `lengthSeconds` and T2's code can store it then.

## 5. Steps and checks

| Step | What | Checks |
|---|---|---|
| **T0** | `supabase/checks/video_titles_missing.sql`, run by the owner. | PGlite fixture: 12 of 12 (done). |
| **T1** | `videoTitle` helper; every place in §1; trimming on store. | Jest: the helper (null, `""`, spaces, a title); the Mistakes card and filter show "Video <id>"; a blank title shows "Video <id>" on a My Learning card; the resolve route doesn't store a blank title. Headless: My Learning, Mistakes and the practice header with a faked untitled video, before and after. |
| **T2** | The second source, the failure log, and `052` if chosen. | Jest: oEmbed fails, then player succeeds; both fail, then null and one log line; a blank player title counts as missing; with `052`, no retry within a day. |
| **T3** | The backfill script. | Run on PGlite with lookups faked: only empty titles are written, and the dry run writes nothing. The owner runs the dry run, then the real run, then T0 again. |

After each step: lint, the build and `npm test`; then the before/after report.

## 6. Decisions for you

1. **Run T0** in the Supabase SQL editor, and paste the table here.
2. **Build T1 now?** Recommended: yes, whatever T0 shows. It fixes the bare IDs and blank titles without touching
   data.
3. **After T0:**
   - T2, T3, both or neither;
   - for T2, whether to add `052` to remember failed lookups.

   I'll recommend one once the numbers are in.
