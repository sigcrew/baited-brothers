import {
  BADGE_CATALOG,
  createBadgeUnlockContext,
  getBadgeProgress,
  isBadgeUnlocked,
} from "@/src/data/badges";

const catches = Array.from({ length: 60 }, (_, index) => ({
  caught_at: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
  fish_id: `fish-${index + 1}`,
  size_cm: index === 5 ? 52 : 30,
  trip_id: `trip-${Math.min(index + 1, 20)}`,
  verification_status: "verified",
}));

const seasonalDates = [
  "2026-01-01T20:00:00+09:00",
  "2026-04-01T05:00:00+09:00",
  "2026-07-01T09:00:00+09:00",
  "2026-10-01T09:00:00+09:00",
];
const daytimeSeasonalDates = [
  "2026-01-15T09:00:00+09:00",
  "2026-04-15T09:00:00+09:00",
  "2026-07-15T09:00:00+09:00",
  "2026-10-15T09:00:00+09:00",
];

const trips = Array.from({ length: 20 }, (_, index) => ({
  completed_at: `2026-06-${String(index + 1).padStart(2, "0")}T22:00:00+09:00`,
  cover_image_url: index < 5 ? "https://example.com/cover.jpg" : null,
  id: `trip-${index + 1}`,
  memo: index < 5 ? "현장 기록" : null,
  scheduled_at:
    index < seasonalDates.length
      ? seasonalDates[index]
      : daytimeSeasonalDates[index % daytimeSeasonalDates.length],
  spot_name: `낚시터 ${Math.min(index + 1, 5)}`,
  status: "done",
}));

describe("badge unlock context", () => {
  const context = createBadgeUnlockContext(catches, trips);

  it("calculates the new milestone values from catch and trip records", () => {
    expect(context.catchCount).toBe(60);
    expect(context.uniqueSpecies).toBe(60);
    expect(context.completedTrips).toBe(20);
    expect(context.completeFieldNotes).toBe(5);
    expect(context.completedSeasons).toBe(4);
    expect(context.uniqueSpots).toBe(5);
    expect(context.maxCatchSize).toBe(52);
    expect(context.nightTrips).toBe(1);
    expect(context.dawnTrips).toBe(1);
  });

  it.each([
    "trips_10",
    "trips_20",
    "spots_5",
    "night_trip",
    "field_notes_5",
    "seasons_4",
    "catches_10",
    "catches_20",
    "record_catch",
    "species_20",
    "species_30",
    "species_60",
  ])("unlocks %s when its requirement is met", (badgeId) => {
    expect(isBadgeUnlocked(badgeId, context)).toBe(true);
    expect(context.acquiredAt[badgeId]).toBeDefined();
  });

  it("keeps every catalog badge connected to progress logic", () => {
    for (const badge of BADGE_CATALOG) {
      const progress = getBadgeProgress(badge.id, context);
      expect(progress.target).toBeGreaterThan(0);
      expect(progress.label).not.toBe("진행도");
    }
  });
});

describe("badge expansion", () => {
  const trip = (id: string, date: string, spot: string, memo: string | null = null, status = "done") => ({
    id, scheduled_at: date, completed_at: status === "done" ? date : null,
    spot_name: spot, memo, status, cover_image_url: null,
  });
  const catchOf = (date: string, fish_id: string | null, trip_id: string | null = null, size_cm: number | null = null, verification_status = "general_record") => ({
    caught_at: date, fish_id, trip_id, size_cm, verification_status,
  });
  const flounder = "6328bd41-3642-4369-a953-99450e964f99";
  const sole = "04c8c1b2-18f3-4394-bdd6-4599b9cce6d4";
  const otherFlatfish = "4205e7b8-ffd6-4032-ace9-6b6f6ecf62ec";

  it("keeps the original 20 and exposes only achievable new badges in the regular catalog", () => {
    expect(BADGE_CATALOG).toHaveLength(40);
    expect(BADGE_CATALOG[19].id).toBe("species_60");
    expect(BADGE_CATALOG.some((badge) => badge.id === "empty_catch_note")).toBe(true);
  });

  it("uses completed trips, local calendar months, and distinct normalized places", () => {
    const a = trip("a", "2026-01-15T09:00:00+09:00", "대천항", " 첫 팁 ");
    const b = trip("b", "2026-01-31T16:00:00Z", " 대천항 ", "둘째 팁");
    const c = trip("c", "2026-03-02T09:00:00+09:00", "대천항");
    const d = trip("d", "2026-05-01T09:00:00+09:00", "방파제");
    const e = trip("e", "2026-05-03T09:00:00+09:00", "등대");
    const canceled = trip("x", "2026-01-18T09:00:00+09:00", "등대", "메모", "canceled");
    const context = createBadgeUnlockContext([], [e, d, b, canceled, a, c]);
    expect(context.acquiredAt.favorite_route).toBe(c.completed_at);
    expect(context.acquiredAt.spot_notes).toBe(b.completed_at);
    expect(context.acquiredAt.continuous_voyages).toBe(c.completed_at);
    expect(context.acquiredAt.new_waterway).toBe(d.completed_at);
    expect(context.acquiredAt.return_to_sea).toBe(d.completed_at);
    expect(context.acquiredAt.two_coasts).toBe(e.completed_at);
    expect(getBadgeProgress("favorite_route", context).current).toBe(3);
    expect(isBadgeUnlocked("favorite_route", createBadgeUnlockContext([], [a, b, canceled]))).toBe(false);
  });

  it("counts two linked catches but not unlinked records; excludes photo-only verification and length ties", () => {
    const a = catchOf("2026-01-01T09:00:00Z", flounder, "trip-a", 30, "metadata_verified");
    const tie = catchOf("2026-01-02T09:00:00Z", flounder, null, 30);
    const other = catchOf("2026-01-03T09:00:00Z", otherFlatfish, null, 40);
    const b = catchOf("2026-01-04T09:00:00Z", flounder, "trip-a", 31, "field_verified");
    const c = catchOf("2026-03-05T09:00:00Z", sole);
    const before = createBadgeUnlockContext([a, tie, other], []);
    expect(before.acquiredAt.new_personal_best).toBeUndefined();
    expect(before.acquiredAt.first_field_verified).toBeUndefined();
    expect(isBadgeUnlocked("two_catches_one_trip", before)).toBe(false);
    expect(getBadgeProgress("sand_flatfish_pair", before).current).toBe(1);
    const context = createBadgeUnlockContext([c, b, other, a, tie], []);
    expect(context.acquiredAt.first_measurement).toBe(a.caught_at);
    expect(context.acquiredAt.two_catches_one_trip).toBe(b.caught_at);
    expect(context.acquiredAt.new_personal_best).toBe(b.caught_at);
    expect(context.acquiredAt.first_field_verified).toBe(b.caught_at);
    expect(context.acquiredAt.returning_catch).toBe(c.caught_at);
    expect(context.acquiredAt.sand_flatfish_pair).toBe(c.caught_at);
    expect(isBadgeUnlocked("sand_flatfish_pair", context)).toBe(true);
  });

  it("does not substitute a nearby spot or a differently named trip for a known home route", () => {
    const dates = ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04", "2026-01-05"];
    const all = dates.map((v, i) => trip(String(i), v + "T09:00:00+09:00", i === 0 || i === 4 ? "다른 선착장" : "단골"));
    const context = createBadgeUnlockContext([], all);
    expect(isBadgeUnlocked("favorite_route", context)).toBe(true);
    expect(isBadgeUnlocked("new_waterway", context)).toBe(false);
  });

  it("counts a custom-species catch with a measured length without affecting species pairs", () => {
    const at = "2026-07-01T00:00:00Z";
    const context = createBadgeUnlockContext([{
      caught_at: at, fish_id: null, trip_id: null, size_cm: 18,
      verification_status: "general_record",
    }], []);
    expect(context.acquiredAt.first_measurement).toBe(at);
    expect(isBadgeUnlocked("sand_flatfish_pair", context)).toBe(false);
  });
});

describe("빈손의 기록", () => {
  const at = "2026-11-25T21:00:00+09:00";
  const trip = {
    id: "empty", spot_name: "대천항", status: "done", scheduled_at: at,
    completed_at: at, memo: "바람이 불었지만 기록을 남김", cover_image_url: null,
    reported_no_catch: true,
  };

  it("requires an explicit no-catch report, a real note, and a completed trip", () => {
    const eligible = createBadgeUnlockContext([], [trip]);
    expect(isBadgeUnlocked("empty_catch_note", eligible)).toBe(true);
    expect(eligible.acquiredAt.empty_catch_note).toBe(at);
    expect(getBadgeProgress("empty_catch_note", eligible)).toMatchObject({ current: 1, target: 1 });
    for (const invalid of [
      { ...trip, reported_no_catch: null },
      { ...trip, memo: "  " },
      { ...trip, status: "planned", completed_at: null },
    ]) expect(isBadgeUnlocked("empty_catch_note", createBadgeUnlockContext([], [invalid]))).toBe(false);
  });

  it("does not award a no-catch badge for a trip with a linked catch, even without a catalog match", () => {
    const context = createBadgeUnlockContext([{
      caught_at: at, fish_id: null, trip_id: trip.id, size_cm: null, verification_status: "general_record",
    }], [trip]);
    expect(isBadgeUnlocked("empty_catch_note", context)).toBe(false);
  });
});

describe("출조 일지 확장 배지", () => {
  const trip = {
    id: "trip", spot_name: "대천항", status: "done",
    scheduled_at: "2026-11-26T03:00:00Z", completed_at: "2026-11-26T06:00:00Z",
    cover_image_url: null, memo: "일반 메모",
  };

  it("uses the previous Korean calendar day for 출조 전야, and never counts a generic memo", () => {
    expect(isBadgeUnlocked("voyage_eve", createBadgeUnlockContext([], [trip]))).toBe(false);
    const note = { ...trip, preparation_note: "찌와 채비 준비", preparation_noted_at: "2026-11-25T14:59:59Z" };
    expect(createBadgeUnlockContext([], [note]).acquiredAt.voyage_eve).toBe(trip.completed_at);
    expect(isBadgeUnlocked("voyage_eve", createBadgeUnlockContext([], [
      { ...note, preparation_noted_at: "2026-11-25T15:00:00Z" },
    ]))).toBe(false);
    expect(isBadgeUnlocked("voyage_eve", createBadgeUnlockContext([], [{ ...note, status: "canceled" }]))).toBe(false);
  });

  it("requires a dedicated reflection recorded no earlier than completion", () => {
    const note = { ...trip, reflection_note: "다음엔 찌를 가볍게", reflection_noted_at: "2026-11-26T07:00:00Z" };
    expect(createBadgeUnlockContext([], [note]).acquiredAt.voyage_reflection).toBe(note.reflection_noted_at);
    for (const invalid of [
      { ...note, reflection_note: " " },
      { ...note, reflection_noted_at: "2026-11-26T05:00:00Z" },
      { ...note, status: "planned" },
    ]) expect(isBadgeUnlocked("voyage_reflection", createBadgeUnlockContext([], [invalid]))).toBe(false);
  });

  it("counts each distinct completed trip with both weather observations and uses the third save time", () => {
    const makeTrip = (id: string, hour: string, wave_note: string | null = "잔잔함") => ({
      ...trip, id, wind_note: "약한 바람", wave_note, sea_noted_at: `2026-11-26T${hour}:00:00Z`,
    });
    const a = makeTrip("a", "09"), b = makeTrip("b", "07"), c = makeTrip("c", "08");
    const incomplete = makeTrip("d", "07", null);
    const before = createBadgeUnlockContext([], [a, b, a, incomplete]);
    expect(getBadgeProgress("sea_conditions_note", before)).toMatchObject({ current: 2, target: 3 });
    expect(isBadgeUnlocked("sea_conditions_note", before)).toBe(false);
    const all = createBadgeUnlockContext([], [a, b, c, incomplete]);
    expect(all.acquiredAt.sea_conditions_note).toBe(a.sea_noted_at);
  });
});
