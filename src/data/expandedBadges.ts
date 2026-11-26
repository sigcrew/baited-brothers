import type { BadgeCatchInput, BadgeDefinition, BadgeTripInput } from "./badges";

type Progress = { current: number; target: number; label: string; acquiredAt?: string };
type Entry = readonly [id: string, title: string, requirement: string, target: number, label: string, description: string];

const voyage = [
  ["favorite_route", "단골 항로", "같은 낚시터에서 출조 3회 완료", 3, "같은 장소의 완료 출조", "익숙한 물길을 세 번 다녀왔어요."],
  ["new_waterway", "새로운 물길", "단골 항로를 달성한 뒤 처음 가는 낚시터에서 출조 완료", 1, "새 낚시터 출조", "새로운 낚시터를 내 항로에 더했어요."],
  ["two_coasts", "두 곳의 바다", "한 달에 서로 다른 낚시터 2곳에서 출조 완료", 2, "한 달의 완료 장소", "한 달에 두 곳의 바다를 만났어요."],
  ["return_to_sea", "바다로 돌아온 날", "완료한 출조일로부터 60일 이상 지난 뒤 다시 출조 완료", 60, "완료 출조 사이의 날짜 간격", "오랜만에 다시 바다를 찾았어요."],
  ["continuous_voyages", "이어지는 출조", "3개월 연속으로 달마다 출조 1회 이상 완료", 3, "연속 출조 개월", "석 달 동안 바다를 꾸준히 찾았어요."],
] as const satisfies readonly Entry[];

const field = [
  ["spot_notes", "포인트 노트", "같은 낚시터에서 메모를 남긴 출조 2회 완료", 2, "같은 장소의 출조 메모", "한 자리에서 얻은 두 번의 경험을 남겼어요."],
] as const satisfies readonly Entry[];

const catchEntries = [
  ["two_catches_one_trip", "두 번의 손맛", "같은 출조에 조과 2건 기록", 2, "한 출조의 조과", "한 번의 출조에 두 번의 손맛을 남겼어요."],
  ["first_measurement", "첫 길이 기록", "조과 길이 1회 기록", 1, "길이 기록", "첫 조과의 길이를 재어 남겼어요."],
  ["new_personal_best", "새로운 최고 기록", "같은 어종의 이전 최장 기록을 넘는 조과 기록", 1, "최고 기록 갱신", "내가 세운 기록을 넘어섰어요."],
  ["first_field_verified", "현장의 증표", "첫 현장 인증 조과 기록", 1, "현장 인증 조과", "잡은 자리의 기록을 인증했어요."],
  ["returning_catch", "다시 만난 손맛", "마지막 조과 기록일로부터 60일 이상 지난 뒤 조과 기록", 60, "조과 사이의 날짜 간격", "오랜만의 손맛을 기록했어요."],
] as const satisfies readonly Entry[];

// Match the FIELD 60 IDs, not aliases or loosely matching species names.
const specimens = [
  ["sand_flatfish_pair", "모래밭의 두 어종", "넙치와 도다리를 각각 직접 잡아 기록", 2, "수집 어종", "모래 바닥에서 만나는 두 어종을 모았어요."],
  ["silver_specimens", "은빛 표본", "고등어와 갈치를 각각 직접 잡아 기록", 2, "수집 어종", "은빛이 빛나는 두 어종을 모았어요."],
  ["two_seabreams", "두 빛깔의 돔", "감성돔과 참돔을 각각 직접 잡아 기록", 2, "수집 어종", "서로 다른 빛깔의 돔 두 종을 모았어요."],
  ["reef_rockfish_pair", "암초의 두 어종", "조피볼락과 볼락을 각각 직접 잡아 기록", 2, "수집 어종", "바위 주변에서 만나는 두 어종을 모았어요."],
  ["cephalopod_specimens", "두족류 표본", "주꾸미와 흰꼴뚜기(무늬오징어)를 각각 직접 잡아 기록", 2, "수집 어종", "모습이 다른 두 두족류를 모았어요."],
] as const satisfies readonly Entry[];

const speciesPairs = [
  ["6328bd41-3642-4369-a953-99450e964f99", "04c8c1b2-18f3-4394-bdd6-4599b9cce6d4"],
  ["64edfb87-0282-47e1-bb98-18b190e2c9c6", "dd62578e-885a-427e-accd-b1f77cd8e8aa"],
  ["9048a71c-574d-4329-82b5-28d4c64f6030", "0b8fc84c-74d9-4521-9c53-bcfd2e91f56d"],
  ["f63e7e9b-6494-42d5-a835-fb178ba5e475", "678ef32b-7c33-4e32-a3c8-ca8656f7b48b"],
  ["073d5cf4-b9d5-4898-a27d-98925b9b0baf", "876ea8d8-4b24-4608-9979-5cf25bd26da8"],
] as const;

const groups = [
  ["VOYAGE", "#0B2730", voyage],
  ["FIELD NOTE", "#E95A28", field],
  ["CATCH", "#17766D", catchEntries],
  ["SPECIMEN", "#17766D", specimens],
] as const;

// Appended after the first expansion to preserve existing mark numbers.
const journalBadges = [
  ["empty_catch_note", "빈손의 기록", "조과 없음으로 완료하고 출조 메모 남기기", 1, "조과 없이 완료한 일지", "잡지 못한 날의 바다도 기록으로 남겼어요."],
  ["voyage_eve", "출조 전야", "한국 시간 기준 출조 전날까지 준비 메모를 저장하고 출조 완료", 1, "준비 메모가 있는 완료 출조", "출조를 기다리는 시간도 기록으로 남겼어요."],
  ["voyage_reflection", "돌아본 출조", "출조를 완료한 뒤 돌아보기 메모 작성", 1, "돌아보기 메모", "다음 출조를 위해 오늘의 경험을 남겼어요."],
  ["sea_conditions_note", "바다의 표정", "서로 다른 완료 출조 3건에 바람과 물결 기록", 3, "바람과 물결을 남긴 출조", "서로 다른 날의 바다를 기록했어요."],
] as const satisfies readonly Entry[];

const definition = (category: BadgeDefinition["category"], accent: string, [id, title, requirement, , , description]: Entry): BadgeDefinition =>
  ({ id, title, requirement, description, category, accent });

export const EXPANDED_BADGES: BadgeDefinition[] = [
  ...groups.flatMap(([category, accent, entries]) =>
    (entries as readonly Entry[]).map((entry) => definition(category, accent, entry))),
  ...journalBadges.map((entry) => definition("FIELD NOTE", "#E95A28", entry)),
];

const dayMs = 86_400_000;
const seoulOffset = 9 * 3_600_000;
const seoulDay = (at: string) => Math.floor((Date.parse(at) + seoulOffset) / dayMs);
const seoulMonth = (at: string) => {
  const date = new Date(Date.parse(at) + seoulOffset);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};
const finishedAt = (trip: BadgeTripInput) => trip.completed_at ?? trip.scheduled_at;
const orderedBy = <T,>(items: T[], at: (item: T) => string) =>
  [...items].sort((a, b) => Date.parse(at(a)) - Date.parse(at(b)));
const increment = (counts: Map<string, number>, key: string) => {
  const value = (counts.get(key) ?? 0) + 1;
  counts.set(key, value);
  return value;
};

export const calculateExpansion = (catches: BadgeCatchInput[], completed: BadgeTripInput[]) => {
  const progress: Record<string, Progress> = Object.fromEntries(groups.flatMap(([, , entries]) =>
    (entries as readonly Entry[]).map(([id, , , target, label]) => [id, { current: 0, target, label }])));
  for (const [id, , , target, label] of journalBadges) progress[id] = { current: 0, target, label };
  const track = (id: string, current: number, at: string) => {
    const state = progress[id];
    state.current = Math.min(Math.max(state.current, current), state.target);
    if (state.current >= state.target) state.acquiredAt ??= at;
  };
  const recordGap = (id: string, dates: string[], acquired: string[]) => {
    for (let i = 1; i < dates.length; i++) {
      track(id, seoulDay(dates[i]) - seoulDay(dates[i - 1]), acquired[i]);
    }
  };

  const spots = new Map<string, number>();
  const spotNotes = new Map<string, number>();
  const monthlySpots = new Map<number, Set<string>>();
  const months = new Map<number, string>();
  const tripsWithCatches = new Set(catches.map((item) => item.trip_id));
  const byCompletion = orderedBy(completed, finishedAt);
  const weatherByTrip = new Map<string, string>();
  let firstReflection: string | undefined;
  for (const trip of byCompletion) {
    const at = finishedAt(trip);
    if (trip.reported_no_catch === true && trip.memo?.trim() && !tripsWithCatches.has(trip.id)) {
      track("empty_catch_note", 1, at);
    }
    if (trip.preparation_note?.trim() && trip.preparation_noted_at &&
        seoulDay(trip.preparation_noted_at) < seoulDay(trip.scheduled_at)) {
      track("voyage_eve", 1, at);
    }
    if (trip.completed_at) {
      const completedAt = Date.parse(trip.completed_at);
      const reflectionAt = trip.reflection_noted_at;
      if (trip.reflection_note?.trim() && reflectionAt && Date.parse(reflectionAt) >= completedAt &&
          (!firstReflection || Date.parse(reflectionAt) < Date.parse(firstReflection))) {
        firstReflection = reflectionAt;
      }
      const seaAt = trip.sea_noted_at;
      if (trip.wind_note?.trim() && trip.wave_note?.trim() && seaAt && Date.parse(seaAt) >= completedAt) {
        const previous = weatherByTrip.get(trip.id);
        if (!previous || Date.parse(seaAt) < Date.parse(previous)) weatherByTrip.set(trip.id, seaAt);
      }
    }
    const month = seoulMonth(trip.scheduled_at);
    months.set(month, months.get(month) ?? at);
    const spot = trip.spot_name.trim().toLocaleLowerCase();
    if (!spot) continue;
    const visits = increment(spots, spot);
    // Track this before favorite_route so its third visit is never a new route.
    if (visits === 1 && progress.favorite_route.acquiredAt) track("new_waterway", 1, at);
    track("favorite_route", visits, at);
    if (trip.memo?.trim()) track("spot_notes", increment(spotNotes, spot), at);
    const distinct = monthlySpots.get(month) ?? new Set<string>();
    distinct.add(spot);
    monthlySpots.set(month, distinct);
    track("two_coasts", distinct.size, at);
  }

  if (firstReflection) track("voyage_reflection", 1, firstReflection);
  orderedBy([...weatherByTrip.values()], (at) => at).forEach((at, index) => {
    track("sea_conditions_note", index + 1, at);
  });

  // Record the first completion time where a 3-month run is proven, even
  // when older trips are marked complete after newer ones.
  const seenMonths = new Set<number>();
  for (const [month, at] of months) {
    seenMonths.add(month);
    track("continuous_voyages", 1, at);
    for (const start of [month - 2, month - 1, month]) {
      if (seenMonths.has(start) && seenMonths.has(start + 1)) {
        track("continuous_voyages", seenMonths.has(start + 2) ? 3 : 2, at);
      }
    }
  }
  const byTripDay = orderedBy(completed, (t) => t.scheduled_at);
  recordGap("return_to_sea", byTripDay.map((t) => t.scheduled_at), byTripDay.map((t, i) => {
    const previous = byTripDay[i - 1];
    return previous && Date.parse(finishedAt(previous)) > Date.parse(finishedAt(t))
      ? finishedAt(previous) : finishedAt(t);
  }));

  const byCatchDate = orderedBy(catches, (c) => c.caught_at);
  const catchDates = byCatchDate.map((c) => c.caught_at);
  recordGap("returning_catch", catchDates, catchDates);
  const countByTrip = new Map<string, number>();
  const bestBySpecies = new Map<string, number>();
  const firstBySpecies = new Map<string, string>();
  for (const item of byCatchDate) {
    const at = item.caught_at;
    if (item.trip_id) track("two_catches_one_trip", increment(countByTrip, item.trip_id), at);
    if (item.verification_status === "verified" || item.verification_status === "field_verified") {
      track("first_field_verified", 1, at);
    }
    const measured = item.size_cm != null && item.size_cm > 0 ? item.size_cm : null;
    if (measured !== null) track("first_measurement", 1, at);
    if (!item.fish_id) continue;
    if (!firstBySpecies.has(item.fish_id)) firstBySpecies.set(item.fish_id, at);
    if (measured !== null) {
      const previous = bestBySpecies.get(item.fish_id);
      if (previous === undefined || measured > previous) {
        if (previous !== undefined) track("new_personal_best", 1, at);
        bestBySpecies.set(item.fish_id, measured);
      }
    }
  }
  for (const [i, [id]] of specimens.entries()) {
    const dates = speciesPairs[i].flatMap((fishId) => {
      const date = firstBySpecies.get(fishId);
      return date ? [date] : [];
    }).sort((a, b) => Date.parse(a) - Date.parse(b));
    if (dates.length) track(id, dates.length, dates[dates.length - 1]);
  }
  return progress;
};
