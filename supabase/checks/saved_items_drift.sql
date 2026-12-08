-- How many saved words and bookmarks point at a sentence that has changed (.claude/saved-items-script-version-plan.md, D0).
--
-- READ-ONLY: it only counts; it changes nothing. Run it in the Supabase SQL editor. It returns counts for all users
-- together, never any text.
-- A saved row stores a sentence number and a copy of the sentence's text. "Matches" means that the version's sentence
-- at that number has the same text, ignoring case and runs of spaces.
--   link wrong today:  the current version has a different sentence at that number, or none. Its "Jump to this spot"
--                      opens the wrong sentence (when no active round shows another version).
--   on 1-version videos: should be near 0. For saved words, it counts sentences the learner edited by hand.
--   backfill can link: some ready version matches, so migration 051 would store that version.
with saved as (
  select 'bookmarks'::text as kind, b.video_id, b.segment_index,
         lower(regexp_replace(btrim(b.sentence_text), '\s+', ' ', 'g')) as saved_text
  from bookmarks b
  union all
  select 'vocabulary_items', v.video_id, v.segment_index,
         lower(regexp_replace(btrim(v.sentence_context), '\s+', ' ', 'g'))
  from vocabulary_items v
),
classified as (
  select s.kind,
    (select count(*) from transcripts t
      where t.youtube_video_id = s.video_id and t.status = 'ready') as ready_versions,
    exists (select 1 from transcripts t
      where t.youtube_video_id = s.video_id and t.is_current and t.status = 'ready') as has_current,
    exists (select 1 from transcripts t
      join transcript_segments g on g.transcript_id = t.id and g.segment_index = s.segment_index
      where t.youtube_video_id = s.video_id and t.is_current and t.status = 'ready'
        and lower(regexp_replace(btrim(g.text_raw), '\s+', ' ', 'g')) = s.saved_text) as matches_current,
    (select count(*) from transcripts t
      join transcript_segments g on g.transcript_id = t.id and g.segment_index = s.segment_index
      where t.youtube_video_id = s.video_id and t.status = 'ready'
        and lower(regexp_replace(btrim(g.text_raw), '\s+', ' ', 'g')) = s.saved_text) as matching_versions
  from saved s
)
select kind, metric, value from (
  select kind, 1 as ord, 'saved rows' as metric, count(*) as value from classified group by kind
  union all
  select kind, 2, 'on videos with 2+ script versions', count(*) filter (where ready_versions > 1) from classified group by kind
  union all
  select kind, 3, 'link wrong today, on videos with 2+ versions',
         count(*) filter (where has_current and not matches_current and ready_versions > 1) from classified group by kind
  union all
  select kind, 4, 'link wrong today, on 1-version videos',
         count(*) filter (where has_current and not matches_current and ready_versions <= 1) from classified group by kind
  union all
  select kind, 5, 'video has no current ready script', count(*) filter (where not has_current) from classified group by kind
  union all
  select kind, 6, 'backfill can link (1+ versions match)', count(*) filter (where matching_versions >= 1) from classified group by kind
  union all
  select kind, 7, '  of which 2+ versions match (current or newest is used)',
         count(*) filter (where matching_versions > 1) from classified group by kind
  union all
  select kind, 8, 'backfill leaves unlinked (no version matches)', count(*) filter (where matching_versions = 0) from classified group by kind
) m
order by kind, ord;
