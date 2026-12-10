-- How many videos have no title, where that shows, and whether it still happens (.claude/video-titles-plan.md, T0).
--
-- READ-ONLY: it only counts; it changes nothing. Run it in the Supabase SQL editor. It returns counts for all users
-- together, never a title or a video ID.
-- "No title" means videos.title is null, empty or only spaces. Where it is missing, My Learning and the Dashboard show
-- "Video <id>", and the Mistakes page shows the bare ID.
--   videos   how many videos the row is about
--   missing  how many of those have no title (for "duration_sec", how many have no duration)
-- The app asks YouTube's oEmbed for a title when a video is added (/api/video/resolve) and again every time its script
-- is loaded with the title still empty (/api/transcript/[videoId] GET). So a video opened recently that still has no
-- title means oEmbed failed for it from the server, not that nobody tried.
with v as (
  select v.youtube_video_id as vid,
         v.created_at,
         nullif(btrim(coalesce(v.title, '')), '') is null as no_title,
         v.title = v.youtube_video_id as title_is_id,
         v.duration_sec is null as no_duration
  from videos v
),
opened as (
  -- The last time anyone studied the video (a study session) or touched it in My Learning: a stand-in for "opened".
  select vid, max(at) as last_opened_at from (
    select youtube_video_id as vid, last_activity_at as at from study_sessions
    union all
    select youtube_video_id, coalesce(last_activity_at, added_at) from user_videos
  ) x
  group by vid
),
facts as (
  select v.*,
    o.last_opened_at,
    exists (select 1 from user_videos uv where uv.youtube_video_id = v.vid) as in_library,
    exists (select 1 from transcripts t where t.youtube_video_id = v.vid and t.status = 'ready') as has_script,
    exists (select 1 from attempt_logs a join learning_sessions ls on ls.id = a.session_id
            where ls.youtube_video_id = v.vid and not a.is_correct) as has_mistake,
    exists (select 1 from vocabulary_items w where w.video_id = v.vid)
      or exists (select 1 from bookmarks b where b.video_id = v.vid) as has_saved
  from v
  left join opened o on o.vid = v.vid
)
select section, metric, videos, missing from (
  select 1 as ord, 'all' as section, 'videos' as metric,
         count(*) as videos, count(*) filter (where no_title) as missing from facts
  union all
  select 2, 'all', 'title is its own ID (counted as a title above)',
         count(*), count(*) filter (where title_is_id) from facts
  union all
  select 3, 'where it shows', 'in someone''s My Learning', count(*) filter (where in_library),
         count(*) filter (where in_library and no_title) from facts
  union all
  select 4, 'where it shows', 'with a ready script', count(*) filter (where has_script),
         count(*) filter (where has_script and no_title) from facts
  union all
  select 5, 'where it shows', 'with a mistake (Mistakes page)', count(*) filter (where has_mistake),
         count(*) filter (where has_mistake and no_title) from facts
  union all
  select 6, 'where it shows', 'with a saved word or bookmark', count(*) filter (where has_saved),
         count(*) filter (where has_saved and no_title) from facts
  union all
  select 7, 'still happening', 'opened in the last 7 days',
         count(*) filter (where last_opened_at >= now() - interval '7 days'),
         count(*) filter (where last_opened_at >= now() - interval '7 days' and no_title) from facts
  union all
  select 8, 'still happening', 'opened in the last 30 days',
         count(*) filter (where last_opened_at >= now() - interval '30 days'),
         count(*) filter (where last_opened_at >= now() - interval '30 days' and no_title) from facts
  union all
  select 9, 'still happening', 'added in the last 30 days',
         count(*) filter (where created_at >= now() - interval '30 days'),
         count(*) filter (where created_at >= now() - interval '30 days' and no_title) from facts
  union all
  select 10, 'still happening', 'never opened (no study session, in no My Learning)',
         count(*) filter (where last_opened_at is null),
         count(*) filter (where last_opened_at is null and no_title) from facts
  union all
  select 11, 'duration_sec', 'videos (missing = no duration)', count(*), count(*) filter (where no_duration) from facts
  union all
  select 100 + row_number() over (order by month)::int, 'by month added', month, videos, missing from (
    select to_char(date_trunc('month', created_at), 'YYYY-MM') as month,
           count(*) as videos, count(*) filter (where no_title) as missing
    from facts group by 1
  ) m
) r
order by ord;
