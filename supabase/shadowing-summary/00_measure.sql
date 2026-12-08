-- How much space the saved Shadowing detail takes (.claude/shadowing-summary-retention-plan.md §9, SS4).
--
-- READ-ONLY: it only reads sizes and counts; it changes nothing. Run it in the Supabase SQL editor.
-- One statement, so the editor shows the whole answer: one labelled row per number.
--
-- "Trimming" means the plan's §8 compaction: removing the sound-level detail of Azure results that are
-- neither a sentence's latest result nor among its 2 latest (keep_recent_per_sentence). Scores, statuses
-- and the word list would stay. This query only estimates what that would touch; nothing is trimmed.
with a as (
  select
    id,
    round_id,
    segment_index,
    azure_eval_status,
    pg_column_size(azure_detail) as detail_bytes,
    pg_column_size(word_match_detail) as wm_bytes,
    row_number() over (
      partition by round_id, segment_index, (azure_eval_status = 'completed')
      order by created_at desc, id desc
    ) as newest_rank
  from public.shadowing_attempts
),
per_round as (
  select round_id, count(*) as attempts
  from a
  group by round_id
),
trimmable as (
  select detail_bytes
  from a
  where azure_eval_status = 'completed'
    and detail_bytes is not null
    and newest_rank > 2
)
select n, metric, value from (
  select 1 as n, 'Shadowing recordings (rows)' as metric, count(*)::text as value from a
  union all
  select 2, 'Rounds with recordings', count(distinct round_id)::text from a
  union all
  select 3, 'Recordings scored by Azure', count(*) filter (where azure_eval_status = 'completed')::text from a
  union all
  select 4, 'Recordings with saved Azure detail', count(detail_bytes)::text from a
  union all
  select 5, 'Azure detail: total', pg_size_pretty(coalesce(sum(detail_bytes), 0)::bigint) from a
  union all
  select 6, 'Azure detail: average per recording', pg_size_pretty(coalesce(avg(detail_bytes), 0)::bigint) from a
  union all
  select 7, 'Azure detail: 95% of recordings are under', pg_size_pretty(coalesce(percentile_cont(0.95) within group (order by detail_bytes), 0)::bigint) from a
  union all
  select 8, 'Azure detail: largest recording', pg_size_pretty(coalesce(max(detail_bytes), 0)::bigint) from a
  union all
  select 9, 'Word Match detail: total', pg_size_pretty(coalesce(sum(wm_bytes), 0)::bigint) from a
  union all
  select 10, 'Most recordings in one round', coalesce(max(attempts), 0)::text from per_round
  union all
  select 11, 'Trimming would touch (recordings)', count(*)::text from trimmable
  union all
  select 12, 'Trimming would free about', pg_size_pretty(coalesce(sum(detail_bytes), 0)::bigint) from trimmable
  union all
  select 13, 'shadowing_attempts table with its indexes', pg_size_pretty(pg_total_relation_size('public.shadowing_attempts'))
  union all
  select 14, 'Whole database', pg_size_pretty(pg_database_size(current_database()))
) as rows
order by n;
