-- 친구 맺기(1:1 낚시 대결의 1단계). 설계: docs/friend-duels.md
--
-- 원칙
-- 1. 친구는 6자리 코드로만 맺는다. 이름 검색은 없다(모르는 사람의 요청을 막는다).
-- 2. 표는 앱에서 직접 읽지도 쓰지도 못한다. 전부 아래 함수로만 다룬다.
-- 3. 친구에게 보이는 것은 이름뿐이다. 조과·출조·위치는 보이지 않는다.
-- 4. 차단하면 상대에게는 "코드를 찾을 수 없음"으로 보인다(차단 사실을 알리지 않는다).

-- ── 친구 코드 ──────────────────────────────────────────────

alter table public.user_profiles add column if not exists friend_code text;

-- 헷갈리는 글자(0/O, 1/I/L)를 뺀 31자, 6자리.
create or replace function private.new_friend_code()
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
    exit when not exists (select 1 from public.user_profiles where friend_code = v_code);
  end loop;
  return v_code;
end;
$$;

update public.user_profiles set friend_code = private.new_friend_code() where friend_code is null;

create unique index if not exists user_profiles_friend_code_key on public.user_profiles (friend_code);

-- 새 프로필에는 서버가 코드를 붙인다. 고치는 권한은 앱에 없다(컬럼 단위 UPDATE 권한).
create or replace function private.set_friend_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 앱이 코드를 골라 넣지 못하게 항상 서버가 만든 값으로 덮어쓴다.
  new.friend_code := private.new_friend_code();
  return new;
end;
$$;

drop trigger if exists user_profiles_set_friend_code on public.user_profiles;
create trigger user_profiles_set_friend_code before insert on public.user_profiles
  for each row execute function private.set_friend_code();

-- ── 표 ────────────────────────────────────────────────────

-- 한 쌍에 한 줄. 두 사람 id를 정렬해 넣는다.
create table if not exists public.friendships (
  user_low uuid not null references auth.users (id) on delete cascade,
  user_high uuid not null references auth.users (id) on delete cascade,
  requested_by uuid not null references auth.users (id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'blocked')),
  blocked_by uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_low, user_high),
  check (user_low < user_high),
  check (requested_by in (user_low, user_high)),
  check ((status = 'blocked') = (blocked_by is not null))
);
create index if not exists friendships_user_high_idx on public.friendships (user_high);

-- 코드 입력 횟수(하루 제한용). 틀린 코드도 센다.
create table if not exists private.friend_code_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists friend_code_attempts_user_idx on private.friend_code_attempts (user_id, created_at);

alter table public.friendships enable row level security;
alter table private.friend_code_attempts enable row level security;
revoke all on public.friendships from anon, authenticated;
revoke all on private.friend_code_attempts from anon, authenticated;

-- ── 내부 함수 ──────────────────────────────────────────────

create or replace function private.friend_count(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.friendships
   where status = 'accepted' and p_user in (user_low, user_high);
$$;

create or replace function private.friend_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  -- 앱 프로필에 보이는 이름과 같은 순서로 고른다. user_profiles.display_name 은 가입 때 이메일로
  -- 채워진 경우가 많아서, '@'가 든 값은 절대 내보내지 않는다(친구에게 이메일이 보이면 안 된다).
  select coalesce(
    (select n from (
       select nullif(btrim(u.raw_user_meta_data->>'display_name'), '') as n, 1 as ord from auth.users u where u.id = p_user
       union all
       select nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), 2 from auth.users u where u.id = p_user
       union all
       select nullif(btrim(p.display_name), ''), 3 from public.user_profiles p where p.id = p_user
     ) names
     where n is not null and position('@' in n) = 0
     order by ord
     limit 1),
    '낚시꾼');
$$;

-- ── 앱이 부르는 함수 ───────────────────────────────────────

-- 친구 화면 한 번에: 내 코드, 친구, 받은 요청, 보낸 요청, 차단한 사람.
create or replace function public.get_friend_overview()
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
  return (
    with mine as (
      select case when user_low = v_user then user_high else user_low end as other,
             status, requested_by, blocked_by, created_at, accepted_at
        from public.friendships
       where v_user in (user_low, user_high)
    )
    select jsonb_build_object(
      'code', (select friend_code from public.user_profiles where id = v_user),
      'limit', 50,
      'friends', coalesce((select jsonb_agg(jsonb_build_object('id', other, 'name', private.friend_name(other), 'since', accepted_at)
                                            order by accepted_at desc)
                             from mine where status = 'accepted'), '[]'::jsonb),
      'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', other, 'name', private.friend_name(other), 'requested_at', created_at)
                                             order by created_at desc)
                              from mine where status = 'pending' and requested_by <> v_user), '[]'::jsonb),
      'outgoing', coalesce((select jsonb_agg(jsonb_build_object('id', other, 'name', private.friend_name(other), 'requested_at', created_at)
                                             order by created_at desc)
                              from mine where status = 'pending' and requested_by = v_user), '[]'::jsonb),
      'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', other, 'name', private.friend_name(other)) order by created_at desc)
                             from mine where status = 'blocked' and blocked_by = v_user), '[]'::jsonb)
    )
  );
end;
$$;

-- 코드로 친구 요청. 상대가 먼저 나에게 요청해 둔 상태면 바로 친구가 된다.
create or replace function public.request_friend(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_other uuid;
  v_low uuid;
  v_high uuid;
  v_row public.friendships%rowtype;
  v_today_start timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  -- 같은 사람의 요청을 한 줄로 세운다(하루 제한·친구 수 상한을 동시에 넘지 않게).
  perform pg_advisory_xact_lock(hashtextextended('friend:' || v_user::text, 0));

  if (select count(*) from private.friend_code_attempts where user_id = v_user and created_at >= v_today_start) >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;
  insert into private.friend_code_attempts (user_id) values (v_user);

  if length(v_code) <> 6 then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  select id into v_other from public.user_profiles where friend_code = v_code;
  if v_other is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_other = v_user then
    return jsonb_build_object('ok', false, 'reason', 'self');
  end if;

  v_low := least(v_user, v_other);
  v_high := greatest(v_user, v_other);
  select * into v_row from public.friendships where user_low = v_low and user_high = v_high;

  if found then
    if v_row.status = 'accepted' then
      return jsonb_build_object('ok', false, 'reason', 'already', 'name', private.friend_name(v_other));
    end if;
    if v_row.status = 'blocked' then
      -- 내가 차단한 사람이면 그렇게 알려 주고, 차단당한 쪽에는 없는 코드처럼 보인다.
      return jsonb_build_object('ok', false, 'reason', case when v_row.blocked_by = v_user then 'blocked_by_me' else 'not_found' end);
    end if;
    if v_row.requested_by = v_user then
      return jsonb_build_object('ok', false, 'reason', 'pending', 'name', private.friend_name(v_other));
    end if;
    -- 상대가 먼저 요청해 둔 상태: 수락으로 처리한다.
    if private.friend_count(v_user) >= 50 then
      return jsonb_build_object('ok', false, 'reason', 'full');
    end if;
    if private.friend_count(v_other) >= 50 then
      return jsonb_build_object('ok', false, 'reason', 'other_full');
    end if;
    update public.friendships set status = 'accepted', accepted_at = now()
     where user_low = v_low and user_high = v_high;
    return jsonb_build_object('ok', true, 'accepted', true, 'name', private.friend_name(v_other));
  end if;

  if private.friend_count(v_user) >= 50 then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;
  insert into public.friendships (user_low, user_high, requested_by, status)
  values (v_low, v_high, v_user, 'pending');
  return jsonb_build_object('ok', true, 'accepted', false, 'name', private.friend_name(v_other));
end;
$$;

-- 받은 요청에 답한다. 거절하면 줄을 지운다(상대는 다시 요청할 수 있다).
create or replace function public.respond_friend_request(p_user uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_low uuid := least(v_user, p_user);
  v_high uuid := greatest(v_user, p_user);
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('friend:' || v_user::text, 0));
  if not exists (select 1 from public.friendships
                  where user_low = v_low and user_high = v_high and status = 'pending' and requested_by = p_user) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if not p_accept then
    delete from public.friendships where user_low = v_low and user_high = v_high;
    return jsonb_build_object('ok', true, 'accepted', false);
  end if;
  if private.friend_count(v_user) >= 50 then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;
  if private.friend_count(p_user) >= 50 then
    return jsonb_build_object('ok', false, 'reason', 'other_full');
  end if;
  update public.friendships set status = 'accepted', accepted_at = now()
   where user_low = v_low and user_high = v_high;
  return jsonb_build_object('ok', true, 'accepted', true, 'name', private.friend_name(p_user));
end;
$$;

-- 친구 끊기 · 보낸 요청 취소 · 차단 · 차단 풀기.
-- p_block 이 true면 관계를 차단으로 바꾸고(없으면 만든다), false면 줄을 지운다.
-- 상대가 나를 차단한 줄은 건드리지 못한다.
create or replace function public.remove_friend(p_user uuid, p_block boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_low uuid := least(v_user, p_user);
  v_high uuid := greatest(v_user, p_user);
  v_row public.friendships%rowtype;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_user is null or p_user = v_user then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  select * into v_row from public.friendships where user_low = v_low and user_high = v_high;
  if found and v_row.status = 'blocked' and v_row.blocked_by <> v_user then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if p_block then
    if not found then
      return jsonb_build_object('ok', false, 'reason', 'not_found');
    end if;
    update public.friendships
       set status = 'blocked', blocked_by = v_user, accepted_at = null
     where user_low = v_low and user_high = v_high;
    return jsonb_build_object('ok', true);
  end if;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  delete from public.friendships where user_low = v_low and user_high = v_high;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function private.new_friend_code() from public;
revoke all on function private.set_friend_code() from public;
revoke all on function private.friend_count(uuid) from public;
revoke all on function private.friend_name(uuid) from public;
revoke all on function public.get_friend_overview() from public, anon;
revoke all on function public.request_friend(text) from public, anon;
revoke all on function public.respond_friend_request(uuid, boolean) from public, anon;
revoke all on function public.remove_friend(uuid, boolean) from public, anon;
grant execute on function public.get_friend_overview() to authenticated;
grant execute on function public.request_friend(text) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friend(uuid, boolean) to authenticated;
