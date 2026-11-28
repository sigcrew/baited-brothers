import {
  EMPTY_FRIEND_OVERVIEW,
  formatFriendCode,
  friendFailureMessage,
  friendInviteMessage,
  friendInviteUrl,
  isCompleteFriendCode,
  normalizeFriendCode,
  parseFriendOverview,
  parseFriendResult,
} from "@/src/lib/friends";

describe("friend codes", () => {
  it("normalizes what people type or paste", () => {
    expect(normalizeFriendCode(" abc-def ")).toBe("ABCDEF");
    expect(normalizeFriendCode("k7m 2qx!")).toBe("K7M2QX");
    expect(normalizeFriendCode("ABCDEFGH")).toBe("ABCDEF");
  });

  it("drops the look-alike characters the server never issues", () => {
    expect(normalizeFriendCode("O0I1L")).toBe("");
    expect(isCompleteFriendCode("AB0DEF")).toBe(false);
    expect(isCompleteFriendCode("abc-def")).toBe(true);
  });

  it("shows the code in two groups of three", () => {
    expect(formatFriendCode("K7M2QX")).toBe("K7M-2QX");
    expect(formatFriendCode("K7")).toBe("K7");
    expect(formatFriendCode(null)).toBe("");
  });

  it("puts the code in the invite link and message", () => {
    expect(friendInviteUrl("k7m-2qx")).toMatch(/[?&]friend=K7M2QX$/);
    expect(friendInviteMessage("K7M2QX")).toContain("K7M-2QX");
  });
});

describe("parseFriendOverview", () => {
  it("reads the RPC payload and ignores junk", () => {
    const overview = parseFriendOverview({
      code: "K7M2QX",
      limit: 50,
      friends: [{ id: "a", name: " 민수 ", since: "2026-11-28T00:00:00Z" }, { name: "no id" }, null],
      incoming: [{ id: "b", name: "", requested_at: "2026-11-28T01:00:00Z" }],
      outgoing: "nope",
      blocked: [{ id: "c", name: "철수" }],
    });
    expect(overview.code).toBe("K7M2QX");
    expect(overview.friends).toEqual([{ id: "a", name: "민수", at: "2026-11-28T00:00:00Z" }]);
    expect(overview.incoming).toEqual([{ id: "b", name: "낚시꾼", at: "2026-11-28T01:00:00Z" }]);
    expect(overview.outgoing).toEqual([]);
    expect(overview.blocked).toEqual([{ id: "c", name: "철수", at: null }]);
  });

  it("falls back to an empty overview", () => {
    expect(parseFriendOverview(null)).toEqual(EMPTY_FRIEND_OVERVIEW);
    expect(parseFriendOverview({}).friends).toEqual([]);
  });
});

describe("parseFriendResult", () => {
  it("tells a sent request from an instant match", () => {
    expect(parseFriendResult({ ok: true, accepted: false, name: "민수" })).toEqual({ ok: true, accepted: false, name: "민수" });
    expect(parseFriendResult({ ok: true, accepted: true, name: "민수" })).toEqual({ ok: true, accepted: true, name: "민수" });
  });

  it("keeps the failure reason and explains it", () => {
    expect(parseFriendResult({ ok: false, reason: "pending", name: "민수" })).toEqual({ ok: false, reason: "pending", name: "민수" });
    expect(parseFriendResult(undefined)).toEqual({ ok: false, reason: "unknown", name: null });
    expect(friendFailureMessage("pending", "민수")).toContain("민수님에게 이미 요청");
    expect(friendFailureMessage("rate_limited")).toContain("내일");
    expect(friendFailureMessage("???")).toBe("잠시 후 다시 시도해 주세요.");
  });
});
