-- Which of migrations 020–051 are in this database (.claude/video-learning-management-plan.md, map of 2026-12-08).
--
-- READ-ONLY: it looks objects up in the catalogue; it never reads or changes app data. Run it in the Supabase
-- SQL editor. One row per migration: the object that migration created (or, for 031 and 045, what it changed)
-- and whether it is there. A missing object doesn't stop the query: everything is looked up by name.
-- 036 changed only function grants that later migrations changed again, so it has no marker of its own.
with checks(migration, marker, kind, obj, col) as (
  values
    ('020', 'transcripts.content_fingerprint', 'column', 'transcripts', 'content_fingerprint'),
    ('021', 'fn_publish_transcript_revision', 'function', 'fn_publish_transcript_revision', null),
    ('022', 'learning_sessions.round_number', 'column', 'learning_sessions', 'round_number'),
    ('023', 'study_sessions', 'table', 'study_sessions', null),
    ('024', 'attempt_logs.study_session_id', 'column', 'attempt_logs', 'study_session_id'),
    ('025', 'shadowing_attempts', 'table', 'shadowing_attempts', null),
    ('026', 'listening_progress', 'table', 'listening_progress', null),
    ('027', 'user_videos', 'table', 'user_videos', null),
    ('028', 'activity_flush_log', 'table', 'activity_flush_log', null),
    ('029', 'users.is_admin', 'column', 'users', 'is_admin'),
    ('030', 'index learning_sessions_one_active_per_video', 'table', 'learning_sessions_one_active_per_video', null),
    ('031', 'signed-in users cannot insert into attempt_logs', 'no_insert', 'attempt_logs', null),
    ('032', 'fn_record_dictation_attempt', 'function', 'fn_record_dictation_attempt', null),
    ('033', 'fn_record_shadowing_attempt', 'function', 'fn_record_shadowing_attempt', null),
    ('034', 'shadowing_attempts.word_match_request_seq', 'column', 'shadowing_attempts', 'word_match_request_seq'),
    ('035', 'fn_get_or_create_study_session', 'function', 'fn_get_or_create_study_session', null),
    ('037', 'app_write_gate.legacy_writes_retired', 'column', 'app_write_gate', 'legacy_writes_retired'),
    ('038', 'fn_shadowing_round_results', 'function', 'fn_shadowing_round_results', null),
    ('039', 'fn_sync_study_activity', 'function', 'fn_sync_study_activity', null),
    ('040', 'fn_round_report', 'function', 'fn_round_report', null),
    ('041', 'fn_delete_transcript_revision', 'function', 'fn_delete_transcript_revision', null),
    ('042', 'fn_history_video_sessions', 'function', 'fn_history_video_sessions', null),
    ('043', 'explanation_operations', 'table', 'explanation_operations', null),
    ('044', 'round_assessments', 'table', 'round_assessments', null),
    ('045', 'fn_assessment_finish checks identity before accepted retries', 'fn045', 'fn_assessment_finish', null),
    ('046', 'vocabulary_reviews', 'table', 'vocabulary_reviews', null),
    ('047', 'users.daily_goal_minutes', 'column', 'users', 'daily_goal_minutes'),
    ('048', 'fn_my_xp', 'function', 'fn_my_xp', null),
    ('049', 'achievement_tiers', 'table', 'achievement_tiers', null),
    ('050', 'user_league_state', 'table', 'user_league_state', null),
    ('051', 'vocabulary_items.transcript_id', 'column', 'vocabulary_items', 'transcript_id')
),
fns as (
  select p.proname, pg_get_functiondef(p.oid) as def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prokind = 'f'
)
select
  c.migration,
  c.marker,
  case c.kind
    when 'table' then to_regclass('public.' || c.obj) is not null
    when 'column' then exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = c.obj and column_name = c.col
    )
    when 'function' then exists (select 1 from fns where fns.proname = c.obj)
    when 'no_insert' then to_regclass('public.' || c.obj) is not null
      and not has_table_privilege('authenticated', 'public.' || c.obj, 'INSERT')
    when 'fn045' then exists (
      select 1 from fns
      where fns.proname = c.obj
        and strpos(fns.def, 'invalid_identity') > 0
        and strpos(fns.def, 'invalid_identity') < strpos(fns.def, 'already_accepted')
    )
  end as applied
from checks c
order by c.migration;
