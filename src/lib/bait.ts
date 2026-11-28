/**
 * 미끼(앱 안 포인트)와 카드 테마 상점의 순수 함수. 지급·차감은 전부 서버(DB 트리거·RPC)가 하고,
 * 앱은 잔액을 보여 주고 구매를 요청만 한다.
 */

export type BaitWallet = {
  /** 장부 합계. 지운 조과 회수로 음수일 수 있다. */
  balance: number;
  /** 산 테마 id. 기본 테마(dawn)는 들어 있지 않다. */
  owned: string[];
};

export type CardThemeOffer = {
  id: string;
  name: string;
  description: string;
  tier: "default" | "starter" | "standard" | "premium" | "seasonal" | "honor" | "legendary";
  price: number;
  sale_starts_at: string | null;
  sale_ends_at: string | null;
  sort_order: number;
};

export type ThemeShelfState = "owned" | "available" | "upcoming" | "ended";

export const EMPTY_WALLET: BaitWallet = { balance: 0, owned: [] };

/** RPC 응답(jsonb)을 안전하게 읽는다. 모양이 이상하면 빈 지갑. */
export const parseWallet = (value: unknown): BaitWallet => {
  if (!value || typeof value !== "object") return EMPTY_WALLET;
  const record = value as { balance?: unknown; owned?: unknown };
  const balance = typeof record.balance === "number" && Number.isFinite(record.balance) ? Math.trunc(record.balance) : 0;
  const owned = Array.isArray(record.owned) ? record.owned.filter((item): item is string => typeof item === "string") : [];
  return { balance, owned };
};

/** 화면에 보일 잔액. 회수로 음수가 되어도 0으로 보여 준다(다음 적립에서 먼저 메워진다). */
export const displayBalance = (wallet: BaitWallet) => Math.max(0, wallet.balance);

export const shelfState = (offer: CardThemeOffer, wallet: BaitWallet, now: number = Date.now()): ThemeShelfState => {
  if (offer.price === 0 || wallet.owned.includes(offer.id)) return "owned";
  if (offer.sale_starts_at && now < Date.parse(offer.sale_starts_at)) return "upcoming";
  if (offer.sale_ends_at && now >= Date.parse(offer.sale_ends_at)) return "ended";
  return "available";
};

/** 상점 목록: 기본·보유 → 살 수 있는 것(싼 순) → 곧 판매 → 판매 끝(보유하지 않은 한정판은 숨김). */
export const arrangeShelf = (offers: readonly CardThemeOffer[], wallet: BaitWallet, now: number = Date.now()) => {
  const rank: Record<ThemeShelfState, number> = { owned: 0, available: 1, upcoming: 2, ended: 3 };
  return offers
    .map((offer) => ({ offer, state: shelfState(offer, wallet, now) }))
    .filter((item) => item.state !== "ended")
    .sort((a, b) => rank[a.state] - rank[b.state] || a.offer.price - b.offer.price || a.offer.sort_order - b.offer.sort_order);
};

/** 공유 창에서 고를 수 있는 테마 id(기본 + 보유). */
export const usableThemeIds = (wallet: BaitWallet) => ["dawn", ...wallet.owned.filter((id) => id !== "dawn")];

export type BuyResult = { ok: true; balance: number } | { ok: false; reason: string; balance?: number };

export const parseBuyResult = (value: unknown): BuyResult => {
  if (!value || typeof value !== "object") return { ok: false, reason: "unknown" };
  const record = value as { ok?: unknown; reason?: unknown; balance?: unknown };
  if (record.ok === true) return { ok: true, balance: typeof record.balance === "number" ? record.balance : 0 };
  return {
    ok: false,
    reason: typeof record.reason === "string" ? record.reason : "unknown",
    balance: typeof record.balance === "number" ? record.balance : undefined,
  };
};

export const buyFailureMessage = (reason: string, price?: number, balance?: number) => {
  switch (reason) {
    case "insufficient":
      return price != null && balance != null
        ? `미끼가 ${price - Math.max(0, balance)}개 모자라요.`
        : "미끼가 모자라요.";
    case "owned":
      return "이미 가진 테마예요.";
    case "not_on_sale":
      return "지금은 판매 기간이 아니에요.";
    case "not_found":
      return "판매가 끝난 테마예요.";
    default:
      return "잠시 후 다시 시도해 주세요.";
  }
};

/** 서버 bait_rules 표의 기본값. 서버에서 못 읽었을 때(오프라인·옛 서버)만 쓴다. */
export const DEFAULT_BAIT_RULES = {
  catch_verified: 8,
  catch_unverified: 3,
  catch_per_trip_cap: 5,
  catch_per_day_cap: 8,
  catch_daily_bait_cap: 50,
  catch_weekly_bait_cap: 200,
  trip_done: 10,
  species_new: 20,
  badge: 15,
  share: 3,
  welcome: 30,
} as const;

export type BaitRules = Record<keyof typeof DEFAULT_BAIT_RULES, number>;

/** 서버에서 읽은 규칙 줄을 기본값 위에 덮는다. 모르는 키와 숫자가 아닌 값은 버린다. */
export const parseBaitRules = (rows: unknown): BaitRules => {
  const rules: BaitRules = { ...DEFAULT_BAIT_RULES };
  if (!Array.isArray(rows)) return rules;
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const { key, value } = row as { key?: unknown; value?: unknown };
    if (typeof key === "string" && key in rules && typeof value === "number" && Number.isFinite(value)) {
      rules[key as keyof BaitRules] = Math.trunc(value);
    }
  }
  return rules;
};

export type BaitGuideRow = { label: string; amount: string; note: string };

/** 미끼를 모으는 방법(상점 화면 안내). 숫자는 전부 서버 규칙에서 온다. 0인 보상은 줄을 숨긴다. */
export const buildEarningGuide = (rules: BaitRules = DEFAULT_BAIT_RULES): BaitGuideRow[] => {
  const verifyBonus = rules.catch_verified - rules.catch_unverified;
  const rows: Array<BaitGuideRow & { value: number }> = [
    {
      label: "인증된 조과",
      value: rules.catch_verified,
      amount: `+${rules.catch_verified}`,
      note: `출조당 ${rules.catch_per_trip_cap}마리, 하루 ${rules.catch_per_day_cap}마리까지`,
    },
    {
      label: "미인증 조과",
      value: rules.catch_unverified,
      amount: `+${rules.catch_unverified}`,
      note: verifyBonus > 0 ? `나중에 인증되면 +${verifyBonus}` : "인증 없이 올린 기록",
    },
    { label: "새 어종 도감 등록", value: rules.species_new, amount: `+${rules.species_new}`, note: "어종마다 한 번" },
    { label: "조과 있는 출조 완료", value: rules.trip_done, amount: `+${rules.trip_done}`, note: "하루 한 번" },
    { label: "기록 배지 달성", value: rules.badge, amount: `+${rules.badge}`, note: "마릿수·어종·출조 배지" },
    { label: "카드 공유", value: rules.share, amount: `+${rules.share}`, note: "하루 한 번" },
    { label: "첫 인증 조과", value: rules.welcome, amount: `+${rules.welcome}`, note: "처음 한 번" },
  ];
  return rows.filter((row) => row.value > 0).map(({ value: _value, ...row }) => row);
};

/** 안내 아래 한 줄: 회수 규칙과 조과 미끼 상한. */
export const earningCapNote = (rules: BaitRules = DEFAULT_BAIT_RULES) =>
  `같은 사진을 다시 올리거나 기록을 지우면 받은 미끼는 돌아가요. 조과로 받을 수 있는 미끼는 하루 ${rules.catch_daily_bait_cap}개, 한 주 ${rules.catch_weekly_bait_cap}개까지예요.`;

export const formatSaleWindow = (offer: CardThemeOffer, now: number = Date.now()) => {
  const fmt = (iso: string) => {
    const date = new Date(Date.parse(iso) + 9 * 3_600_000);
    return `${date.getUTCMonth() + 1}.${date.getUTCDate()}`;
  };
  if (offer.sale_starts_at && now < Date.parse(offer.sale_starts_at)) return `${fmt(offer.sale_starts_at)}부터 판매`;
  if (offer.sale_ends_at) {
    // 끝나는 시각은 다음 날 0시라 하루 앞 날짜로 보여 준다.
    return `${fmt(new Date(Date.parse(offer.sale_ends_at) - 1).toISOString())}까지 한정`;
  }
  return null;
};
