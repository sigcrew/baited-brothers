-- 상점의 "미끼 모으는 법" 안내가 실제 지급 규칙과 어긋나지 않도록, 앱이 규칙 표를 읽을 수 있게 한다.
-- 규칙 숫자는 비밀이 아니다(상점 화면에 그대로 적혀 있다). 쓰기는 여전히 막혀 있다.
grant select on public.bait_rules to anon, authenticated;

drop policy if exists "bait_rules_select_all" on public.bait_rules;
create policy "bait_rules_select_all" on public.bait_rules
  for select to anon, authenticated using (true);
