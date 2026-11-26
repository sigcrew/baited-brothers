import {
  availableStatYears,
  computeYearStats,
  kstYearMonth,
  monthlySummaryLabel,
  yearHeadline,
  yearHeroFigures,
  yearReviewWindow,
  yearShareMessage,
  type YearStatsCatch,
  type YearStatsTrip,
} from "@/src/lib/yearStats";

const fish = (name: string, sort: number) => ({ name_ko: name, name, catalog_sort_order: sort });

const catchOf = (overrides: Partial<YearStatsCatch>): YearStatsCatch => ({
  id: Math.random().toString(36),
  caught_at: "2026-05-10T03:00:00.000Z",
  fish_id: null,
  custom_species_name: null,
  size_cm: null,
  location_name: null,
  trip_id: null,
  fish: null,
  ...overrides,
});

const tripOf = (overrides: Partial<YearStatsTrip>): YearStatsTrip => ({
  id: Math.random().toString(36),
  spot_name: "대천항",
  status: "done",
  scheduled_at: "2026-05-10T00:00:00.000Z",
  completed_at: "2026-05-10T09:00:00.000Z",
  ...overrides,
});

describe("kstYearMonth", () => {
  it("rolls a UTC new-year's-eve evening into January in Korea", () => {
    expect(kstYearMonth("2025-12-31T16:30:00.000Z")).toEqual({ year: 2026, month: 1 });
  });
});

describe("computeYearStats", () => {
  const tripA = tripOf({ id: "a", spot_name: "대천항" });
  const tripB = tripOf({ id: "b", spot_name: " 대천항 " });
  const tripC = tripOf({ id: "c", spot_name: "오천항", completed_at: "2026-09-01T09:00:00.000Z" });
  const catches = [
    catchOf({ fish_id: "f1", fish: fish("넙치", 1), size_cm: 42, trip_id: "a", caught_at: "2026-05-10T03:00:00.000Z" }),
    catchOf({ fish_id: "f1", fish: fish("넙치", 1), size_cm: 38, trip_id: "a", caught_at: "2026-05-10T04:00:00.000Z" }),
    catchOf({ fish_id: "f2", fish: fish("우럭", 7), size_cm: 30, trip_id: "b", caught_at: "2026-10-02T03:00:00.000Z" }),
    catchOf({ custom_species_name: "황줄깜정이", caught_at: "2026-10-03T03:00:00.000Z" }),
    catchOf({ fish_id: "f2", fish: fish("우럭", 7), caught_at: "2025-06-01T03:00:00.000Z" }),
  ];

  const stats = computeYearStats(catches, [tripA, tripB, tripC, tripOf({ id: "planned", status: "planned" })], 2026);

  it("counts only this year's catches and completed trips", () => {
    expect(stats.catchCount).toBe(4);
    expect(stats.tripCount).toBe(3);
    expect(stats.speciesCount).toBe(3);
  });

  it("ranks species and picks the biggest catch", () => {
    expect(stats.topSpecies.map((item) => [item.name, item.count])).toEqual([
      ["넙치", 2],
      ["우럭", 1],
      ["황줄깜정이", 1],
    ]);
    expect(stats.biggest).toMatchObject({ name: "넙치", sizeCm: 42 });
  });

  it("merges spot names that differ only in spacing", () => {
    expect(stats.topSpot).toEqual({ name: "대천항", count: 2, basis: "trips" });
  });

  it("counts species first met this year and the catch rate", () => {
    expect(stats.newSpeciesCount).toBe(1);
    expect(stats.catchRate).toBeCloseTo(2 / 3);
  });

  it("buckets catches by month and finds the busiest one", () => {
    expect(stats.monthlyCatches[4]).toBe(2);
    expect(stats.monthlyCatches[9]).toBe(2);
    expect(stats.busiestMonth).toBe(5);
  });

  it("returns an empty year without crashing", () => {
    const empty = computeYearStats([], [], 2026);
    expect(empty).toMatchObject({ catchCount: 0, tripCount: 0, biggest: null, topSpot: null, busiestMonth: null, catchRate: null });
  });
});

describe("availableStatYears", () => {
  it("always includes this year and lists years with records, newest first", () => {
    const years = availableStatYears(
      [{ caught_at: "2025-06-01T03:00:00.000Z" }],
      [tripOf({ completed_at: "2024-07-01T03:00:00.000Z" })],
      Date.parse("2026-11-26T03:00:00.000Z"),
    );
    expect(years).toEqual([2026, 2025, 2024]);
  });
});

describe("without trips", () => {
  const catches = [
    catchOf({ fish_id: "f1", fish: fish("넙치", 1), location_name: "보령시 앞바다" }),
    catchOf({ fish_id: "f2", fish: fish("우럭", 7), location_name: "보령시  앞바다" }),
    catchOf({ fish_id: "f3", fish: fish("복섬", 45), location_name: "태안군" }),
  ];
  const stats = computeYearStats(catches, [], 2026);

  it("falls back to the most common catch location", () => {
    expect(stats.topSpot).toEqual({ name: "보령시 앞바다", count: 2, basis: "catches" });
  });

  it("talks about fish instead of zero trips", () => {
    expect(yearHeadline(stats)).toBe("3마리를 기록했어요");
    expect(yearShareMessage(stats)).toBe("2026년 3마리, 3종. 낚시당한 녀석들로 기록했어요.");
    expect(yearHeroFigures(stats).map((item) => item.label)).toEqual(["마리", "어종", "새 어종"]);
  });
});

describe("monthlySummaryLabel", () => {
  it("reads only the months with catches", () => {
    const monthly = Array.from({ length: 12 }, () => 0);
    monthly[6] = 1;
    monthly[9] = 2;
    expect(monthlySummaryLabel(monthly)).toBe("달마다 잡은 수: 7월 1마리, 10월 2마리");
  });
});

describe("yearReviewWindow", () => {
  it("shows the review from December 1 to January 15 (KST)", () => {
    expect(yearReviewWindow(Date.parse("2026-11-30T14:59:00.000Z"))).toBeNull();
    expect(yearReviewWindow(Date.parse("2026-11-30T15:00:00.000Z"))).toEqual({ year: 2026 });
    expect(yearReviewWindow(Date.parse("2027-01-15T03:00:00.000Z"))).toEqual({ year: 2026 });
    expect(yearReviewWindow(Date.parse("2027-01-16T03:00:00.000Z"))).toBeNull();
  });
});
