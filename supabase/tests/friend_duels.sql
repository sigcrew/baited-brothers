-- 친구 대결(20261203090100_friend_duels.sql) 시나리오 검사. 로컬 DB에서만 돌린다.
--
--   docker exec -i supabase_db_<project_id> psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/friend_duels.sql
--
-- 하나의 트랜잭션으로 돌리고 마지막에 되돌린다(데이터를 남기지 않는다). 실패하면 assert 가 예외를 던진다.
begin;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function pg_temp.act_as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
end $$;

create or replace function pg_temp.check(p_ok boolean, p_label text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FAILED: %', p_label; end if;
  raise notice 'ok: %', p_label;
end $$;

-- ── 사람과 친구 ──
select pg_temp.act_as_admin();
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
values ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.local', '{"display_name":"민수"}'),
       ('bbbbbbbb-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.local', '{"display_name":"철수"}'),
       ('cccccccc-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@test.local', '{"display_name":"영희"}');
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'accepted', now());

-- 인증 상태를 직접 넣는 시험용 조과가 증거 제약(verified_catch_requires_evidence)을 통과하도록 빈 칸을 채운다.
create or replace function pg_temp.fill_test_catch() returns trigger language plpgsql as $$
begin
  new.image_path := coalesce(new.image_path, new.user_id || '/catches/' || new.id || '.jpg');
  new.id_method := coalesce(new.id_method, 'fallback_catalog');
  new.image_hash := coalesce(new.image_hash, encode(sha256(convert_to(new.id::text, 'UTF8')), 'hex'));
  new.verification_version := coalesce(new.verification_version, 3);
  new.verified_at := coalesce(new.verified_at, now());
  new.location_accuracy_m := coalesce(new.location_accuracy_m, 10);
  new.location_captured_at := coalesce(new.location_captured_at, new.captured_at);
  return new;
end $$;
create trigger aaa_fill_test_catch before insert on public.user_catches
  for each row execute function pg_temp.fill_test_catch();

create temp table t (k text primary key, v text) on commit drop;
grant all on t to authenticated;

-- ── 열기·참가 ──
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((public.open_duel(35.05, 129.1, 10, true, 120, 3000, null))->>'reason' = 'location_mocked', 'mocked location cannot open a duel');
select pg_temp.check((public.open_duel(35.05, 129.1, 250, false, 120, 3000, null))->>'reason' = 'location_inaccurate', 'inaccurate location cannot open a duel');
select pg_temp.check((public.open_duel(35.05, 129.1, 10, false, 30, 3000, null))->>'reason' = 'invalid', 'duration under 1 hour is invalid');
insert into t select 'open1', public.open_duel(35.05, 129.1, 10, false, 120, 3000, null)::text;
select pg_temp.check((select (v::jsonb)->>'ok' from t where k = 'open1') = 'true', 'A opens a duel');
select pg_temp.check((public.open_duel(35.05, 129.1, 10, false, 120, 3000, null))->>'reason' = 'busy', 'A cannot open a second duel');

select pg_temp.act_as('cccccccc-0000-0000-0000-000000000003');
select pg_temp.check((public.join_duel((select (v::jsonb)->>'code' from t where k = 'open1'), 35.05, 129.1, 10, false))->>'reason' = 'not_friend', 'a non-friend cannot join');

select pg_temp.act_as('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check((public.join_duel('ZZZZZZ', 35.05, 129.1, 10, false))->>'reason' = 'not_found', 'a wrong code is not found');
select pg_temp.check((public.join_duel((select (v::jsonb)->>'code' from t where k = 'open1'), 35.06, 129.1, 10, false))->>'reason' = 'too_far', 'joining 1.1km away is too far');
select pg_temp.check((public.join_duel((select (v::jsonb)->>'code' from t where k = 'open1'), 35.05, 129.1, 10, true))->>'reason' = 'location_mocked', 'a mocked location cannot join');
insert into t select 'join1', public.join_duel((select (v::jsonb)->>'code' from t where k = 'open1'), 35.0503, 129.1003, 15, false)::text;
select pg_temp.check((select (v::jsonb)->>'ok' from t where k = 'join1') = 'true', 'B joins from 40m away');
insert into t values ('duel1', (select (v::jsonb)->>'id' from t where k = 'open1'));
select pg_temp.check((public.get_duel((select v::uuid from t where k = 'duel1')))->>'phase' = 'live', 'the duel is live');

-- ── 조과 ──
select pg_temp.act_as_admin();
-- 대결 시작을 2시간 전으로 당겨 조과 시각을 넣기 쉽게 한다.
update public.duels set starts_at = now() - interval '2 hours', ends_at = now() + interval '1 minute',
                        settle_after = now() + interval '1 day'
 where id = (select v::uuid from t where k = 'duel1');
insert into public.user_catches (id, user_id, fish_id, capture_method, captured_at, location_lat, location_lng,
                                 verification_status, capture_platform, location_mocked, image_path, thumbnail_path)
select x.id::uuid, x.user_id::uuid, (select id from public.fishes order by name limit 1), x.method::public.capture_method,
       now() - x.ago::interval, x.lat, x.lng, x.status::public.catch_verification_status, x.platform, x.mocked,
       x.user_id || '/catches/' || x.id || '.jpg', x.user_id || '/catches/' || x.id || '_thumb.jpg'
  from (values
    -- A: 자동 인정(현장 인증 + Android 실제 위치)
    ('a0000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'live_camera', '90 minutes', 35.051, 129.101, 'field_verified', 'android', false),
    -- A: 일반 기록 → 상대 인정 필요, 미끼 증거 아님
    ('a0000000-0000-0000-0000-00000000000b', 'aaaaaaaa-0000-0000-0000-000000000001', 'live_camera', '80 minutes', 35.052, 129.102, 'general_record', 'android', false),
    -- A: 사진첩 → 대상 아님
    ('a0000000-0000-0000-0000-00000000000c', 'aaaaaaaa-0000-0000-0000-000000000001', 'photo_library', '70 minutes', 35.051, 129.101, 'metadata_verified', null, null),
    -- A: 범위(3km) 밖 → 대상 아님
    ('a0000000-0000-0000-0000-00000000000d', 'aaaaaaaa-0000-0000-0000-000000000001', 'live_camera', '60 minutes', 35.2, 129.1, 'field_verified', 'android', false),
    -- A: 시작 전 → 대상 아님
    ('a0000000-0000-0000-0000-00000000000e', 'aaaaaaaa-0000-0000-0000-000000000001', 'live_camera', '3 hours', 35.051, 129.101, 'field_verified', 'android', false),
    -- B: iOS 현장 인증 → 상대 인정 필요, 인정되면 미끼 증거
    ('b0000000-0000-0000-0000-00000000000a', 'bbbbbbbb-0000-0000-0000-000000000002', 'live_camera', '50 minutes', 35.049, 129.099, 'field_verified', 'ios', null),
    -- B: 예전 앱 버전 현장 인증 → 상대 인정 필요, 미끼 증거 아님
    ('b0000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000002', 'live_camera', '40 minutes', 35.049, 129.099, 'field_verified', null, null),
    -- B: Android 가짜 위치 → 인증은 general_record 로 났을 것, 상대 인정 필요
    ('b0000000-0000-0000-0000-00000000000c', 'bbbbbbbb-0000-0000-0000-000000000002', 'live_camera', '30 minutes', 35.049, 129.099, 'general_record', 'android', true)
  ) as x(id, user_id, method, ago, lat, lng, status, platform, mocked);

-- ── 인정 ──
select pg_temp.act_as('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check((public.review_duel_catch((select v::uuid from t where k = 'duel1'), 'a0000000-0000-0000-0000-00000000000a', true))->>'reason' = 'not_reviewable', 'auto catches are not reviewable');
select pg_temp.check((public.review_duel_catch((select v::uuid from t where k = 'duel1'), 'b0000000-0000-0000-0000-00000000000a', true))->>'reason' = 'not_found', 'I cannot review my own catch');
select pg_temp.check((public.review_duel_catch((select v::uuid from t where k = 'duel1'), 'a0000000-0000-0000-0000-00000000000c', true))->>'reason' = 'not_found', 'library photos are not in the duel');
select pg_temp.check((public.review_duel_catch((select v::uuid from t where k = 'duel1'), 'a0000000-0000-0000-0000-00000000000b', true))->>'ok' = 'true', 'B accepts A''s general record');
select pg_temp.check(public.can_view_duel_photo('aaaaaaaa-0000-0000-0000-000000000001/catches/a0000000-0000-0000-0000-00000000000b_thumb.jpg'), 'B can sign A''s duel catch photo');
select pg_temp.check(not public.can_view_duel_photo('aaaaaaaa-0000-0000-0000-000000000001/catches/a0000000-0000-0000-0000-00000000000e_thumb.jpg'), 'B cannot sign A''s catch from before the duel');
select pg_temp.check(not public.can_view_duel_photo('aaaaaaaa-0000-0000-0000-000000000001/avatar.jpg'), 'B cannot sign A''s other files');

select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((public.review_duel_catch((select v::uuid from t where k = 'duel1'), 'b0000000-0000-0000-0000-00000000000a', true))->>'ok' = 'true', 'A accepts B''s iOS catch');
select pg_temp.check((public.review_duel_catch((select v::uuid from t where k = 'duel1'), 'b0000000-0000-0000-0000-00000000000c', false))->>'ok' = 'true', 'A rejects B''s mocked catch');
insert into t values ('get1', public.get_duel((select v::uuid from t where k = 'duel1'))::text);
select pg_temp.check((select (v::jsonb)->>'my_score' from t where k = 'get1') = '2', 'A scores 2 (auto + accepted)');
select pg_temp.check((select (v::jsonb)->>'opponent_score' from t where k = 'get1') = '1', 'B scores 1 (accepted iOS; legacy unreviewed, mocked rejected)');
select pg_temp.check((select jsonb_array_length((v::jsonb)->'catches') from t where k = 'get1') = 5, 'five catches are in range');
select pg_temp.check((select count(*) from t, jsonb_array_elements((v::jsonb)->'catches') e where k = 'get1' and e->>'state' = 'waiting') = 1, 'the legacy catch waits for review');
select pg_temp.check((public.confirm_duel((select v::uuid from t where k = 'duel1')))->>'reason' = 'not_ended', 'cannot confirm before the end');

-- ── 정산 ──
select pg_temp.act_as_admin();
update public.duels set ends_at = now() - interval '1 minute' where id = (select v::uuid from t where k = 'duel1');
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((public.confirm_duel((select v::uuid from t where k = 'duel1')))->>'settled' = 'false', 'one confirmation does not settle');
select pg_temp.check((public.get_duel((select v::uuid from t where k = 'duel1')))->>'phase' = 'tallying', 'the duel is tallying');
select pg_temp.act_as('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check((public.confirm_duel((select v::uuid from t where k = 'duel1')))->>'settled' = 'true', 'both confirmations settle');
insert into t values ('getB', public.get_duel((select v::uuid from t where k = 'duel1'))::text);
select pg_temp.check((select (v::jsonb)->>'outcome' from t where k = 'getB') = 'loss', 'B lost');
select pg_temp.check((select (v::jsonb)->>'my_reward' from t where k = 'getB') = '5', 'B gets the loss bait (accepted iOS catch is evidence)');
select pg_temp.check((public.review_duel_catch((select v::uuid from t where k = 'duel1'), 'a0000000-0000-0000-0000-00000000000b', false))->>'reason' = 'closed', 'reviews close after settlement');
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((public.get_duel((select v::uuid from t where k = 'duel1')))->>'my_reward' = '25', 'A gets the win bait');
select pg_temp.act_as_admin();
select pg_temp.check((select count(*) from public.bait_ledger where reason = 'tournament' and ref_id = (select v from t where k = 'duel1')) = 2, 'two ledger rows');
select pg_temp.check(not private.settle_duel((select v::uuid from t where k = 'duel1')), 'settling twice does nothing');

-- ── 같은 상대 같은 주: 기록만 ──
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
insert into t select 'open2', public.open_duel(35.05, 129.1, 10, false, 60, 10000, null)::text;
select pg_temp.act_as('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check((public.join_duel((select (v::jsonb)->>'code' from t where k = 'open2'), 35.05, 129.1, 10, false))->>'ok' = 'true', 'second duel starts');
insert into t values ('duel2', (select (v::jsonb)->>'id' from t where k = 'open2'));
select pg_temp.act_as_admin();
-- 첫 대결의 조과(30분 전 이전)와 겹치지 않게 25분 전에 시작한 것으로 둔다.
update public.duels set starts_at = now() - interval '25 minutes', ends_at = now() - interval '1 minute', settle_after = now() - interval '1 second'
 where id = (select v::uuid from t where k = 'duel2');
insert into public.user_catches (user_id, fish_id, capture_method, captured_at, location_lat, location_lng, verification_status, capture_platform, location_mocked)
values ('aaaaaaaa-0000-0000-0000-000000000001', (select id from public.fishes order by name limit 1), 'live_camera', now() - interval '20 minutes', 35.05, 129.1, 'field_verified', 'android', false),
       ('bbbbbbbb-0000-0000-0000-000000000002', (select id from public.fishes order by name limit 1), 'live_camera', now() - interval '15 minutes', 35.05, 129.1, 'field_verified', 'android', false);
-- 아무도 열어 보지 않아도 예약 작업이 정산한다.
select pg_temp.check(private.settle_due_duels() >= 1, 'the cron job settles the due duel');
select pg_temp.check((select winner_id is null and challenger_count = 1 and opponent_count = 1 from public.duels where id = (select v::uuid from t where k = 'duel2')), 'second duel is a 1:1 draw');
select pg_temp.check((select challenger_reward = 0 and challenger_reward_note = 'same_opponent_this_week' from public.duels where id = (select v::uuid from t where k = 'duel2')), 'same opponent twice a week gets no bait');

-- ── 목표 어종과 증거 없는 대결 ──
delete from public.friendships;
insert into public.friendships (user_low, user_high, requested_by, status, accepted_at)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'accepted', now());
select pg_temp.act_as('cccccccc-0000-0000-0000-000000000003');
insert into t select 'open3', public.open_duel(35.05, 129.1, 10, false, 60, 3000, (select id from public.fishes order by name desc limit 1))::text;
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((public.join_duel((select (v::jsonb)->>'code' from t where k = 'open3'), 35.05, 129.1, 10, false))->>'ok' = 'true', 'target-species duel starts');
insert into t values ('duel3', (select (v::jsonb)->>'id' from t where k = 'open3'));
select pg_temp.act_as_admin();
update public.duels set starts_at = now() - interval '12 minutes' where id = (select v::uuid from t where k = 'duel3');
insert into public.user_catches (id, user_id, fish_id, capture_method, captured_at, location_lat, location_lng, verification_status, capture_platform, location_mocked)
values ('c0000000-0000-0000-0000-00000000000a', 'cccccccc-0000-0000-0000-000000000003', (select id from public.fishes order by name desc limit 1), 'live_camera', now() - interval '10 minutes', 35.05, 129.1, 'general_record', 'android', false),
       ('a0000000-0000-0000-0000-0000000000aa', 'aaaaaaaa-0000-0000-0000-000000000001', (select id from public.fishes order by name limit 1), 'live_camera', now() - interval '10 minutes', 35.05, 129.1, 'field_verified', 'android', false);
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((public.review_duel_catch((select v::uuid from t where k = 'duel3'), 'c0000000-0000-0000-0000-00000000000a', true))->>'ok' = 'true', 'A accepts C''s target catch');
insert into t values ('get3', public.get_duel((select v::uuid from t where k = 'duel3'))::text);
select pg_temp.check((select (v::jsonb)->>'my_score' from t where k = 'get3') = '0', 'off-target catches do not count');
select pg_temp.check((select count(*) from t, jsonb_array_elements((v::jsonb)->'catches') e where k = 'get3' and e->>'state' = 'off_target') = 1, 'the off-target catch is shown as such');
select pg_temp.act_as_admin();
update public.duels set ends_at = now() - interval '1 minute', settle_after = now() - interval '1 second' where id = (select v::uuid from t where k = 'duel3');
select private.settle_due_duels();
select pg_temp.check((select winner_id = 'cccccccc-0000-0000-0000-000000000003' and challenger_reward = 0 and challenger_reward_note = 'no_evidence'
                        and opponent_reward = 0
                        from public.duels where id = (select v::uuid from t where k = 'duel3')),
                     'a win with only accepted catches is recorded without bait');

-- ── 열린 대결 만료·취소, 표는 앱에 닫혀 있다 ──
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
insert into t select 'open4', public.open_duel(35.05, 129.1, 10, false, 60, 3000, null)::text;
select pg_temp.check((public.cancel_duel((select ((v::jsonb)->>'id')::uuid from t where k = 'open4')))->>'ok' = 'true', 'the opener can cancel before anyone joins');
select pg_temp.check((select jsonb_array_length(public.list_my_duels())) = 3, 'canceled duels are not listed');
do $$ begin
  perform 1 from public.duels;
  raise exception 'FAILED: duels should not be readable';
exception when insufficient_privilege then raise notice 'ok: duels table is closed to the app';
end $$;

rollback;
