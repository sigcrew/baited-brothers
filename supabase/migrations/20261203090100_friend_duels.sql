-- 친구 1:1 "같이 낚시" 대결(2단계). 설계: docs/friend-duels.md
--
-- 원칙
-- 1. 현장에서 시작한다. 한 사람이 열면 참가 코드가 나오고, 500m 안의 친구가 코드를 넣으면 바로 시작한다.
-- 2. 점수는 앱 카메라로 대결 중, 장소 범위 안에서 찍은 조과다. 현장 인증 + Android 실제 위치는 자동 인정,
--    나머지는 상대가 "인정"해야 점수가 된다.
-- 3. 미끼는 서버 증거(현장 인증 + Android mocked=false 또는 iOS)가 본인 점수에 1마리 이상 있을 때만 준다.
--    "인정"은 짜고 하는 두 사람을 막지 못하므로 미끼 조건에 쓰지 않는다.
-- 4. 표는 앱에서 직접 읽지도 쓰지도 못한다. 전부 아래 함수로만 다룬다(친구 1단계와 같다).
-- 5. 미끼는 계정 사이를 이동하지 않는다. 앱이 bait_ledger 에 reason 'tournament', ref_id = 대결 id 로 적는다.

-- ── 규칙 숫자 ──────────────────────────────────────────────

insert into public.bait_rules (key, value, note) values
  ('duel_win', 25, '친구 대결 승리(상대 점수 1마리 이상, 본인 현장 인증 조과 1마리 이상)'),
  ('duel_draw', 10, '친구 대결 무승부(둘 다 1마리 이상, 본인 현장 인증 조과 1마리 이상)'),
  ('duel_loss', 5, '친구 대결 패배(본인 현장 인증 조과 1마리 이상)'),
  ('duel_weekly_cap', 3, '대결 보상을 받는 횟수, 한 주(월~일, 대결 시작 시각 기준). 같은 상대는 주 1회')
on conflict (key) do update set value = excluded.value, note = excluded.note;

-- ── 표 ────────────────────────────────────────────────────

create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references auth.users (id) on delete cascade,
  opponent_id uuid references auth.users (id) on delete cascade,
  join_code text,
  join_expires_at timestamptz not null,
  start_lat double precision not null check (start_lat between -90 and 90),
  start_lng double precision not null check (start_lng between -180 and 180),
  start_accuracy_m real,
  opponent_lat double precision,
  opponent_lng double precision,
  radius_m integer not null check (radius_m in (3000, 10000)),
  duration_minutes integer not null check (duration_minutes between 60 and 720),
  target_fish_id uuid references public.fishes (id),
  status text not null default 'open' check (status in ('open', 'active', 'settled', 'canceled')),
  starts_at timestamptz,
  ends_at timestamptz,
  settle_after timestamptz,
  challenger_confirmed_at timestamptz,
  opponent_confirmed_at timestamptz,
  challenger_count integer,
  opponent_count integer,
  winner_id uuid references auth.users (id) on delete set null,
  challenger_reward integer,
  opponent_reward integer,
  challenger_reward_note text,
  opponent_reward_note text,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  check (opponent_id is null or opponent_id <> challenger_id),
  check (status not in ('active', 'settled')
         or (opponent_id is not null and starts_at is not null and ends_at is not null and settle_after is not null)),
  check ((status = 'settled') = (settled_at is not null))
);
create unique index if not exists duels_open_join_code_key on public.duels (join_code) where status = 'open';
create index if not exists duels_challenger_idx on public.duels (challenger_id, created_at desc);
create index if not exists duels_opponent_idx on public.duels (opponent_id, created_at desc);
create index if not exists duels_due_idx on public.duels (settle_after) where status = 'active';

-- 상대 조과에 대한 인정. 한 대결의 한 조과에 한 줄.
create table if not exists public.duel_catch_reviews (
  duel_id uuid not null references public.duels (id) on delete cascade,
  catch_id uuid not null references public.user_catches (id) on delete cascade,
  reviewer_id uuid not null references auth.users (id) on delete cascade,
  accepted boolean not null,
  reviewed_at timestamptz not null default now(),
  primary key (duel_id, catch_id)
);

-- 참가 코드 입력 횟수(하루 제한용). 틀린 코드도 센다.
create table if not exists private.duel_join_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists duel_join_attempts_user_idx on private.duel_join_attempts (user_id, created_at);

alter table public.duels enable row level security;
alter table public.duel_catch_reviews enable row level security;
alter table private.duel_join_attempts enable row level security;
revoke all on public.duels from anon, authenticated;
revoke all on public.duel_catch_reviews from anon, authenticated;
revoke all on private.duel_join_attempts from anon, authenticated;

-- ── 내부 함수 ──────────────────────────────────────────────

-- 두 좌표 사이 거리(m). PostGIS 없이 하버사인.
create or replace function private.distance_m(p_lat1 double precision, p_lng1 double precision,
                                              p_lat2 double precision, p_lng2 double precision)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371000 * asin(least(1, sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2)) * power(sin(radians(p_lng2 - p_lng1) / 2), 2))));
$$;

-- 참가 코드. 친구 코드와 같은 31자 알파벳, 6자리. 열려 있는 대결끼리만 겹치지 않으면 된다.
create or replace function private.new_duel_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '')
      into v_code
      from generate_series(1, 6);
    exit when not exists (select 1 from public.duels where status = 'open' and join_code = v_code);
  end loop;
  return v_code;
end;
$$;

-- 코드가 만료된 대결은 취소로 돌린다(읽을 때마다 부른다).
create or replace function private.expire_open_duels()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.duels set status = 'canceled', join_code = null
   where status = 'open' and join_expires_at < now();
$$;

-- 대결의 대상 조과와 각 조과의 상태. 점수·화면·사진 권한이 모두 이 함수 하나를 본다.
--   auto      : 현장 인증 + Android 실제 위치(mocked=false). 인정 없이 점수.
--   evidence  : 미끼 증거가 될 수 있는 조과(현장 인증 + (Android mocked=false 또는 iOS)).
--   on_target : 목표 어종 종목이면 그 어종인지. 아니면 항상 true.
--   review    : 상대의 인정(true) / 인정 안 함(false) / 아직(null).
--   counted   : 점수에 들어가는지.
create or replace function private.duel_catch_rows(p_duel uuid)
returns table (
  catch_id uuid,
  user_id uuid,
  fish_id uuid,
  species_name text,
  size_cm numeric,
  thumbnail_path text,
  image_path text,
  captured_at timestamptz,
  verification_status text,
  auto boolean,
  evidence boolean,
  on_target boolean,
  review boolean,
  counted boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id,
         c.user_id,
         c.fish_id,
         coalesce(nullif(btrim(f.name_ko), ''), f.name, nullif(btrim(c.custom_species_name), ''), '이름 없는 어종'),
         c.size_cm::numeric,
         c.thumbnail_path,
         c.image_path,
         c.captured_at,
         c.verification_status::text,
         x.auto,
         x.evidence_eligible and x.on_target and (x.auto or r.accepted is true),
         x.on_target,
         r.accepted,
         x.on_target and (x.auto or r.accepted is true)
    from public.duels d
    join public.user_catches c on c.user_id in (d.challenger_id, d.opponent_id)
    left join public.fishes f on f.id = c.fish_id
    left join public.duel_catch_reviews r on r.duel_id = d.id and r.catch_id = c.id
    cross join lateral (
      select
        (c.verification_status::text = 'field_verified'
          and c.capture_platform = 'android' and c.location_mocked is false) as auto,
        (c.verification_status::text = 'field_verified'
          and ((c.capture_platform = 'android' and c.location_mocked is false) or c.capture_platform = 'ios')) as evidence_eligible,
        (d.target_fish_id is null or c.fish_id = d.target_fish_id) as on_target
    ) x
   where d.id = p_duel
     and d.status in ('active', 'settled')
     and c.capture_method::text = 'live_camera'
     and c.captured_at >= d.starts_at
     and c.captured_at <= d.ends_at
     and c.location_lat is not null
     and c.location_lng is not null
     and private.distance_m(d.start_lat, d.start_lng, c.location_lat, c.location_lng) <= d.radius_m;
$$;

-- 한 사람의 미끼를 정한다. 반환: (미끼, 못 받은 이유). 이유가 null이면 받은 것이다.
create or replace function private.duel_reward(
  p_duel public.duels,
  p_user uuid,
  p_other uuid,
  p_my_count integer,
  p_other_count integer,
  p_my_evidence integer
)
returns table (amount integer, note text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_week_start timestamptz := date_trunc('week', p_duel.starts_at at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  v_week_end timestamptz := v_week_start + interval '7 days';
  v_amount integer;
begin
  if p_my_evidence < 1 then
    return query select 0, 'no_evidence'::text;
    return;
  end if;
  if p_my_count > p_other_count then
    if p_other_count < 1 then
      return query select 0, 'opponent_no_catch'::text;
      return;
    end if;
    v_amount := private.bait_rule('duel_win');
  elsif p_my_count = p_other_count then
    v_amount := private.bait_rule('duel_draw');
  else
    v_amount := private.bait_rule('duel_loss');
  end if;

  -- 같은 상대와는 주 1회, 전체 주 N회(대결 시작 시각의 한국 주 기준).
  if exists (
    select 1
      from public.bait_ledger l
      join public.duels d2 on d2.id::text = l.ref_id
     where l.user_id = p_user and l.reason = 'tournament' and l.amount > 0
       and d2.id <> p_duel.id
       and d2.starts_at >= v_week_start and d2.starts_at < v_week_end
       and p_other in (d2.challenger_id, d2.opponent_id)
  ) then
    return query select 0, 'same_opponent_this_week'::text;
    return;
  end if;
  if (select count(*)
        from public.bait_ledger l
        join public.duels d2 on d2.id::text = l.ref_id
       where l.user_id = p_user and l.reason = 'tournament' and l.amount > 0
         and d2.id <> p_duel.id
         and d2.starts_at >= v_week_start and d2.starts_at < v_week_end) >= private.bait_rule('duel_weekly_cap') then
    return query select 0, 'weekly_cap'::text;
    return;
  end if;
  return query select v_amount, null::text;
end;
$$;

-- 정산. 끝났고 (둘 다 확정했거나 24시간이 지났으면) 점수를 고정하고 미끼를 적는다. 두 번 불려도 한 번만 정산된다.
create or replace function private.settle_duel(p_duel uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duel public.duels%rowtype;
  v_c_count integer;
  v_o_count integer;
  v_c_evidence integer;
  v_o_evidence integer;
  v_winner uuid;
  v_c record;
  v_o record;
begin
  select * into v_duel from public.duels where id = p_duel;
  if not found or v_duel.status <> 'active' or now() < v_duel.ends_at then
    return false;
  end if;
  if now() < v_duel.settle_after
     and (v_duel.challenger_confirmed_at is null or v_duel.opponent_confirmed_at is null) then
    return false;
  end if;

  -- 같은 사람의 다른 대결 정산과 주간 상한을 동시에 넘지 않게, 두 사람을 정해진 순서로 잠근다.
  perform pg_advisory_xact_lock(hashtextextended('duel-bait:' || least(v_duel.challenger_id, v_duel.opponent_id)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('duel-bait:' || greatest(v_duel.challenger_id, v_duel.opponent_id)::text, 0));
  select * into v_duel from public.duels where id = p_duel for update;
  if v_duel.status <> 'active' then
    return false;
  end if;

  select count(*) filter (where r.user_id = v_duel.challenger_id and r.counted),
         count(*) filter (where r.user_id = v_duel.opponent_id and r.counted),
         count(*) filter (where r.user_id = v_duel.challenger_id and r.evidence),
         count(*) filter (where r.user_id = v_duel.opponent_id and r.evidence)
    into v_c_count, v_o_count, v_c_evidence, v_o_evidence
    from private.duel_catch_rows(p_duel) r;

  v_winner := case when v_c_count > v_o_count then v_duel.challenger_id
                   when v_o_count > v_c_count then v_duel.opponent_id end;

  select * into v_c from private.duel_reward(v_duel, v_duel.challenger_id, v_duel.opponent_id, v_c_count, v_o_count, v_c_evidence);
  select * into v_o from private.duel_reward(v_duel, v_duel.opponent_id, v_duel.challenger_id, v_o_count, v_c_count, v_o_evidence);

  if v_c.amount > 0 then
    perform private.grant_bait(v_duel.challenger_id, v_c.amount, 'tournament', p_duel::text);
  end if;
  if v_o.amount > 0 then
    perform private.grant_bait(v_duel.opponent_id, v_o.amount, 'tournament', p_duel::text);
  end if;

  update public.duels
     set status = 'settled',
         challenger_count = v_c_count,
         opponent_count = v_o_count,
         winner_id = v_winner,
         challenger_reward = v_c.amount,
         opponent_reward = v_o.amount,
         challenger_reward_note = v_c.note,
         opponent_reward_note = v_o.note,
         settled_at = now()
   where id = p_duel;
  return true;
end;
$$;

-- 아무도 열어 보지 않는 대결을 정산한다(pg_cron, 매시간).
create or replace function private.settle_due_duels()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_settled integer := 0;
begin
  perform private.expire_open_duels();
  for v_id in select id from public.duels where status = 'active' and settle_after <= now() order by settle_after limit 500 loop
    if private.settle_duel(v_id) then
      v_settled := v_settled + 1;
    end if;
  end loop;
  return v_settled;
end;
$$;

-- 지금 대결이 걸려 있는지(열어 둔 대결, 또는 아직 끝나지 않은 대결).
create or replace function private.duel_busy(p_user uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.duels
   where p_user in (challenger_id, opponent_id)
     and (status = 'open' or (status = 'active' and ends_at > now()))
   order by created_at desc
   limit 1;
$$;

create or replace function private.duel_phase(p_duel public.duels)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_duel.status = 'open' then 'open'
    when p_duel.status = 'active' and now() < p_duel.ends_at then 'live'
    when p_duel.status = 'active' then 'tallying'
    else p_duel.status
  end;
$$;

-- 앱에 보내는 대결 요약. 점수는 정산 전이면 지금 센 값, 정산 후면 고정된 값.
create or replace function private.duel_summary(p_duel public.duels, p_me uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_is_challenger boolean := p_duel.challenger_id = p_me;
  v_other uuid := case when p_duel.challenger_id = p_me then p_duel.opponent_id else p_duel.challenger_id end;
  v_my integer;
  v_their integer;
begin
  if p_duel.status = 'settled' then
    v_my := case when v_is_challenger then p_duel.challenger_count else p_duel.opponent_count end;
    v_their := case when v_is_challenger then p_duel.opponent_count else p_duel.challenger_count end;
  elsif p_duel.status = 'active' then
    select count(*) filter (where r.user_id = p_me and r.counted),
           count(*) filter (where r.user_id = v_other and r.counted)
      into v_my, v_their
      from private.duel_catch_rows(p_duel.id) r;
  end if;
  return jsonb_build_object(
    'id', p_duel.id,
    'phase', private.duel_phase(p_duel),
    'role', case when v_is_challenger then 'challenger' else 'opponent' end,
    'opponent', case when v_other is null then null
                     else jsonb_build_object('id', v_other, 'name', private.friend_name(v_other)) end,
    'code', case when p_duel.status = 'open' and v_is_challenger then p_duel.join_code end,
    'join_expires_at', case when p_duel.status = 'open' then p_duel.join_expires_at end,
    'radius_m', p_duel.radius_m,
    'duration_minutes', p_duel.duration_minutes,
    'target', case when p_duel.target_fish_id is null then null else (
       select jsonb_build_object('id', f.id, 'name', coalesce(nullif(btrim(f.name_ko), ''), f.name))
         from public.fishes f where f.id = p_duel.target_fish_id) end,
    'starts_at', p_duel.starts_at,
    'ends_at', p_duel.ends_at,
    'settle_after', p_duel.settle_after,
    'my_score', v_my,
    'opponent_score', v_their,
    'my_confirmed', case when v_is_challenger then p_duel.challenger_confirmed_at else p_duel.opponent_confirmed_at end is not null,
    'opponent_confirmed', case when v_is_challenger then p_duel.opponent_confirmed_at else p_duel.challenger_confirmed_at end is not null,
    'outcome', case when p_duel.status <> 'settled' then null
                    when p_duel.winner_id is null then 'draw'
                    when p_duel.winner_id = p_me then 'win' else 'loss' end,
    'my_reward', case when v_is_challenger then p_duel.challenger_reward else p_duel.opponent_reward end,
    'my_reward_note', case when v_is_challenger then p_duel.challenger_reward_note else p_duel.opponent_reward_note end,
    'created_at', p_duel.created_at
  );
end;
$$;

-- ── 앱이 부르는 함수 ───────────────────────────────────────

-- 대결 열기. 내 위치가 시작 지점이 된다.
create or replace function public.open_duel(
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_mocked boolean,
  p_minutes integer,
  p_radius_m integer,
  p_target_fish_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_busy uuid;
  v_id uuid;
  v_code text;
  v_expires timestamptz := now() + interval '15 minutes';
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_minutes is null or p_minutes < 60 or p_minutes > 720 or p_radius_m is null or p_radius_m not in (3000, 10000) then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if p_target_fish_id is not null and not exists (select 1 from public.fishes where id = p_target_fish_id) then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if p_mocked is true then
    return jsonb_build_object('ok', false, 'reason', 'location_mocked');
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    return jsonb_build_object('ok', false, 'reason', 'location_unavailable');
  end if;
  if p_accuracy_m is null or p_accuracy_m > 100 then
    return jsonb_build_object('ok', false, 'reason', 'location_inaccurate');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('duel:' || v_user::text, 0));
  perform private.expire_open_duels();
  v_busy := private.duel_busy(v_user);
  if v_busy is not null then
    return jsonb_build_object('ok', false, 'reason', 'busy', 'id', v_busy);
  end if;

  v_code := private.new_duel_code();
  insert into public.duels (challenger_id, join_code, join_expires_at, start_lat, start_lng, start_accuracy_m,
                            radius_m, duration_minutes, target_fish_id)
  values (v_user, v_code, v_expires, p_lat, p_lng, p_accuracy_m, p_radius_m, p_minutes, p_target_fish_id)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'code', v_code, 'expires_at', v_expires);
end;
$$;

-- 코드로 참가. 친구이고, 500m 안이고, 가짜 위치가 아니면 바로 시작한다.
create or replace function public.join_duel(
  p_code text,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_mocked boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_duel public.duels%rowtype;
  v_today_start timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  v_busy uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('duel-join:' || v_user::text, 0));
  if (select count(*) from private.duel_join_attempts where user_id = v_user and created_at >= v_today_start) >= 20 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;
  insert into private.duel_join_attempts (user_id) values (v_user);

  perform private.expire_open_duels();
  if length(v_code) <> 6 then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  select * into v_duel from public.duels where status = 'open' and join_code = v_code;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_duel.challenger_id = v_user then
    return jsonb_build_object('ok', false, 'reason', 'self');
  end if;
  if not exists (
    select 1 from public.friendships
     where user_low = least(v_user, v_duel.challenger_id) and user_high = greatest(v_user, v_duel.challenger_id)
       and status = 'accepted'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'not_friend', 'name', private.friend_name(v_duel.challenger_id));
  end if;
  if p_mocked is true then
    return jsonb_build_object('ok', false, 'reason', 'location_mocked');
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    return jsonb_build_object('ok', false, 'reason', 'location_unavailable');
  end if;
  if p_accuracy_m is null or p_accuracy_m > 100 then
    return jsonb_build_object('ok', false, 'reason', 'location_inaccurate');
  end if;
  if private.distance_m(v_duel.start_lat, v_duel.start_lng, p_lat, p_lng) > 500 then
    return jsonb_build_object('ok', false, 'reason', 'too_far', 'name', private.friend_name(v_duel.challenger_id));
  end if;

  -- 두 사람을 정해진 순서로 잠그고 다시 확인한다(동시에 다른 대결에 들어가지 못하게).
  perform pg_advisory_xact_lock(hashtextextended('duel:' || least(v_user, v_duel.challenger_id)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('duel:' || greatest(v_user, v_duel.challenger_id)::text, 0));
  v_busy := private.duel_busy(v_user);
  if v_busy is not null then
    return jsonb_build_object('ok', false, 'reason', 'busy', 'id', v_busy);
  end if;

  update public.duels
     set opponent_id = v_user,
         opponent_lat = p_lat,
         opponent_lng = p_lng,
         status = 'active',
         join_code = null,
         starts_at = now(),
         ends_at = now() + make_interval(mins => duration_minutes),
         settle_after = now() + make_interval(mins => duration_minutes) + interval '24 hours'
   where id = v_duel.id and status = 'open'
  returning * into v_duel;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'id', v_duel.id, 'name', private.friend_name(v_duel.challenger_id));
end;
$$;

-- 참가 전 취소(연 사람만).
create or replace function public.cancel_duel(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  update public.duels set status = 'canceled', join_code = null
   where id = p_duel and challenger_id = v_user and status = 'open';
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- 상대 조과 인정·인정 안 함. 정산 전까지 바꿀 수 있다. 자동 인정 조과와 목표 외 조과는 대상이 아니다.
create or replace function public.review_duel_catch(p_duel uuid, p_catch uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_duel public.duels%rowtype;
  v_row record;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_accept is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  select * into v_duel from public.duels
   where id = p_duel and v_user in (challenger_id, opponent_id) for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_duel.status <> 'active' then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  select * into v_row from private.duel_catch_rows(p_duel) r where r.catch_id = p_catch;
  if not found or v_row.user_id = v_user then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_row.auto or not v_row.on_target then
    return jsonb_build_object('ok', false, 'reason', 'not_reviewable');
  end if;
  insert into public.duel_catch_reviews (duel_id, catch_id, reviewer_id, accepted)
  values (p_duel, p_catch, v_user, p_accept)
  on conflict (duel_id, catch_id) do update set accepted = excluded.accepted, reviewed_at = now(), reviewer_id = excluded.reviewer_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- 결과 확정. 대결이 끝난 뒤에만 누를 수 있고, 두 사람이 다 누르면 바로 정산한다.
create or replace function public.confirm_duel(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_duel public.duels%rowtype;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_duel from public.duels where id = p_duel and v_user in (challenger_id, opponent_id) for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_duel.status <> 'active' then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  if now() < v_duel.ends_at then
    return jsonb_build_object('ok', false, 'reason', 'not_ended');
  end if;
  update public.duels
     set challenger_confirmed_at = case when challenger_id = v_user then coalesce(challenger_confirmed_at, now()) else challenger_confirmed_at end,
         opponent_confirmed_at = case when opponent_id = v_user then coalesce(opponent_confirmed_at, now()) else opponent_confirmed_at end
   where id = p_duel;
  return jsonb_build_object('ok', true, 'settled', private.settle_duel(p_duel));
end;
$$;

-- 대결 하나: 요약과 두 사람의 대상 조과. 정산 시각이 지났으면 이때 정산한다.
create or replace function public.get_duel(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_duel public.duels%rowtype;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  perform private.expire_open_duels();
  select * into v_duel from public.duels where id = p_duel and v_user in (challenger_id, opponent_id);
  if not found then
    return null;
  end if;
  if private.settle_duel(p_duel) then
    select * into v_duel from public.duels where id = p_duel;
  end if;
  return private.duel_summary(v_duel, v_user) || jsonb_build_object(
    'catches', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.catch_id,
               'mine', r.user_id = v_user,
               'species', r.species_name,
               'size_cm', r.size_cm,
               'thumbnail_path', r.thumbnail_path,
               'captured_at', r.captured_at,
               'verification_status', r.verification_status,
               'state', case when not r.on_target then 'off_target'
                             when r.auto then 'auto'
                             when r.review is true then 'accepted'
                             when r.review is false then 'rejected'
                             else 'waiting' end,
               'evidence', r.evidence)
             order by r.captured_at desc)
        from private.duel_catch_rows(p_duel) r), '[]'::jsonb)
  );
end;
$$;

-- 내 대결 목록(최근 30개). 정산할 때가 된 대결은 이때 정산한다.
create or replace function public.list_my_duels()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  perform private.expire_open_duels();
  for v_id in
    select id from public.duels
     where v_user in (challenger_id, opponent_id) and status = 'active' and ends_at <= now()
  loop
    perform private.settle_duel(v_id);
  end loop;
  return coalesce((
    select jsonb_agg(private.duel_summary(d, v_user) order by d.created_at desc)
      from (select * from public.duels
             where v_user in (challenger_id, opponent_id) and status <> 'canceled'
             order by created_at desc
             limit 30) d
  ), '[]'::jsonb);
end;
$$;

-- ── 사진: 대결 상대의 대상 조과 사진만 서명 주소를 만들 수 있다 ─────────

create or replace function public.can_view_duel_photo(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.duels d
      cross join lateral private.duel_catch_rows(d.id) r
     where d.status in ('active', 'settled')
       and (
         (d.challenger_id = (select auth.uid()) and d.opponent_id::text = split_part(p_name, '/', 1))
         or (d.opponent_id = (select auth.uid()) and d.challenger_id::text = split_part(p_name, '/', 1))
       )
       and r.user_id::text = split_part(p_name, '/', 1)
       and (r.thumbnail_path = p_name or r.image_path = p_name)
  );
$$;

drop policy if exists "user_uploads_read_duel_opponent" on storage.objects;
create policy "user_uploads_read_duel_opponent" on storage.objects
  for select to authenticated
  using (bucket_id = 'user-uploads' and public.can_view_duel_photo(name));

-- ── 권한 ──────────────────────────────────────────────────

revoke all on function private.distance_m(double precision, double precision, double precision, double precision) from public;
revoke all on function private.new_duel_code() from public;
revoke all on function private.expire_open_duels() from public;
revoke all on function private.duel_catch_rows(uuid) from public;
revoke all on function private.duel_reward(public.duels, uuid, uuid, integer, integer, integer) from public;
revoke all on function private.settle_duel(uuid) from public;
revoke all on function private.settle_due_duels() from public;
revoke all on function private.duel_busy(uuid) from public;
revoke all on function private.duel_phase(public.duels) from public;
revoke all on function private.duel_summary(public.duels, uuid) from public;
revoke all on function public.open_duel(double precision, double precision, double precision, boolean, integer, integer, uuid) from public, anon;
revoke all on function public.join_duel(text, double precision, double precision, double precision, boolean) from public, anon;
revoke all on function public.cancel_duel(uuid) from public, anon;
revoke all on function public.review_duel_catch(uuid, uuid, boolean) from public, anon;
revoke all on function public.confirm_duel(uuid) from public, anon;
revoke all on function public.get_duel(uuid) from public, anon;
revoke all on function public.list_my_duels() from public, anon;
revoke all on function public.can_view_duel_photo(text) from public, anon;
grant execute on function public.open_duel(double precision, double precision, double precision, boolean, integer, integer, uuid) to authenticated;
grant execute on function public.join_duel(text, double precision, double precision, double precision, boolean) to authenticated;
grant execute on function public.cancel_duel(uuid) to authenticated;
grant execute on function public.review_duel_catch(uuid, uuid, boolean) to authenticated;
grant execute on function public.confirm_duel(uuid) to authenticated;
grant execute on function public.get_duel(uuid) to authenticated;
grant execute on function public.list_my_duels() to authenticated;
grant execute on function public.can_view_duel_photo(text) to authenticated;

-- ── 예약 작업 ─────────────────────────────────────────────

do $$
begin
  if exists (select 1 from cron.job where jobname = 'settle-friend-duels') then
    perform cron.unschedule('settle-friend-duels');
  end if;
end;
$$;
select cron.schedule('settle-friend-duels', '7 * * * *', $job$select private.settle_due_duels()$job$);
