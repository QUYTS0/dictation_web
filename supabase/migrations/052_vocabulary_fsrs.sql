-- =====================================================
-- 052 — Vocabulary review: FSRS state, a richer review log, the v2 write path
-- =====================================================
--
-- Vocabulary learning plan, step V1 (.claude/vocabulary-learning-plan.md §4.2).
-- The route now schedules with FSRS (ts-fsrs, src/lib/vocabulary/schedule.ts)
-- instead of SM-2. This migration only stores what FSRS needs and logs more
-- about each review; the scheduling itself stays in the route.
--
--   vocabulary_items     — FSRS's card state, all nullable. Null = not yet
--                          reviewed under FSRS: the route treats it as a new
--                          card. The SM-2 columns stay (rollback), and
--                          next_review_at stays the one due date every screen
--                          reads.
--   vocabulary_reviews   — source (which screen or game), response_ms,
--                          scheduled (false = practice: logged, schedule not
--                          moved), client_review_id (a resend is never counted
--                          twice) and was_new (the word's first review: the
--                          10-new-words-a-day cap counts these).
--   fn_record_vocabulary_review_v2
--                        — the FSRS state + the log row in one transaction.
--                          Decides by itself whether the review is scheduled
--                          (plan §4.1, G2), and answers a resent
--                          client_review_id with the first result.
--
-- 046's fn_record_vocabulary_review stays until no running app version calls
-- it. XP, streaks and leagues read vocabulary_reviews as before: practice rows
-- count exactly like other reviews (XP pays per word per local day, 048).
--
-- Deploy order: apply this migration BEFORE deploying the app version whose
-- review route calls fn_record_vocabulary_review_v2 (until then that route
-- answers 503 "not available yet"). Re-runnable: every statement is
-- idempotent.
-- =====================================================

begin;

-- -------------------------------------------------------------------------
-- 1. FSRS state on each word
-- -------------------------------------------------------------------------

alter table vocabulary_items add column if not exists fsrs_stability double precision null;
alter table vocabulary_items add column if not exists fsrs_difficulty double precision null;
alter table vocabulary_items add column if not exists fsrs_state text null;
alter table vocabulary_items add column if not exists fsrs_lapses integer null;
alter table vocabulary_items add column if not exists fsrs_step integer null;

alter table vocabulary_items drop constraint if exists vocabulary_items_fsrs_state_check;
alter table vocabulary_items add constraint vocabulary_items_fsrs_state_check
  check (fsrs_state is null or fsrs_state in ('new', 'learning', 'review', 'relearning'));
alter table vocabulary_items drop constraint if exists vocabulary_items_fsrs_values_check;
alter table vocabulary_items add constraint vocabulary_items_fsrs_values_check
  check (
    (fsrs_stability is null or fsrs_stability > 0)
    and (fsrs_difficulty is null or fsrs_difficulty between 1 and 10)
    and (fsrs_lapses is null or fsrs_lapses >= 0)
    and (fsrs_step is null or fsrs_step >= 0)
  );

comment on column vocabulary_items.fsrs_state is
  'FSRS card state (052): new, learning, review or relearning. Null = never reviewed under FSRS (a new card).';

-- -------------------------------------------------------------------------
-- 2. The review log: what was played, how fast, and whether it counted
-- -------------------------------------------------------------------------

alter table vocabulary_reviews add column if not exists source text not null default 'card';
alter table vocabulary_reviews add column if not exists response_ms integer null;
alter table vocabulary_reviews add column if not exists scheduled boolean not null default true;
alter table vocabulary_reviews add column if not exists client_review_id uuid null;
alter table vocabulary_reviews add column if not exists was_new boolean not null default false;

alter table vocabulary_reviews drop constraint if exists vocabulary_reviews_source_check;
alter table vocabulary_reviews add constraint vocabulary_reviews_source_check
  check (source in ('card', 'meet', 'listen', 'rain', 'builder', 'new_scene', 'write', 'say'));
alter table vocabulary_reviews drop constraint if exists vocabulary_reviews_response_ms_check;
alter table vocabulary_reviews add constraint vocabulary_reviews_response_ms_check
  check (response_ms is null or (response_ms >= 0 and response_ms <= 3600000));

create unique index if not exists vocabulary_reviews_user_client_review_idx
  on vocabulary_reviews (user_id, client_review_id) where client_review_id is not null;

-- -------------------------------------------------------------------------
-- 3. The v2 write path
-- -------------------------------------------------------------------------
--
-- p_state is the FSRS result the route computed (src/lib/vocabulary/schedule.ts)
-- from the row it read, or null when the route found the word not due (a
-- practice result). The function locks the row and decides on its own:
--
--   scheduled = the word is new, due, or in a learning step  (G2)
--               AND the route sent a state
--   practice  = otherwise: the row is logged with scheduled = false and the
--               word is not touched
--
-- p_expected_last_reviewed_at is the row's last_reviewed_at as the route read
-- it: if another review landed in between, the state was computed from stale
-- data and the function raises stale_review_state (the route re-reads once).
--
-- Returns { item, scheduled, replayed }, or null when the item doesn't exist
-- or isn't the caller's. A client_review_id seen before returns the item as
-- it is now with that review's scheduled flag and replayed = true, and writes
-- nothing. Like 046, the caller could already update its own rows under RLS,
-- so accepting route-computed values grants no new capability.
create or replace function fn_record_vocabulary_review_v2(
  p_item_id uuid,
  p_grade text,
  p_source text,
  p_response_ms integer,
  p_client_review_id uuid,
  p_time_zone text,
  p_expected_last_reviewed_at timestamptz,
  p_state jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_item vocabulary_items%rowtype;
  v_tz text := case when p_time_zone is not null and fn_valid_time_zone(p_time_zone) then p_time_zone else null end;
  v_prior record;
  v_scheduled boolean;
  v_was_new boolean;
  v_stability double precision;
  v_difficulty double precision;
  v_state text;
  v_lapses integer;
  v_step integer;
  v_next timestamptz;
  v_interval numeric;
begin
  if v_user is null then raise exception 'authentication_required'; end if;
  if p_item_id is null
     or p_grade is null or p_grade not in ('again', 'hard', 'good', 'easy')
     or p_source is null or p_source not in ('card', 'meet', 'listen', 'rain', 'builder', 'new_scene', 'write', 'say')
     or (p_response_ms is not null and (p_response_ms < 0 or p_response_ms > 3600000)) then
    raise exception 'invalid_payload';
  end if;

  if p_state is not null then
    begin
      v_stability := (p_state->>'stability')::double precision;
      v_difficulty := (p_state->>'difficulty')::double precision;
      v_state := p_state->>'state';
      v_lapses := (p_state->>'lapses')::integer;
      v_step := (p_state->>'step')::integer;
      v_next := (p_state->>'next_review_at')::timestamptz;
      v_interval := (p_state->>'interval_days')::numeric;
    exception when others then
      raise exception 'invalid_payload';
    end;
    if v_stability is null or v_stability <= 0
       or v_difficulty is null or v_difficulty < 1 or v_difficulty > 10
       or v_state is null or v_state not in ('learning', 'review', 'relearning')
       or v_lapses is null or v_lapses < 0
       or v_step is null or v_step < 0
       or v_next is null
       or v_interval is null or v_interval < 0 then
      raise exception 'invalid_payload';
    end if;
  end if;

  -- A resend: answer with the first result, write nothing.
  if p_client_review_id is not null then
    select r.item_id, r.scheduled into v_prior
      from vocabulary_reviews r
     where r.user_id = v_user and r.client_review_id = p_client_review_id;
    if found then
      return jsonb_build_object(
        'item', (select to_jsonb(v) from vocabulary_items v where v.id = v_prior.item_id and v.user_id = v_user),
        'scheduled', v_prior.scheduled,
        'replayed', true);
    end if;
  end if;

  select * into v_item from vocabulary_items where id = p_item_id and user_id = v_user for update;
  if not found then return null; end if;

  v_scheduled := p_state is not null
    and (v_item.last_reviewed_at is null
         or v_item.next_review_at <= now()
         or v_item.fsrs_state in ('learning', 'relearning'));
  if v_scheduled and v_item.last_reviewed_at is distinct from p_expected_last_reviewed_at then
    raise exception 'stale_review_state';
  end if;
  v_was_new := v_scheduled and v_item.last_reviewed_at is null;

  begin
    if v_scheduled then
      update vocabulary_items
         set fsrs_stability = v_stability,
             fsrs_difficulty = v_difficulty,
             fsrs_state = v_state,
             fsrs_lapses = v_lapses,
             fsrs_step = v_step,
             next_review_at = v_next,
             -- The SM-2 columns follow along, so a rollback to the SM-2 app
             -- continues from a sensible interval.
             interval_days = v_interval,
             repetitions = case when p_grade = 'again' then 0 else repetitions + 1 end,
             last_reviewed_at = now()
       where id = p_item_id and user_id = v_user
      returning * into v_item;
    end if;

    insert into vocabulary_reviews (user_id, item_id, grade, reviewed_at, client_timezone, source, response_ms, scheduled, client_review_id, was_new)
    values (v_user, p_item_id, p_grade, now(), v_tz, p_source, p_response_ms, v_scheduled, p_client_review_id, v_was_new);
  exception when unique_violation then
    -- The same client_review_id landed concurrently: this attempt's writes
    -- are rolled back; answer like a resend.
    select r.item_id, r.scheduled into v_prior
      from vocabulary_reviews r
     where r.user_id = v_user and r.client_review_id = p_client_review_id;
    return jsonb_build_object(
      'item', (select to_jsonb(v) from vocabulary_items v where v.id = v_prior.item_id and v.user_id = v_user),
      'scheduled', v_prior.scheduled,
      'replayed', true);
  end;

  return jsonb_build_object('item', to_jsonb(v_item), 'scheduled', v_scheduled, 'replayed', false);
end;
$$;

revoke all on function fn_record_vocabulary_review_v2(uuid, text, text, integer, uuid, text, timestamptz, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function fn_record_vocabulary_review_v2(uuid, text, text, integer, uuid, text, timestamptz, jsonb)
  to authenticated;

commit;
