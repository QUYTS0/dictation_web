-- How saved words are reviewed today, before changing the scheduler (.claude/vocabulary-learning-plan.md, V0).
--
-- READ-ONLY: it only counts; it changes nothing. Run it in the Supabase SQL editor. It returns numbers for all users
-- together, never a word, a sentence or a user.
--   value   a count, or a percentage when the metric says "%", or days when it says "days"
-- "Graded review" = a row of vocabulary_reviews with a grade (046); "backfilled" rows only say a review happened once.
-- "Recalled" = any grade but "again". A review's "gap" is the time since the same word's previous review (graded or
-- backfilled), so the "recalled %" by gap is today's real forgetting curve: the number FSRS's desired retention aims at.
with words as (
  select v.id, v.user_id, v.created_at, v.last_reviewed_at, v.next_review_at, v.interval_days, v.ease_factor,
         v.repetitions
  from vocabulary_items v
),
learners as (
  select user_id, count(*) as words from words group by user_id
),
log as (
  select r.id, r.user_id, r.item_id, r.grade, r.reviewed_at, r.backfilled,
         r.reviewed_at - lag(r.reviewed_at) over (partition by r.item_id order by r.reviewed_at, r.id) as gap
  from vocabulary_reviews r
  where r.item_id is not null
),
graded as (
  select * from log where not backfilled
),
per_learner as (
  select user_id, count(*) as reviews from graded group by user_id
),
recent_days as (
  select user_id, (reviewed_at at time zone 'UTC')::date as d, count(*) as n
  from graded where reviewed_at >= now() - interval '30 days'
  group by 1, 2
),
gaps as (
  select case
           when gap < interval '1 day' then 1
           when gap < interval '7 days' then 2
           when gap < interval '30 days' then 3
           else 4
         end as bucket,
         grade
  from graded
  where gap is not null
)
select section, metric, value from (
  -- The words
  select 1 as ord, 'words' as section, 'saved words' as metric, count(*)::numeric as value from words
  union all select 2, 'words', 'learners with saved words', count(*) from learners
  union all select 3, 'words', 'words per learner, median', percentile_cont(0.5) within group (order by words)::numeric from learners
  union all select 4, 'words', 'words per learner, most', max(words) from learners
  union all select 5, 'words', 'never reviewed (New)', count(*) filter (where last_reviewed_at is null) from words
  union all select 6, 'words', 'saved in the last 30 days', count(*) filter (where created_at >= now() - interval '30 days') from words
  -- What is due
  union all select 10, 'due', 'due now, all', count(*) filter (where next_review_at <= now()) from words
  union all select 11, 'due', 'due now, never reviewed', count(*) filter (where next_review_at <= now() and last_reviewed_at is null) from words
  union all select 12, 'due', 'due now, reviewed before', count(*) filter (where next_review_at <= now() and last_reviewed_at is not null) from words
  union all select 13, 'due', 'reviewed before and overdue by 7+ days', count(*) filter (where last_reviewed_at is not null and next_review_at <= now() - interval '7 days') from words
  union all select 14, 'due', 'reviewed before and overdue by 30+ days', count(*) filter (where last_reviewed_at is not null and next_review_at <= now() - interval '30 days') from words
  union all select 15, 'due', 'coming due in the next 7 days', count(*) filter (where next_review_at > now() and next_review_at <= now() + interval '7 days') from words
  -- Today's scheduler (SM-2) state, reviewed words only
  union all select 20, 'schedule', 'reviewed words', count(*) filter (where last_reviewed_at is not null) from words
  union all select 21, 'schedule', 'interval 0 days (last grade "again")', count(*) filter (where last_reviewed_at is not null and interval_days = 0) from words
  union all select 22, 'schedule', 'interval 1-6 days', count(*) filter (where last_reviewed_at is not null and interval_days >= 1 and interval_days < 7) from words
  union all select 23, 'schedule', 'interval 7-29 days', count(*) filter (where last_reviewed_at is not null and interval_days >= 7 and interval_days < 30) from words
  union all select 24, 'schedule', 'interval 30+ days', count(*) filter (where last_reviewed_at is not null and interval_days >= 30) from words
  union all select 25, 'schedule', 'ease at its floor (1.3): stuck on short intervals', count(*) filter (where last_reviewed_at is not null and ease_factor <= 1.3) from words
  union all select 26, 'schedule', 'ease below the start (2.5)', count(*) filter (where last_reviewed_at is not null and ease_factor < 2.5) from words
  union all select 27, 'schedule', 'longest interval, days', coalesce(max(interval_days) filter (where last_reviewed_at is not null), 0) from words
  -- The review log
  union all select 30, 'reviews', 'graded reviews', count(*) from graded
  union all select 31, 'reviews', 'backfilled reviews (no grade)', count(*) filter (where backfilled) from log
  union all select 32, 'reviews', 'graded reviews, last 30 days', count(*) filter (where reviewed_at >= now() - interval '30 days') from graded
  union all select 33, 'reviews', 'learners who reviewed, last 30 days', count(distinct user_id) filter (where reviewed_at >= now() - interval '30 days') from graded
  union all select 34, 'reviews', 'reviews per learner, median', coalesce(percentile_cont(0.5) within group (order by reviews), 0)::numeric from per_learner
  union all select 35, 'reviews', 'reviews per learner, most', coalesce(max(reviews), 0) from per_learner
  union all select 36, 'reviews', 'reviews per review day, median (last 30 days)', coalesce(percentile_cont(0.5) within group (order by n), 0)::numeric from recent_days
  union all select 37, 'reviews', 'words with 1+ graded review', count(distinct item_id) from graded
  -- How learners grade
  union all select 40, 'grades', 'again %', round(100.0 * count(*) filter (where grade = 'again') / nullif(count(*), 0), 1) from graded
  union all select 41, 'grades', 'hard %', round(100.0 * count(*) filter (where grade = 'hard') / nullif(count(*), 0), 1) from graded
  union all select 42, 'grades', 'good %', round(100.0 * count(*) filter (where grade = 'good') / nullif(count(*), 0), 1) from graded
  union all select 43, 'grades', 'easy %', round(100.0 * count(*) filter (where grade = 'easy') / nullif(count(*), 0), 1) from graded
  union all select 44, 'grades', 'first graded review of a word: again %', round(100.0 * count(*) filter (where grade = 'again' and gap is null) / nullif(count(*) filter (where gap is null), 0), 1) from graded
  -- Today's forgetting curve
  union all select 50 + bucket, 'recalled % by gap',
                   case bucket when 1 then 'under 1 day' when 2 then '1-6 days' when 3 then '7-29 days' else '30+ days' end
                   || ' (' || count(*) || ' reviews)',
                   round(100.0 * count(*) filter (where grade <> 'again') / count(*), 1)
            from gaps group by bucket
) r
order by ord;
