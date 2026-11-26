/**
 * "한 해 낚시" 통계. 조과·출조 목록에서 한 해(한국 시간 기준)의 숫자를 모은다.
 * 화면과 공유 카드가 같은 값을 쓰도록 순수 함수로 둔다.
 */

export type YearStatsCatch = {
  id: string;
  caught_at: string;
  fish_id: string | null;
  custom_species_name: string | null;
  size_cm: number | null;
  location_name: string | null;
  trip_id: string | null;
  fish?: { name_ko: string | null; name: string; catalog_sort_order: number | null } | null;
};

export type YearStatsTrip = {
  id: string;
  spot_name: string;
  status: string;
  scheduled_at: string;
  completed_at: string | null;
  reported_no_catch?: boolean | null;
};

export type SpeciesTally = {
  key: string;
  name: string;
  fishId: string | null;
  sortOrder: number | null;
  count: number;
};

export type YearStats = {
  year: number;
  tripCount: number;
  catchCount: number;
  speciesCount: number;
  /** 도감 60종 중 올해 처음 만난 어종 수. */
  newSpeciesCount: number;
  biggest: { name: string; sizeCm: number; caughtAt: string; fishId: string | null; sortOrder: number | null } | null;
  topSpecies: SpeciesTally[];
  /** 출조가 있으면 완료 출조 기준, 없으면 조과 기록 장소 기준. */
  topSpot: { name: string; count: number; basis: "trips" | "catches" } | null;
  /** 1~12월 조과 수. */
  monthlyCatches: number[];
  busiestMonth: number | null;
  /** 조과가 있는 출조 비율(0~1). 완료 출조가 없으면 null. */
  catchRate: number | null;
  firstCatchAt: string | null;
};

const KST_OFFSET_MS = 9 * 3_600_000;

/** 한국 시간 기준 연·월(1~12). */
export const kstYearMonth = (value: string | number) => {
  const ms = typeof value === "number" ? value : Date.parse(value);
  const shifted = new Date(ms + KST_OFFSET_MS);
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
};

const speciesKey = (item: YearStatsCatch) =>
  item.fish_id ?? (item.custom_species_name?.trim() ? `custom:${item.custom_species_name.trim()}` : null);

const speciesName = (item: YearStatsCatch) =>
  item.fish?.name_ko ?? item.fish?.name ?? item.custom_species_name?.trim() ?? "어종 미확인";

const normalizeSpot = (value: string) => value.trim().replace(/\s+/g, " ");

export const computeYearStats = (
  catches: readonly YearStatsCatch[],
  trips: readonly YearStatsTrip[],
  year: number,
): YearStats => {
  const inYear = (value: string | null) => Boolean(value) && kstYearMonth(value!).year === year;
  const yearCatches = catches
    .filter((item) => inYear(item.caught_at))
    .sort((a, b) => a.caught_at.localeCompare(b.caught_at));
  const doneTrips = trips.filter((trip) => trip.status === "done" && inYear(trip.completed_at ?? trip.scheduled_at));

  const monthlyCatches = Array.from({ length: 12 }, () => 0);
  const tally = new Map<string, SpeciesTally>();
  let biggest: YearStats["biggest"] = null;
  for (const item of yearCatches) {
    monthlyCatches[kstYearMonth(item.caught_at).month - 1] += 1;
    const key = speciesKey(item);
    if (key) {
      const current = tally.get(key) ?? {
        key,
        name: speciesName(item),
        fishId: item.fish_id,
        sortOrder: item.fish?.catalog_sort_order ?? null,
        count: 0,
      };
      current.count += 1;
      tally.set(key, current);
    }
    if (item.size_cm != null && Number.isFinite(item.size_cm) && (!biggest || item.size_cm > biggest.sizeCm)) {
      biggest = {
        name: speciesName(item),
        sizeCm: item.size_cm,
        caughtAt: item.caught_at,
        fishId: item.fish_id,
        sortOrder: item.fish?.catalog_sort_order ?? null,
      };
    }
  }

  // 같은 마릿수면 도감 순서, 그다음 이름 순으로 고정해 화면이 흔들리지 않게 한다.
  const topSpecies = [...tally.values()].sort(
    (a, b) => b.count - a.count || (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name, "ko"),
  );

  const spotTally = new Map<string, { name: string; trips: number }>();
  for (const trip of doneTrips) {
    const name = normalizeSpot(trip.spot_name);
    if (!name) continue;
    const key = name.toLocaleLowerCase();
    const current = spotTally.get(key) ?? { name, trips: 0 };
    current.trips += 1;
    spotTally.set(key, current);
  }
  const topTripSpot = [...spotTally.values()].sort((a, b) => b.trips - a.trips || a.name.localeCompare(b.name, "ko"))[0] ?? null;

  // 출조 없이 조과만 기록하는 사람이 많아서, 출조가 없으면 조과의 장소 이름으로 대신한다.
  const catchSpotTally = new Map<string, { name: string; count: number }>();
  for (const item of yearCatches) {
    const name = item.location_name ? normalizeSpot(item.location_name) : "";
    if (!name) continue;
    const key = name.toLocaleLowerCase();
    const current = catchSpotTally.get(key) ?? { name, count: 0 };
    current.count += 1;
    catchSpotTally.set(key, current);
  }
  const topCatchSpot = [...catchSpotTally.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko"))[0] ?? null;
  const topSpot: YearStats["topSpot"] = topTripSpot
    ? { name: topTripSpot.name, count: topTripSpot.trips, basis: "trips" }
    : topCatchSpot
      ? { name: topCatchSpot.name, count: topCatchSpot.count, basis: "catches" }
      : null;

  const earlierFishIds = new Set(
    catches
      .filter((item) => item.fish_id && kstYearMonth(item.caught_at).year < year)
      .map((item) => item.fish_id as string),
  );
  const yearFishIds = new Set(yearCatches.flatMap((item) => (item.fish_id ? [item.fish_id] : [])));
  const newSpeciesCount = [...yearFishIds].filter((id) => !earlierFishIds.has(id)).length;

  const tripsWithCatch = new Set(yearCatches.flatMap((item) => (item.trip_id ? [item.trip_id] : [])));
  const catchRate = doneTrips.length > 0 ? doneTrips.filter((trip) => tripsWithCatch.has(trip.id)).length / doneTrips.length : null;

  const maxMonthly = Math.max(...monthlyCatches);
  return {
    year,
    tripCount: doneTrips.length,
    catchCount: yearCatches.length,
    speciesCount: tally.size,
    newSpeciesCount,
    biggest,
    topSpecies,
    topSpot,
    monthlyCatches,
    busiestMonth: maxMonthly > 0 ? monthlyCatches.indexOf(maxMonthly) + 1 : null,
    catchRate,
    firstCatchAt: yearCatches[0]?.caught_at ?? null,
  };
};

/**
 * 홈에 "한 해 돌아보기" 카드를 띄울 기간과 그때 돌아볼 해. 12월 1일부터 다음 해 1월 15일까지.
 */
export const yearReviewWindow = (now: number = Date.now()): { year: number } | null => {
  const shifted = new Date(now + KST_OFFSET_MS);
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const year = shifted.getUTCFullYear();
  if (month === 12) return { year };
  if (month === 1 && day <= 15) return { year: year - 1 };
  return null;
};

/** 공유 문구·화면 한 줄 요약. 출조가 없으면 마릿수로 말한다. */
export const yearHeadline = (stats: YearStats) =>
  stats.tripCount > 0
    ? `${stats.tripCount}번 바다에 나갔어요`
    : stats.catchCount > 0
      ? `${stats.catchCount}마리를 기록했어요`
      : "아직 기록이 없어요";

export const yearShareMessage = (stats: YearStats) => {
  const parts = [
    stats.tripCount > 0 ? `${stats.tripCount}번 출조` : null,
    `${stats.catchCount}마리`,
    stats.speciesCount > 0 ? `${stats.speciesCount}종` : null,
  ].filter(Boolean);
  return `${stats.year}년 ${parts.join(", ")}. 낚시당한 녀석들로 기록했어요.`;
};

/**
 * 큰 숫자 세 칸. 출조가 없으면 "0 출조"가 맨 앞에 오지 않도록 마리·어종·새 어종을 보여 준다.
 */
export const yearHeroFigures = (stats: YearStats): Array<{ value: number; label: string; accent: boolean }> =>
  stats.tripCount > 0
    ? [
        { value: stats.tripCount, label: "출조", accent: false },
        { value: stats.catchCount, label: "마리", accent: true },
        { value: stats.speciesCount, label: "어종", accent: false },
      ]
    : [
        { value: stats.catchCount, label: "마리", accent: true },
        { value: stats.speciesCount, label: "어종", accent: false },
        { value: stats.newSpeciesCount, label: "새 어종", accent: false },
      ];

/** "자주 간 곳" 아래 한 줄. */
export const topSpotDetail = (spot: NonNullable<YearStats["topSpot"]>) =>
  spot.basis === "trips" ? `${spot.count}번 출조` : `조과 ${spot.count}마리`;

/** 월별 조과의 화면 낭독용 요약. */
export const monthlySummaryLabel = (monthly: readonly number[]) => {
  const months = monthly.flatMap((count, index) => (count > 0 ? [`${index + 1}월 ${count}마리`] : []));
  return months.length > 0 ? `달마다 잡은 수: ${months.join(", ")}` : "달마다 잡은 수: 기록 없음";
};

/** 통계를 낼 수 있는 해(조과나 완료 출조가 있는 해), 최신 순. 올해는 항상 포함한다. */
export const availableStatYears = (
  catches: readonly Pick<YearStatsCatch, "caught_at">[],
  trips: readonly YearStatsTrip[],
  now: number = Date.now(),
) => {
  const years = new Set<number>([kstYearMonth(now).year]);
  catches.forEach((item) => years.add(kstYearMonth(item.caught_at).year));
  trips
    .filter((trip) => trip.status === "done")
    .forEach((trip) => years.add(kstYearMonth(trip.completed_at ?? trip.scheduled_at).year));
  return [...years].sort((a, b) => b - a);
};
