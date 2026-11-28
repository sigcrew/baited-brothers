import {
  DEFAULT_BAIT_RULES,
  arrangeShelf,
  buildEarningGuide,
  buyFailureMessage,
  displayBalance,
  earningCapNote,
  formatSaleWindow,
  parseBaitRules,
  parseBuyResult,
  parseWallet,
  shelfState,
  usableThemeIds,
  type CardThemeOffer,
} from "@/src/lib/bait";

const offer = (overrides: Partial<CardThemeOffer>): CardThemeOffer => ({
  id: "night",
  name: "밤낚시",
  description: "",
  tier: "standard",
  price: 300,
  sale_starts_at: null,
  sale_ends_at: null,
  sort_order: 20,
  ...overrides,
});

const NOW = Date.parse("2026-11-26T03:00:00.000Z");

describe("parseWallet", () => {
  it("reads the RPC payload and ignores junk", () => {
    expect(parseWallet({ balance: 143, owned: ["harbor", 3] })).toEqual({ balance: 143, owned: ["harbor"] });
    expect(parseWallet(null)).toEqual({ balance: 0, owned: [] });
    expect(parseWallet({ balance: "lots" })).toEqual({ balance: 0, owned: [] });
  });

  it("shows a clawed-back negative balance as zero", () => {
    expect(displayBalance({ balance: -8, owned: [] })).toBe(0);
  });
});

describe("shelfState", () => {
  const wallet = { balance: 200, owned: ["harbor"] };

  it("treats the default theme and bought themes as owned", () => {
    expect(shelfState(offer({ id: "dawn", price: 0 }), wallet, NOW)).toBe("owned");
    expect(shelfState(offer({ id: "harbor", price: 120 }), wallet, NOW)).toBe("owned");
  });

  it("respects the seasonal sale window", () => {
    const winter = offer({ id: "winter", sale_starts_at: "2026-11-30T15:00:00Z", sale_ends_at: "2027-02-28T15:00:00Z" });
    expect(shelfState(winter, wallet, NOW)).toBe("upcoming");
    expect(shelfState(winter, wallet, Date.parse("2026-12-10T00:00:00Z"))).toBe("available");
    expect(shelfState(winter, wallet, Date.parse("2027-03-01T00:00:00Z"))).toBe("ended");
  });
});

describe("arrangeShelf", () => {
  it("puts owned first, then cheapest available, and hides ended limited themes", () => {
    const shelf = arrangeShelf(
      [
        offer({ id: "gyotaku", price: 500, sort_order: 40 }),
        offer({ id: "dawn", price: 0, sort_order: 0 }),
        offer({ id: "harbor", price: 120, sort_order: 10 }),
        offer({ id: "old", price: 400, sale_ends_at: "2026-01-01T00:00:00Z" }),
        offer({ id: "winter", price: 400, sale_starts_at: "2026-11-30T15:00:00Z" }),
      ],
      { balance: 0, owned: [] },
      NOW,
    );
    expect(shelf.map((item) => item.offer.id)).toEqual(["dawn", "harbor", "gyotaku", "winter"]);
  });
});

describe("purchase helpers", () => {
  it("lists the default theme plus bought ones", () => {
    expect(usableThemeIds({ balance: 0, owned: ["night"] })).toEqual(["dawn", "night"]);
  });

  it("parses buy results and explains failures in Korean", () => {
    expect(parseBuyResult({ ok: true, balance: 23 })).toEqual({ ok: true, balance: 23 });
    expect(parseBuyResult({ ok: false, reason: "insufficient", balance: 23 })).toEqual({ ok: false, reason: "insufficient", balance: 23 });
    expect(buyFailureMessage("insufficient", 500, 23)).toBe("미끼가 477개 모자라요.");
    expect(buyFailureMessage("not_on_sale")).toBe("지금은 판매 기간이 아니에요.");
  });

  it("labels the seasonal window in Korean dates", () => {
    const winter = offer({ sale_starts_at: "2026-11-30T15:00:00Z", sale_ends_at: "2027-02-28T15:00:00Z" });
    expect(formatSaleWindow(winter, NOW)).toBe("12.1부터 판매");
    expect(formatSaleWindow(winter, Date.parse("2026-12-10T00:00:00Z"))).toBe("2.28까지 한정");
    expect(formatSaleWindow(offer({}), NOW)).toBeNull();
  });
});

describe("earning guide from server rules", () => {
  it("falls back to the built-in rules when the server rows are missing or junk", () => {
    expect(parseBaitRules(null)).toEqual(DEFAULT_BAIT_RULES);
    expect(parseBaitRules([{ key: "share", value: "9" }, { key: "unknown", value: 5 }, null])).toEqual(DEFAULT_BAIT_RULES);
  });

  it("shows the numbers the server actually pays", () => {
    const rules = parseBaitRules([
      { key: "catch_verified", value: 12 },
      { key: "catch_unverified", value: 4 },
      { key: "catch_per_trip_cap", value: 3 },
      { key: "catch_weekly_bait_cap", value: 150 },
    ]);
    const guide = buildEarningGuide(rules);
    expect(guide[0]).toEqual({ label: "인증된 조과", amount: "+12", note: "출조당 3마리, 하루 8마리까지" });
    expect(guide[1]).toEqual({ label: "미인증 조과", amount: "+4", note: "나중에 인증되면 +8" });
    expect(earningCapNote(rules)).toContain("하루 50개, 한 주 150개까지");
  });

  it("hides a reward the server has switched off", () => {
    const guide = buildEarningGuide(parseBaitRules([{ key: "share", value: 0 }]));
    expect(guide.map((row) => row.label)).not.toContain("카드 공유");
    expect(guide).toHaveLength(6);
  });
});
