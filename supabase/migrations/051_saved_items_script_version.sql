-- =====================================================
-- 051 — Saved words and bookmarks remember their script version
-- =====================================================
--
-- .claude/saved-items-script-version-plan.md, D1.
--
-- A saved word or bookmark stored only a sentence number (segment_index). After a regeneration that number can mean
-- another sentence. This stores which version the number belongs to, and the sentence's start time, so the app can
-- open the right sentence (or the one at the same time in another version).
--
--   bookmarks.transcript_id          new, nullable: null = version unknown (old rows, old clients)
--   vocabulary_items.transcript_id   new, nullable, same meaning
--   vocabulary_items.start_sec       new, nullable (bookmarks already had start_sec)
--   bookmarks dedupe                 one per sentence per version (two partial unique indexes, the 026 pattern)
--
--   Link     rows whose saved text is the text of a ready version's sentence at their number are linked to that
--            version (the current one if it is among them, else the newest). Text is compared ignoring case and runs
--            of spaces. Only transcript_id (and a word's start_sec) are written.
--   Repair   saved words that no version matches (pre-Phase-0 "Regenerate" rewrote scripts in place) move to the
--            only sentence of the current version that fits, by the first rule that has any candidate:
--              R1 the same text; R2 a sentence that contains the saved text or is part of it, and has the word;
--              R3 a sentence that has the word.
--            Two or more candidates, a sentence at the word's own number that still has the word, or a move onto
--            another saved row of the same word: the row is left alone. The saved text is never changed.
--            supabase/checks/051_repair_dry_run.sql counts the same plan without changing anything; run it first.
--
-- Production had no bookmarks and 377 saved words on 2026-12-08 (supabase/checks/saved_items_drift*.sql).
-- Deleting a version sets these to null; fn_delete_transcript_revision (041, no route) refuses any version of a video
-- that has saved items, so two null bookmarks can't be made to collide that way.
--
-- Apply after 050; re-runnable (the link and the repair skip rows that already have a version).
-- =====================================================

begin;

alter table bookmarks
  add column if not exists transcript_id uuid null references transcripts(id) on delete set null;

alter table vocabulary_items
  add column if not exists transcript_id uuid null references transcripts(id) on delete set null,
  add column if not exists start_sec numeric null;

comment on column bookmarks.transcript_id is
  'The script version segment_index belongs to (051). Null = unknown: saved before 051 and not matched, or by an old client.';
comment on column vocabulary_items.transcript_id is
  'The script version segment_index belongs to (051). Null = unknown: saved before 051 and not matched, or by an old client.';
comment on column vocabulary_items.start_sec is
  'Start time of the saved sentence in that version (051), used to find the sentence at the same time in another version.';

-- One bookmark per sentence per version; at most one version-less bookmark per number (what the old index allowed).
drop index if exists bookmarks_dedupe_idx;
create unique index if not exists bookmarks_dedupe_version_idx
  on bookmarks(user_id, video_id, transcript_id, segment_index) where transcript_id is not null;
create unique index if not exists bookmarks_dedupe_unversioned_idx
  on bookmarks(user_id, video_id, segment_index) where transcript_id is null;

-- ---- Link: the saved text is the version's sentence at that number ----
with sentences as (
  select t.youtube_video_id as video_id, t.id as transcript_id, t.is_current, t.created_at,
         g.segment_index, g.start_sec, lower(regexp_replace(btrim(g.text_raw), '\s+', ' ', 'g')) as text
  from transcripts t
  join transcript_segments g on g.transcript_id = t.id
  where t.status = 'ready'
),
pick as (
  select distinct on (b.id) b.id, s.transcript_id
  from bookmarks b
  join sentences s on s.video_id = b.video_id and s.segment_index = b.segment_index
   and s.text = lower(regexp_replace(btrim(b.sentence_text), '\s+', ' ', 'g'))
  where b.transcript_id is null
  order by b.id, s.is_current desc, s.created_at desc
)
update bookmarks b set transcript_id = pick.transcript_id
from pick where b.id = pick.id;

with sentences as (
  select t.youtube_video_id as video_id, t.id as transcript_id, t.is_current, t.created_at,
         g.segment_index, g.start_sec, lower(regexp_replace(btrim(g.text_raw), '\s+', ' ', 'g')) as text
  from transcripts t
  join transcript_segments g on g.transcript_id = t.id
  where t.status = 'ready'
),
pick as (
  select distinct on (v.id) v.id, s.transcript_id, s.start_sec
  from vocabulary_items v
  join sentences s on s.video_id = v.video_id and s.segment_index = v.segment_index
   and s.text = lower(regexp_replace(btrim(v.sentence_context), '\s+', ' ', 'g'))
  where v.transcript_id is null
  order by v.id, s.is_current desc, s.created_at desc
)
update vocabulary_items v set transcript_id = pick.transcript_id, start_sec = pick.start_sec
from pick where v.id = pick.id;

-- ---- Repair: saved words no version matches (identical block in supabase/checks/051_repair_dry_run.sql) ----
with
-- repair:begin
repair_sentences as (
  select t.youtube_video_id as video_id, t.id as transcript_id, t.is_current,
         g.segment_index, g.start_sec, lower(regexp_replace(btrim(g.text_raw), '\s+', ' ', 'g')) as text
  from transcripts t
  join transcript_segments g on g.transcript_id = t.id
  where t.status = 'ready'
),
repair_words as (
  select v.id, v.user_id, v.video_id, v.segment_index, v.normalized_term,
         lower(btrim(v.normalized_term)) as term,
         lower(regexp_replace(btrim(v.sentence_context), '\s+', ' ', 'g')) as saved_text
  from vocabulary_items v
  where not exists (
    select 1 from repair_sentences s
    where s.video_id = v.video_id and s.segment_index = v.segment_index
      and s.text = lower(regexp_replace(btrim(v.sentence_context), '\s+', ' ', 'g')))
),
repair_candidates as (
  select w.id, r.rule, s.transcript_id, s.segment_index, s.start_sec
  from repair_words w
  join repair_sentences s on s.video_id = w.video_id and s.is_current
  cross join lateral (values
    (1, w.saved_text <> '' and s.text = w.saved_text),
    (2, w.saved_text <> '' and w.term <> '' and position(w.term in s.text) > 0
        and (position(w.saved_text in s.text) > 0 or position(s.text in w.saved_text) > 0)),
    (3, w.term <> '' and position(w.term in s.text) > 0)
  ) as r(rule, hit)
  where r.hit
),
repair_choice as (
  select c.id, c.rule, count(*) as candidates,
         (array_agg(c.transcript_id))[1] as transcript_id,
         (array_agg(c.segment_index))[1] as segment_index,
         (array_agg(c.start_sec))[1] as start_sec
  from repair_candidates c
  where c.rule = (select min(c2.rule) from repair_candidates c2 where c2.id = c.id)
  group by c.id, c.rule
),
repair_first as (
  select w.id, w.user_id, w.video_id, w.normalized_term, ch.rule, ch.transcript_id,
         ch.segment_index as target_index, ch.start_sec as target_start,
         case
           when exists (select 1 from repair_sentences s
                        where s.video_id = w.video_id and s.is_current and s.segment_index = w.segment_index
                          and w.term <> '' and position(w.term in s.text) > 0) then 'word_still_at_number'
           when ch.id is null then 'no_match'
           when ch.candidates > 1 then 'ambiguous'
           when exists (select 1 from vocabulary_items o
                        where o.user_id = w.user_id and o.video_id = w.video_id and o.id <> w.id
                          and o.segment_index = ch.segment_index and o.normalized_term = w.normalized_term) then 'collision'
           else 'move'
         end as outcome
  from repair_words w
  left join repair_choice ch on ch.id = w.id
),
repair_plan as (
  -- Two words of one learner moving onto the same sentence would collide with each other: the first one moves.
  select f.id, f.rule, f.transcript_id, f.target_index, f.target_start,
         case
           when f.outcome = 'move' and row_number() over (
             partition by f.outcome, f.user_id, f.video_id, f.target_index, f.normalized_term order by f.id) > 1
           then 'collision'
           else f.outcome
         end as outcome
  from repair_first f
)
-- repair:end
update vocabulary_items v
set transcript_id = p.transcript_id, segment_index = p.target_index, start_sec = p.target_start
from repair_plan p
where p.id = v.id and p.outcome = 'move' and v.transcript_id is null;

commit;
