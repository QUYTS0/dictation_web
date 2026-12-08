-- The saved words that no script version matches: where did their sentence go? (.claude/saved-items-script-version-plan.md, D0b)
--
-- READ-ONLY: it only counts; it changes nothing. Run it in the Supabase SQL editor. It returns counts for all users
-- together, never any text.
-- "Unlinked" = no ready version has the saved sentence text at the word's sentence number (D0's last row). Before
-- Phase 0 (migration 020), "Regenerate" rewrote a script in place, so a word's number can now point at a different
-- sentence of the same, only version. Each unlinked word falls in exactly one of rows 3-8 (the first that applies).
-- Text is compared ignoring case and runs of spaces.
with words as (
  select v.video_id, v.segment_index, v.created_at,
         lower(btrim(v.normalized_term)) as term,
         lower(regexp_replace(btrim(v.sentence_context), '\s+', ' ', 'g')) as saved_text
  from vocabulary_items v
),
sentences as (
  select t.youtube_video_id as video_id, t.id as transcript_id, t.is_current, t.updated_at as script_updated_at,
         g.segment_index, lower(regexp_replace(btrim(g.text_raw), '\s+', ' ', 'g')) as text
  from transcripts t
  join transcript_segments g on g.transcript_id = t.id
  where t.status = 'ready'
),
unlinked as (
  select w.* from words w
  where not exists (select 1 from sentences s
    where s.video_id = w.video_id and s.segment_index = w.segment_index and s.text = w.saved_text)
),
classified as (
  select u.*,
    (select count(*) from sentences s where s.video_id = u.video_id and s.text = u.saved_text) as exact_elsewhere,
    exists (select 1 from sentences s where s.video_id = u.video_id and s.is_current
      and s.segment_index = u.segment_index and u.term <> '' and position(u.term in s.text) > 0) as word_still_at_number,
    exists (select 1 from sentences s where s.video_id = u.video_id and s.is_current
      and (position(u.saved_text in s.text) > 0 or position(s.text in u.saved_text) > 0)) as partial_elsewhere,
    exists (select 1 from sentences s where s.video_id = u.video_id and s.is_current
      and u.term <> '' and position(u.term in s.text) > 0) as word_elsewhere,
    exists (select 1 from sentences s where s.video_id = u.video_id and s.is_current
      and s.segment_index = u.segment_index) as number_exists,
    exists (select 1 from sentences s where s.video_id = u.video_id and s.is_current
      and s.script_updated_at > u.created_at) as script_updated_after_save
  from unlinked u
),
bucketed as (
  select c.*,
    case
      when exact_elsewhere = 1 then 3
      when exact_elsewhere > 1 then 4
      when word_still_at_number then 5
      when partial_elsewhere then 6
      when word_elsewhere then 7
      else 8
    end as bucket
  from classified c
)
select metric, value from (
  select 1 as ord, 'unlinked saved words' as metric, count(*) as value from bucketed
  union all
  select 2, 'current script last updated after the word was saved', count(*) filter (where script_updated_after_save) from bucketed
  union all
  select 3, 'same sentence text at exactly one other number (exact repair possible)', count(*) filter (where bucket = 3) from bucketed
  union all
  select 4, 'same sentence text at 2+ other numbers (ambiguous)', count(*) filter (where bucket = 4) from bucketed
  union all
  select 5, 'no exact match; the sentence at its number still has the word', count(*) filter (where bucket = 5) from bucketed
  union all
  select 6, 'no exact match; a current sentence contains the saved text or is part of it', count(*) filter (where bucket = 6) from bucketed
  union all
  select 7, 'no exact match; the word is in another current sentence', count(*) filter (where bucket = 7) from bucketed
  union all
  select 8, 'none of the above', count(*) filter (where bucket = 8) from bucketed
  union all
  select 9, '  of all unlinked: number is past the end of the current script', count(*) filter (where not number_exists) from bucketed
) m
order by ord;
