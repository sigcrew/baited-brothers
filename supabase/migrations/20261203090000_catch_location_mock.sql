-- 가짜 위치(mock) 검사. 설계: docs/friend-duels.md 3장 "가짜 위치(mock) 검사"
--
-- Android 는 expo-location 의 LocationObject.mocked 로 가짜 GPS 앱을 알 수 있다.
-- 앱이 그 값을 조과와 함께 보내고, verify-catch 가 true 면 현장 인증을 주지 않는다(general_record, location_mocked).
-- iOS 는 감지 값을 받을 수 없어 null 이다. 예전 앱 버전은 두 컬럼 모두 null 로 온다(저장은 허용).
-- 대결 점수는 이 두 값으로 "자동 인정"과 "상대 인정 필요"를 가른다(20261203090100_friend_duels.sql).

alter table public.user_catches
  add column if not exists location_mocked boolean,
  add column if not exists capture_platform text;

alter table public.user_catches drop constraint if exists user_catches_capture_platform_check;
alter table public.user_catches
  add constraint user_catches_capture_platform_check
  check (capture_platform is null or capture_platform in ('ios', 'android'));

comment on column public.user_catches.location_mocked is
  'Android LocationObject.mocked at capture time. Null on iOS (not exposed) and on app versions before 2026-12.';
comment on column public.user_catches.capture_platform is
  'ios / android as reported by the app at capture time. Null on app versions before 2026-12.';

-- 저장한 뒤에는 앱이 바꾸지 못한다(위치·촬영 방법과 같은 취급). 기존 보호 트리거는 그대로 두고 따로 붙인다.
create or replace function public.protect_catch_location_source()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    new.location_mocked := old.location_mocked;
    new.capture_platform := old.capture_platform;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_catch_location_source() from public, anon, authenticated;

drop trigger if exists protect_catch_location_source on public.user_catches;
create trigger protect_catch_location_source
  before update on public.user_catches
  for each row execute function public.protect_catch_location_source();
