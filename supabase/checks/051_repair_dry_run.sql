-- What migration 051's repair would do, without changing anything (.claude/saved-items-script-version-plan.md, §3, D1).
--
-- READ-ONLY: it only counts. Run it in the Supabase SQL editor BEFORE applying 051. It returns counts for all users
-- together, never any text. The block between "repair:begin" and "repair:end" is the migration's own, word for word
-- (src/__tests__/savedItemsMigration.test.ts keeps the two the same), so "move" here is exactly what 051 moves.
--   rule     1 = same text, 2 = merged or split, 3 = the word (the first rule with any candidate decides);
--            empty for no_match
--   outcome  move                  the word moves to the only sentence that fits
--            ambiguous             2+ sentences fit: left alone
--            collision             the same word is already saved at that sentence: left alone
--            word_still_at_number  the sentence at its own number still has the word: left alone
--            no_match              no rule found a sentence: left alone
-- Words whose saved text matches a version at their own number are not listed: 051 only links them.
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
select rule, outcome, count(*) as words
from repair_plan
group by rule, outcome
order by outcome = 'move' desc, rule nulls last, outcome;
