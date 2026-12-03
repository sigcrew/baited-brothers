import {
  duelBannerLine,
  duelCatchStateLabel,
  duelConfirmLine,
  duelFailureMessage,
  duelJoinUrl,
  duelRewardNoteMessage,
  formatDuelDuration,
  formatDuelRemaining,
  formatSettleTime,
  parseDuelCodeFromScan,
  parseDuelDetail,
  parseDuelList,
  parseDuelResult,
  parseDuelSummary,
  pickBannerDuel,
  type DuelSummary,
} from "@/src/lib/duels";

const rawSummary = {
  id: "d1",
  phase: "live",
  role: "challenger",
  opponent: { id: "u2", name: " 철수 " },
  code: null,
  join_expires_at: null,
  radius_m: 10000,
  duration_minutes: 180,
  target: { id: "f1", name: "감성돔" },
  starts_at: "2026-12-03T00:00:00Z",
  ends_at: "2026-12-03T03:00:00Z",
  settle_after: "2026-12-04T03:00:00Z",
  my_score: 3,
  opponent_score: 2,
  my_confirmed: false,
  opponent_confirmed: true,
  outcome: null,
  my_reward: null,
  my_reward_note: null,
};

describe("parseDuelSummary", () => {
  it("reads the RPC payload", () => {
    const duel = parseDuelSummary(rawSummary)!;
    expect(duel).toMatchObject({
      id: "d1",
      phase: "live",
      opponent: { id: "u2", name: "철수" },
      radiusM: 10000,
      durationMinutes: 180,
      target: { id: "f1", name: "감성돔" },
      myScore: 3,
      opponentScore: 2,
      opponentConfirmed: true,
      outcome: null,
    });
  });

  it("rejects junk and unknown phases", () => {
    expect(parseDuelSummary(null)).toBeNull();
    expect(parseDuelSummary({ id: "x", phase: "betting" })).toBeNull();
    expect(parseDuelList([rawSummary, { nope: true }, null])).toHaveLength(1);
    expect(parseDuelList("nope")).toEqual([]);
  });

  it("reads a settled result", () => {
    const duel = parseDuelSummary({ ...rawSummary, phase: "settled", outcome: "win", my_reward: 25 })!;
    expect(duel.outcome).toBe("win");
    expect(duel.myReward).toBe(25);
  });
});

describe("parseDuelDetail", () => {
  it("keeps valid catches and drops the rest", () => {
    const detail = parseDuelDetail({
      ...rawSummary,
      catches: [
        { id: "c1", mine: true, species: "감성돔", size_cm: "32.50", thumbnail_path: "u1/c1.jpg", state: "auto", evidence: true },
        { id: "c2", mine: false, species: "", state: "waiting" },
        { id: "c3", state: "cheating" },
        null,
      ],
    })!;
    expect(detail.catches).toEqual([
      { id: "c1", mine: true, species: "감성돔", sizeCm: 32.5, thumbnailPath: "u1/c1.jpg", capturedAt: null, state: "auto", evidence: true },
      { id: "c2", mine: false, species: "이름 없는 어종", sizeCm: null, thumbnailPath: null, capturedAt: null, state: "waiting", evidence: false },
    ]);
    expect(parseDuelDetail(null)).toBeNull();
  });
});

describe("parseDuelResult", () => {
  it("returns the code after opening and the reason on failure", () => {
    expect(parseDuelResult({ ok: true, id: "d1", code: "K7M2QX" })).toEqual({ ok: true, id: "d1", code: "K7M2QX", name: null, settled: false });
    expect(parseDuelResult({ ok: false, reason: "too_far", name: "철수" })).toEqual({ ok: false, reason: "too_far", id: null, name: "철수" });
    expect(parseDuelResult(undefined)).toEqual({ ok: false, reason: "unknown", id: null, name: null });
  });

  it("explains failures without gambling words", () => {
    const reasons = ["not_found", "self", "not_friend", "too_far", "location_mocked", "location_inaccurate", "busy", "rate_limited", "x"];
    for (const reason of reasons) {
      expect(duelFailureMessage(reason, "철수")).not.toMatch(/내기|걸기|베팅/);
    }
    expect(duelFailureMessage("too_far", "철수")).toContain("500m");
    expect(duelFailureMessage("location_mocked")).toContain("가짜 위치");
  });
});

describe("labels", () => {
  it("explains why no bait was given", () => {
    expect(duelRewardNoteMessage(null)).toBeNull();
    expect(duelRewardNoteMessage("no_evidence")).toContain("현장 인증");
    expect(duelRewardNoteMessage("weekly_cap")).toContain("주 3회");
    expect(duelCatchStateLabel("waiting")).toBe("인정 대기");
  });

  it("formats durations and remaining time", () => {
    expect(formatDuelDuration(60)).toBe("1시간");
    expect(formatDuelDuration(90)).toBe("1시간 30분");
    expect(formatDuelRemaining(2 * 3_600_000 + 13 * 60_000 + 5_000)).toBe("2시간 13분");
    expect(formatDuelRemaining(30_000)).toBe("1분 미만");
    expect(formatDuelRemaining(-1)).toBe("0분");
  });

  it("formats the automatic settle time in Korea time", () => {
    const now = new Date("2026-12-03T03:00:00Z"); // 12:00 KST
    expect(formatSettleTime("2026-12-04T05:00:00Z", now)).toBe("내일 14:00");
    expect(formatSettleTime("2026-12-03T05:30:00Z", now)).toBe("오늘 14:30");
    expect(formatSettleTime("2026-12-05T05:00:00Z", now)).toBe("12월 5일 14:00");
    // 자정 근처: UTC 15:30 은 한국 다음 날 00:30
    expect(formatSettleTime("2026-12-03T15:30:00Z", now)).toBe("내일 00:30");
  });

  it("builds the home banner line", () => {
    const duel = parseDuelSummary(rawSummary)!;
    expect(duelBannerLine(duel, Date.parse("2026-12-03T00:46:30Z"))).toBe("대결 중 · 2시간 13분 남음 · 3 : 2");
    expect(duelBannerLine({ ...duel, phase: "tallying" })).toBe("대결 집계 중 · 3 : 2");
  });

  it("picks the duel that matters for the home banner", () => {
    const base = parseDuelSummary(rawSummary)!;
    const tallying: DuelSummary = { ...base, id: "t", phase: "tallying" };
    const live: DuelSummary = { ...base, id: "l", phase: "live" };
    const settled: DuelSummary = { ...base, id: "s", phase: "settled" };
    expect(pickBannerDuel([settled, tallying, live])?.id).toBe("l");
    expect(pickBannerDuel([settled, tallying])?.id).toBe("t");
    expect(pickBannerDuel([settled, { ...tallying, myConfirmed: true }])).toBeNull();
  });
});

describe("join codes", () => {
  it("puts the code in a link and reads it back from a QR scan", () => {
    const url = duelJoinUrl("k7m-2qx");
    expect(url).toMatch(/[?&]duel=K7M2QX$/);
    expect(parseDuelCodeFromScan(url)).toBe("K7M2QX");
    expect(parseDuelCodeFromScan(" k7m2qx ")).toBe("K7M2QX");
    expect(parseDuelCodeFromScan("K7M-2QX")).toBe("K7M2QX");
  });

  it("ignores QR codes that are not duel codes", () => {
    expect(parseDuelCodeFromScan("https://example.com/?friend=K7M2QX")).toBeNull();
    expect(parseDuelCodeFromScan("hello world this is long")).toBeNull();
    expect(parseDuelCodeFromScan("AB0")).toBeNull();
  });
});

describe("tallying and settled wording", () => {
  const base = { opponent: { id: "u2", name: "철수" }, myConfirmed: false, opponentConfirmed: false };

  it("tells whether the opponent has confirmed", () => {
    expect(duelConfirmLine({ ...base, opponentConfirmed: true })).toBe("철수님은 확정했어요. 나도 확정하면 바로 결과가 나와요.");
    expect(duelConfirmLine({ ...base, myConfirmed: true })).toBe("철수님은 아직 확정하지 않았어요.");
    expect(duelConfirmLine(base)).toBe("철수님도 아직 확정하지 않았어요.");
    expect(duelConfirmLine({ ...base, opponent: null, opponentConfirmed: true })).toContain("상대님은 확정했어요");
  });

  it("shows unreviewed catches as not scored once the result is final", () => {
    expect(duelCatchStateLabel("waiting")).toBe("인정 대기");
    expect(duelCatchStateLabel("waiting", true)).toBe("점수 아님");
    expect(duelCatchStateLabel("accepted", true)).toBe("인정됨");
    expect(duelCatchStateLabel("auto", true)).toBe("현장 인증");
  });
});
