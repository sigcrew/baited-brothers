import {
  catchRegulationVerdict,
  closedSeasonSegments,
  closedSeasonState,
  dayOfYear,
  hasRegulationCaveat,
  isAnnouncedWindow,
  type FishRegulation,
} from "@/src/lib/fishRegulations";

const rule = (overrides: Partial<FishRegulation>): FishRegulation => ({
  id: "r",
  fish_id: "fish",
  regulation_type: "closed_season",
  prohibited_from: null,
  prohibited_to: null,
  min_size_cm: null,
  min_weight_g: null,
  measurement_method: null,
  rule_text: "포획·채취 금지",
  source_name: "해양수산부",
  source_url: "https://example.com",
  effective_from: "2026-01-01",
  effective_to: null,
  ...overrides,
});

// 2026-11-26 12:00 KST
const NOV_26 = Date.parse("2026-11-26T03:00:00.000Z");
// 2026-11-30 23:30 KST — UTC로는 아직 11월 30일 14:30
const NOV_30_LATE = Date.parse("2026-11-30T14:30:00.000Z");

const greenling = rule({ prohibited_from: "11-01", prohibited_to: "12-31" });
const flounder = rule({ prohibited_from: "12-01", prohibited_to: "01-31" });
const blackPorgy = rule({ prohibited_from: "05-01", prohibited_to: "05-31" });

describe("closedSeasonState", () => {
  it("counts the days left in a season that is closed today", () => {
    expect(closedSeasonState(greenling, NOV_26)).toEqual({
      kind: "closed",
      endsInDays: 35,
      until: { month: 12, day: 31 },
    });
  });

  it("counts down to the next start, using KST for the day boundary", () => {
    expect(closedSeasonState(flounder, NOV_26)).toMatchObject({ kind: "open", startsInDays: 5 });
    expect(closedSeasonState(flounder, NOV_30_LATE)).toMatchObject({ kind: "open", startsInDays: 1 });
  });

  it("treats a season that wraps the new year as closed in January", () => {
    expect(closedSeasonState(flounder, Date.parse("2027-01-15T03:00:00.000Z"))).toMatchObject({
      kind: "closed",
      endsInDays: 16,
    });
  });

  it("rolls the next start over to next year once this year's season has passed", () => {
    expect(closedSeasonState(blackPorgy, NOV_26)).toMatchObject({ kind: "open", startsInDays: 156 });
  });

  it("ignores rules that are not closed seasons", () => {
    expect(closedSeasonState(rule({ regulation_type: "minimum_size", min_size_cm: 35 }), NOV_26)).toBeNull();
  });
});

describe("closedSeasonSegments", () => {
  it("splits a season that crosses the new year into two pieces", () => {
    expect(closedSeasonSegments(flounder)).toEqual([
      [dayOfYear({ month: 12, day: 1 }), 365],
      [1, 31],
    ]);
    expect(closedSeasonSegments(blackPorgy)).toEqual([[121, 151]]);
  });
});

describe("catchRegulationVerdict", () => {
  const flatfishSize = rule({ regulation_type: "minimum_size", min_size_cm: "35.0", measurement_method: "전장" });

  it("marks a fish at or below the minimum size for release", () => {
    expect(catchRegulationVerdict([flatfishSize], 35, NOV_26)).toMatchObject({ minSizeCm: 35, isUnderSize: true });
    expect(catchRegulationVerdict([flatfishSize], 35.5, NOV_26)).toMatchObject({ isUnderSize: false });
    expect(catchRegulationVerdict([flatfishSize], null, NOV_26)).toMatchObject({ isUnderSize: null, measurementMethod: "전장" });
  });

  it("reports the closed season on the catch date", () => {
    expect(catchRegulationVerdict([greenling], null, NOV_26).closedUntil).toEqual({ month: 12, day: 31 });
    expect(catchRegulationVerdict([blackPorgy], null, NOV_26).closedUntil).toBeNull();
  });

  it("skips rules that are not in force yet or have expired", () => {
    const expired = rule({ regulation_type: "minimum_size", min_size_cm: 40, effective_to: "2025-12-31" });
    expect(catchRegulationVerdict([expired], 30, NOV_26).minSizeCm).toBeNull();
  });
});

describe("hasRegulationCaveat", () => {
  it("flags rules that depend on a notice or exceptions", () => {
    expect(hasRegulationCaveat(rule({ rule_text: "4월 1일부터 6월 30일 사이 고시하는 1개월. 최신 고시 확인 필요" }))).toBe(true);
    expect(hasRegulationCaveat(rule({ rule_text: "5월 1일부터 5월 31일까지 포획·채취 금지" }))).toBe(false);
  });
});

describe("isAnnouncedWindow", () => {
  it("recognises a season announced within a wider range", () => {
    expect(
      isAnnouncedWindow(rule({ rule_text: "4월 1일부터 6월 30일 사이 해양수산부장관이 고시하는 1개월. 최신 고시 확인 필요" })),
    ).toBe(true);
    expect(isAnnouncedWindow(rule({ rule_text: "5월 1일부터 5월 31일까지 포획·채취 금지" }))).toBe(false);
  });
});
