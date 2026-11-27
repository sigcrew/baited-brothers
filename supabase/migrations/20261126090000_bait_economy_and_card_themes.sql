-- 미끼(앱 안 포인트)와 카드 테마.
--
-- 원칙
-- 1. 미끼는 앱이 요청해서 받는 게 아니라, 조과·출조가 저장될 때 DB가 장부에 적는다.
-- 2. 한 번만 주는 보상(새 어종, 배지, 첫 인증)은 (user, reason, ref_id) 유일 키로 두 번 지급을 막는다.
-- 3. 조과 보상은 출조당 5마리, 하루 8마리, 하루 50·주 200 미끼까지. 같은 사진을 다시 올리면 주지 않는다.
-- 4. 조과를 지우면 그 조과로 받은 미끼를 회수한다. 잔액이 음수면 이후 적립으로 먼저 메운다(구매 불가).
-- 5. 미끼 지급 중 오류가 나도 조과·출조 저장은 절대 막지 않는다(경고만 남김).
-- 6. 사용자끼리 주고받기는 없다. 나중에 낚시 대회 보상도 같은 장부에 reason 으로 붙인다.

create table if not exists public.bait_rules (
  key text primary key,
  value integer not null,
  note text not null default ''
);

insert into public.bait_rules (key, value, note) values
  ('catch_verified', 8, '인증된 조과 1건'),
  ('catch_unverified', 3, '미인증 조과 1건(나중에 인증되면 차액 지급)'),
  ('catch_per_trip_cap', 5, '출조 하나에서 보상받는 조과 수'),
  ('catch_per_day_cap', 8, '하루(한국 시간)에 보상받는 조과 수'),
  ('catch_daily_bait_cap', 50, '하루 조과 미끼 상한'),
  ('catch_weekly_bait_cap', 200, '한 주(월~일) 조과 미끼 상한'),
  ('trip_done', 10, '조과가 있는 출조 완료(하루 1회)'),
  ('species_new', 20, '도감에 처음 등록한 어종'),
  ('badge', 15, '서버에서 확인 가능한 마일스톤 배지'),
  ('share', 3, '카드 공유(하루 1회, 조과가 1건 이상 있을 때)'),
  ('welcome', 30, '첫 인증 조과 때 가입 보너스')
on conflict (key) do update set value = excluded.value, note = excluded.note;

create table if not exists public.bait_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null,
  reason text not null check (reason in (
    'catch', 'catch_adjust', 'catch_removed', 'trip', 'species', 'badge',
    'share', 'welcome', 'purchase', 'admin', 'tournament'
  )),
  ref_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, reason, ref_id)
);
create index if not exists bait_ledger_user_created_idx on public.bait_ledger (user_id, created_at);

create table if not exists public.card_themes (
  id text primary key,
  name text not null,
  description text not null default '',
  tier text not null check (tier in ('default', 'starter', 'standard', 'premium', 'seasonal', 'honor', 'legendary')),
  price integer not null check (price >= 0),
  sale_starts_at timestamptz,
  sale_ends_at timestamptz,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

insert into public.card_themes (id, name, description, tier, price, sale_starts_at, sale_ends_at, sort_order) values
  ('dawn', '새벽 바다', '기본 테마. 새벽 항구의 바다 사진', 'default', 0, null, null, 0),
  ('harbor', '대천항', '아침 항구 사진과 청록 잉크', 'starter', 120, null, null, 10),
  ('night', '밤낚시', '남색 밤바다와 야광찌 불빛', 'standard', 300, null, null, 20),
  ('rock', '갯바위', '바위와 포말, 거친 회색 종이', 'standard', 300, null, null, 30),
  ('gyotaku', '어탁 한지', '한지에 먹으로 찍은 어탁과 붉은 낙관', 'premium', 500, null, null, 40),
  ('winter', '겨울 방어', '계절 한정. 차가운 겨울 바다', 'seasonal', 400, '2026-11-30 15:00:00+00', '2027-02-28 15:00:00+00', 50),
  ('honor', '명예의 금장', '오래 낚시한 사람을 위한 금빛 테두리', 'honor', 1500, null, null, 60),
  ('pirate', '해적의 보물지도', '그을린 양피지와 붉은 밀랍 봉인. 가장 귀한 전설 테마', 'legendary', 2000, null, null, 70)
on conflict (id) do update set
  name = excluded.name, description = excluded.description, tier = excluded.tier, price = excluded.price,
  sale_starts_at = excluded.sale_starts_at, sale_ends_at = excluded.sale_ends_at, sort_order = excluded.sort_order;

create table if not exists public.user_card_themes (
  user_id uuid not null references auth.users (id) on delete cascade,
  theme_id text not null references public.card_themes (id),
  acquired_at timestamptz not null default now(),
  primary key (user_id, theme_id)
);

alter table public.bait_rules enable row level security;
alter table public.bait_ledger enable row level security;
alter table public.card_themes enable row level security;
alter table public.user_card_themes enable row level security;

drop policy if exists "bait_ledger_select_own" on public.bait_ledger;
create policy "bait_ledger_select_own" on public.bait_ledger
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "card_themes_select_all" on public.card_themes;
create policy "card_themes_select_all" on public.card_themes
  for select to anon, authenticated using (is_active);

drop policy if exists "user_card_themes_select_own" on public.user_card_themes;
create policy "user_card_themes_select_own" on public.user_card_themes
  for select to authenticated using (user_id = (select auth.uid()));

-- 규칙 표와 장부·보유 표는 서버 함수만 쓴다.
revoke all on public.bait_rules from anon, authenticated;
revoke insert, update, delete on public.bait_ledger from anon, authenticated;
revoke insert, update, delete on public.card_themes from anon, authenticated;
revoke insert, update, delete on public.user_card_themes from anon, authenticated;

-- ── 내부 함수 ──────────────────────────────────────────────

create or replace function private.bait_rule(p_key text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select value from public.bait_rules where key = p_key), 0);
$$;

create or replace function private.kst_day(p_at timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select (p_at at time zone 'Asia/Seoul')::date;
$$;

-- 한 번만 주는 보상. 이미 있으면 0을 돌려준다.
create or replace function private.grant_bait(p_user uuid, p_amount integer, p_reason text, p_ref text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer;
begin
  insert into public.bait_ledger (user_id, amount, reason, ref_id)
  values (p_user, p_amount, p_reason, p_ref)
  on conflict (user_id, reason, ref_id) do nothing;
  get diagnostics v_inserted = row_count;
  return case when v_inserted > 0 then p_amount else 0 end;
end;
$$;

create or replace function private.is_verified_status(p_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_status in ('verified', 'field_verified', 'metadata_verified');
$$;

-- 서버가 직접 셀 수 있는 마일스톤 배지만 미끼를 준다(앱 배지 id와 같다).
create or replace function private.grant_milestone_bait(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reward integer := private.bait_rule('badge');
  v_catches integer;
  v_species integer;
  v_trips integer;
  v_record boolean;
  v_target record;
begin
  select count(*), count(distinct fish_id), bool_or(coalesce(size_cm, 0) >= 50)
    into v_catches, v_species, v_record
    from public.user_catches
   where user_id = p_user and fish_id is not null;
  select count(*) into v_trips from public.fishing_trips where user_id = p_user and status = 'done';

  for v_target in
    select * from (values
      ('first_catch', v_catches >= 1), ('catches_5', v_catches >= 5), ('catches_10', v_catches >= 10),
      ('catches_20', v_catches >= 20), ('record_catch', coalesce(v_record, false)),
      ('species_3', v_species >= 3), ('species_10', v_species >= 10), ('species_20', v_species >= 20),
      ('species_30', v_species >= 30), ('species_60', v_species >= 60),
      ('trip_first', v_trips >= 1), ('trips_5', v_trips >= 5), ('trips_10', v_trips >= 10), ('trips_20', v_trips >= 20)
    ) as t(badge_id, reached)
  loop
    if v_target.reached then
      perform private.grant_bait(p_user, v_reward, 'badge', v_target.badge_id);
    end if;
  end loop;
end;
$$;

-- 조과가 있는 완료 출조에 하루 1회. 조과 없는 출조를 만들어 완료만 눌러서는 모이지 않는다.
create or replace function private.try_trip_bait(p_trip uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trip public.fishing_trips%rowtype;
  v_today_trips integer;
begin
  select * into v_trip from public.fishing_trips where id = p_trip;
  if not found or v_trip.status <> 'done' then return; end if;
  if not exists (select 1 from public.user_catches where trip_id = p_trip) then return; end if;
  if exists (select 1 from public.bait_ledger where user_id = v_trip.user_id and reason = 'trip' and ref_id = p_trip::text) then
    return;
  end if;
  select count(*) into v_today_trips
    from public.bait_ledger
   where user_id = v_trip.user_id and reason = 'trip' and amount > 0
     and private.kst_day(created_at) = private.kst_day(now());
  perform private.grant_bait(
    v_trip.user_id,
    case when v_today_trips = 0 then private.bait_rule('trip_done') else 0 end,
    'trip', p_trip::text);
end;
$$;

-- 이 조과로 지금까지 받은 미끼(처음 지급 + 인증 차액 - 회수).
create or replace function private.catch_bait_total(p_user uuid, p_catch uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(amount), 0)::integer
    from public.bait_ledger
   where user_id = p_user
     and reason in ('catch', 'catch_adjust', 'catch_removed')
     and (ref_id = p_catch::text or ref_id like p_catch::text || ':%');
$$;

-- 조과 미끼 상한 안에서 줄 수 있는 양.
create or replace function private.catch_bait_room(p_user uuid, p_wanted integer)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today integer;
  v_week integer;
  v_week_start date := date_trunc('week', now() at time zone 'Asia/Seoul')::date;
begin
  select coalesce(sum(amount) filter (where private.kst_day(created_at) = private.kst_day(now())), 0),
         coalesce(sum(amount) filter (where private.kst_day(created_at) >= v_week_start), 0)
    into v_today, v_week
    from public.bait_ledger
   where user_id = p_user and reason in ('catch', 'catch_adjust') and amount > 0
     and created_at >= now() - interval '8 days';
  return greatest(0, least(
    p_wanted,
    private.bait_rule('catch_daily_bait_cap') - v_today,
    private.bait_rule('catch_weekly_bait_cap') - v_week));
end;
$$;

create or replace function private.on_catch_inserted_bait()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_verified boolean := private.is_verified_status(new.verification_status::text);
  v_eligible boolean := true;
  v_count integer;
  v_amount integer := 0;
begin
  begin
    -- 같은 사람의 조과가 동시에 들어와도 상한을 넘지 않게 한 줄로 세운다.
    perform pg_advisory_xact_lock(hashtextextended('bait:' || new.user_id::text, 0));
    -- 같은 사진 재사용
    if new.image_hash is not null and exists (
      select 1 from public.user_catches c
        join public.bait_ledger l on l.user_id = c.user_id and l.reason = 'catch' and l.ref_id = c.id::text and l.amount > 0
       where c.user_id = new.user_id and c.image_hash = new.image_hash and c.id <> new.id
    ) then
      v_eligible := false;
    end if;

    -- 출조당 마릿수
    if v_eligible and new.trip_id is not null then
      select count(*) into v_count
        from public.bait_ledger l
        join public.user_catches c on c.id::text = l.ref_id
       where l.user_id = new.user_id and l.reason = 'catch' and l.amount > 0 and c.trip_id = new.trip_id;
      if v_count >= private.bait_rule('catch_per_trip_cap') then v_eligible := false; end if;
    end if;

    -- 하루 마릿수
    if v_eligible then
      select count(*) into v_count
        from public.bait_ledger
       where user_id = new.user_id and reason = 'catch' and amount > 0
         and private.kst_day(created_at) = private.kst_day(now());
      if v_count >= private.bait_rule('catch_per_day_cap') then v_eligible := false; end if;
    end if;

    if v_eligible then
      v_amount := private.catch_bait_room(
        new.user_id,
        private.bait_rule(case when v_verified then 'catch_verified' else 'catch_unverified' end));
    end if;
    perform private.grant_bait(new.user_id, v_amount, 'catch', new.id::text);

    if new.fish_id is not null then
      perform private.grant_bait(new.user_id, private.bait_rule('species_new'), 'species', new.fish_id::text);
    end if;
    if v_verified then
      perform private.grant_bait(new.user_id, private.bait_rule('welcome'), 'welcome', 'welcome');
    end if;
    perform private.grant_milestone_bait(new.user_id);
    if new.trip_id is not null then
      perform private.try_trip_bait(new.trip_id);
    end if;
  exception when others then
    raise warning 'bait grant failed for catch %: %', new.id, sqlerrm;
  end;
  return null;
end;
$$;

create or replace function private.on_catch_updated_bait()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_first public.bait_ledger%rowtype;
  v_target integer;
  v_delta integer;
begin
  begin
    -- 같은 사람의 조과가 동시에 들어와도 상한을 넘지 않게 한 줄로 세운다.
    perform pg_advisory_xact_lock(hashtextextended('bait:' || new.user_id::text, 0));
    -- 앱이 올린 조과는 pending·해시 없음으로 들어오고, 서버 판정(verify-catch)이 인증 상태와 사진 해시를 채운다.
    -- 그때 처음 보상받은 조과의 금액을 맞춘다: 인증 8, 미인증 3, 이미 보상받은 사진을 다시 쓴 경우 0.
    if new.verification_status is distinct from old.verification_status
       or new.image_hash is distinct from old.image_hash then
      select * into v_first from public.bait_ledger
       where user_id = new.user_id and reason = 'catch' and ref_id = new.id::text;
      if found and v_first.amount > 0 then
        if new.image_hash is not null and exists (
          select 1 from public.user_catches c
           where c.user_id = new.user_id and c.image_hash = new.image_hash and c.id <> new.id
             and private.catch_bait_total(c.user_id, c.id) > 0
        ) then
          v_target := 0;
        else
          v_target := private.bait_rule(case when private.is_verified_status(new.verification_status::text)
                                             then 'catch_verified' else 'catch_unverified' end);
        end if;
        v_delta := v_target - private.catch_bait_total(new.user_id, new.id);
        if v_delta > 0 then
          v_delta := private.catch_bait_room(new.user_id, v_delta);
        end if;
        if v_delta <> 0 then
          insert into public.bait_ledger (user_id, amount, reason, ref_id)
          values (new.user_id, v_delta, 'catch_adjust', new.id::text || ':' || extract(epoch from clock_timestamp())::text);
        end if;
      end if;
      if private.is_verified_status(new.verification_status::text) then
        perform private.grant_bait(new.user_id, private.bait_rule('welcome'), 'welcome', 'welcome');
      end if;
    end if;

    if new.fish_id is distinct from old.fish_id and new.fish_id is not null then
      perform private.grant_bait(new.user_id, private.bait_rule('species_new'), 'species', new.fish_id::text);
    end if;
    if new.fish_id is distinct from old.fish_id or new.size_cm is distinct from old.size_cm then
      perform private.grant_milestone_bait(new.user_id);
    end if;
    if new.trip_id is distinct from old.trip_id and new.trip_id is not null then
      perform private.try_trip_bait(new.trip_id);
    end if;
  exception when others then
    raise warning 'bait adjust failed for catch %: %', new.id, sqlerrm;
  end;
  return null;
end;
$$;

-- 지운 조과로 받은 미끼는 회수한다. 같은 조과를 다시 올려도 사진 해시·어종·배지 보상은 다시 나오지 않는다.
create or replace function private.on_catch_deleted_bait()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  begin
    v_total := private.catch_bait_total(old.user_id, old.id);
    if v_total > 0 then
      perform private.grant_bait(old.user_id, -v_total, 'catch_removed', old.id::text);
    end if;
  exception when others then
    raise warning 'bait clawback failed for catch %: %', old.id, sqlerrm;
  end;
  return null;
end;
$$;

create or replace function private.on_trip_done_bait()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    if new.status = 'done' and old.status is distinct from 'done' then
      perform private.try_trip_bait(new.id);
      perform private.grant_milestone_bait(new.user_id);
    end if;
  exception when others then
    raise warning 'bait grant failed for trip %: %', new.id, sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists bait_on_catch_inserted on public.user_catches;
create trigger bait_on_catch_inserted after insert on public.user_catches
  for each row execute function private.on_catch_inserted_bait();

drop trigger if exists bait_on_catch_updated on public.user_catches;
create trigger bait_on_catch_updated after update of verification_status, image_hash, fish_id, size_cm, trip_id on public.user_catches
  for each row execute function private.on_catch_updated_bait();

drop trigger if exists bait_on_catch_deleted on public.user_catches;
create trigger bait_on_catch_deleted after delete on public.user_catches
  for each row execute function private.on_catch_deleted_bait();

drop trigger if exists bait_on_trip_done on public.fishing_trips;
create trigger bait_on_trip_done after update of status on public.fishing_trips
  for each row execute function private.on_trip_done_bait();

-- ── 앱이 부르는 함수 ───────────────────────────────────────

-- 잔액·보유 테마. 음수 잔액은 그대로 돌려주고 화면에서 0으로 보여 준다.
create or replace function public.get_bait_wallet()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  return jsonb_build_object(
    'balance', (select coalesce(sum(amount), 0) from public.bait_ledger where user_id = v_user),
    'owned', coalesce((select jsonb_agg(theme_id order by acquired_at) from public.user_card_themes where user_id = v_user), '[]'::jsonb)
  );
end;
$$;

-- 카드 공유 보상. 하루 1회, 조과가 1건 이상 있는 사람만.
create or replace function public.claim_share_bait()
returns integer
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
  if not exists (select 1 from public.user_catches where user_id = v_user) then
    return 0;
  end if;
  return private.grant_bait(v_user, private.bait_rule('share'), 'share', private.kst_day(now())::text);
end;
$$;

-- 테마 구매. 잔액 확인·차감·보유 등록을 한 번에 한다.
create or replace function public.buy_card_theme(p_theme_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_theme public.card_themes%rowtype;
  v_balance integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  -- 같은 사람이 동시에 두 번 눌러도 한 번만 처리한다.
  perform pg_advisory_xact_lock(hashtextextended('bait:' || v_user::text, 0));

  select * into v_theme from public.card_themes where id = p_theme_id and is_active;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if exists (select 1 from public.user_card_themes where user_id = v_user and theme_id = p_theme_id) or v_theme.price = 0 then
    return jsonb_build_object('ok', false, 'reason', 'owned');
  end if;
  if (v_theme.sale_starts_at is not null and now() < v_theme.sale_starts_at)
     or (v_theme.sale_ends_at is not null and now() >= v_theme.sale_ends_at) then
    return jsonb_build_object('ok', false, 'reason', 'not_on_sale');
  end if;
  select coalesce(sum(amount), 0) into v_balance from public.bait_ledger where user_id = v_user;
  if v_balance < v_theme.price then
    return jsonb_build_object('ok', false, 'reason', 'insufficient', 'balance', v_balance);
  end if;

  insert into public.bait_ledger (user_id, amount, reason, ref_id) values (v_user, -v_theme.price, 'purchase', p_theme_id);
  insert into public.user_card_themes (user_id, theme_id) values (v_user, p_theme_id);
  return jsonb_build_object('ok', true, 'balance', v_balance - v_theme.price);
end;
$$;

revoke all on function private.bait_rule(text) from public;
revoke all on function private.grant_bait(uuid, integer, text, text) from public;
revoke all on function private.grant_milestone_bait(uuid) from public;
revoke all on function private.try_trip_bait(uuid) from public;
revoke all on function private.catch_bait_total(uuid, uuid) from public;
revoke all on function private.catch_bait_room(uuid, integer) from public;
revoke all on function public.get_bait_wallet() from public, anon;
revoke all on function public.claim_share_bait() from public, anon;
revoke all on function public.buy_card_theme(text) from public, anon;
grant execute on function public.get_bait_wallet() to authenticated;
grant execute on function public.claim_share_bait() to authenticated;
grant execute on function public.buy_card_theme(text) to authenticated;

-- ── 기존 사용자 소급 지급 ─────────────────────────────────
-- 한 번만 주는 보상(새 어종, 마일스톤 배지, 첫 인증 보너스)만 소급한다. 지난 조과 건당 미끼는 주지 않는다.
do $$
declare
  v_user uuid;
begin
  for v_user in select distinct user_id from public.user_catches union select distinct user_id from public.fishing_trips where status = 'done'
  loop
    insert into public.bait_ledger (user_id, amount, reason, ref_id)
    select v_user, private.bait_rule('species_new'), 'species', fish_id::text
      from (select distinct fish_id from public.user_catches where user_id = v_user and fish_id is not null) s
    on conflict do nothing;
    if exists (select 1 from public.user_catches where user_id = v_user
                and private.is_verified_status(verification_status::text)) then
      perform private.grant_bait(v_user, private.bait_rule('welcome'), 'welcome', 'welcome');
    end if;
    perform private.grant_milestone_bait(v_user);
  end loop;
end;
$$;
