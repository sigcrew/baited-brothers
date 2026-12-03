/**
 * 친구 1:1 "같이 낚시" 대결의 순수 함수. 열기·참가·인정·정산은 전부 서버 함수(RPC)가 하고,
 * 앱은 결과를 읽어 보여 주기만 한다. 설계: docs/friend-duels.md
 *
 * 화면 문구에서는 "대결"을 쓰고 "내기"·"걸기"는 쓰지 않는다(스토어 심사).
 */
import { normalizeFriendCode, FRIEND_CODE_LENGTH } from "@/src/lib/friends";
import { SMART_APP_LINK_URL } from "@/src/lib/shareCard";

export type DuelPhase = "open" | "live" | "tallying" | "settled" | "canceled";
export type DuelOutcome = "win" | "draw" | "loss";
export type DuelCatchState = "auto" | "accepted" | "rejected" | "waiting" | "off_target";

export type DuelSummary = {
  id: string;
  phase: DuelPhase;
  role: "challenger" | "opponent";
  opponent: { id: string; name: string } | null;
  /** 연 사람에게만, 참가 전에만 온다. */
  code: string | null;
  joinExpiresAt: string | null;
  radiusM: number;
  durationMinutes: number;
  target: { id: string; name: string } | null;
  startsAt: string | null;
  endsAt: string | null;
  settleAfter: string | null;
  myScore: number | null;
  opponentScore: number | null;
  myConfirmed: boolean;
  opponentConfirmed: boolean;
  outcome: DuelOutcome | null;
  myReward: number | null;
  myRewardNote: string | null;
};

export type DuelCatch = {
  id: string;
  mine: boolean;
  species: string;
  sizeCm: number | null;
  thumbnailPath: string | null;
  capturedAt: string | null;
  state: DuelCatchState;
  /** 미끼 증거가 되는 조과(현장 인증 + 실제 위치). */
  evidence: boolean;
};

export type DuelDetail = DuelSummary & { catches: DuelCatch[] };

export const DUEL_CODE_LENGTH = FRIEND_CODE_LENGTH;
export const DUEL_JOIN_DISTANCE_M = 500;
export const DUEL_DURATION_OPTIONS = [60, 120, 180, 240, 360, 480, 720] as const;
export const DUEL_RADIUS_OPTIONS = [
  { value: 3000, label: "갯바위·방파제", detail: "시작 지점에서 3km 안" },
  { value: 10000, label: "선상", detail: "배가 움직여도 10km 안" },
] as const;

const PHASES: DuelPhase[] = ["open", "live", "tallying", "settled", "canceled"];
const OUTCOMES: DuelOutcome[] = ["win", "draw", "loss"];
const CATCH_STATES: DuelCatchState[] = ["auto", "accepted", "rejected", "waiting", "off_target"];

const str = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value)
    ? value
    : typeof value === "string" && value.trim() && Number.isFinite(Number(value))
      ? Number(value)
      : null;
const named = (value: unknown): { id: string; name: string } | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = str(record.id);
  if (!id) return null;
  return { id, name: typeof record.name === "string" && record.name.trim() ? record.name.trim() : "낚시꾼" };
};

/** RPC 응답(jsonb) 하나를 안전하게 읽는다. 모양이 이상하면 null. */
export const parseDuelSummary = (value: unknown): DuelSummary | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const id = str(record.id);
  const phase = PHASES.find((candidate) => candidate === record.phase);
  if (!id || !phase) return null;
  const outcome = OUTCOMES.find((candidate) => candidate === record.outcome) ?? null;
  return {
    id,
    phase,
    role: record.role === "opponent" ? "opponent" : "challenger",
    opponent: named(record.opponent),
    code: str(record.code),
    joinExpiresAt: str(record.join_expires_at),
    radiusM: num(record.radius_m) ?? 3000,
    durationMinutes: num(record.duration_minutes) ?? 60,
    target: named(record.target),
    startsAt: str(record.starts_at),
    endsAt: str(record.ends_at),
    settleAfter: str(record.settle_after),
    myScore: num(record.my_score),
    opponentScore: num(record.opponent_score),
    myConfirmed: record.my_confirmed === true,
    opponentConfirmed: record.opponent_confirmed === true,
    outcome,
    myReward: num(record.my_reward),
    myRewardNote: str(record.my_reward_note),
  };
};

export const parseDuelList = (value: unknown): DuelSummary[] =>
  Array.isArray(value)
    ? value.map(parseDuelSummary).filter((duel): duel is DuelSummary => duel != null)
    : [];

export const parseDuelDetail = (value: unknown): DuelDetail | null => {
  const summary = parseDuelSummary(value);
  if (!summary) return null;
  const raw = (value as Record<string, unknown>).catches;
  const catches: DuelCatch[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const id = str(record.id);
      const state = CATCH_STATES.find((candidate) => candidate === record.state);
      if (!id || !state) continue;
      catches.push({
        id,
        mine: record.mine === true,
        species: str(record.species) ?? "이름 없는 어종",
        sizeCm: num(record.size_cm),
        thumbnailPath: str(record.thumbnail_path),
        capturedAt: str(record.captured_at),
        state,
        evidence: record.evidence === true,
      });
    }
  }
  return { ...summary, catches };
};

export type DuelActionResult =
  | { ok: true; id: string | null; code: string | null; name: string | null; settled: boolean }
  | { ok: false; reason: string; id: string | null; name: string | null };

export const parseDuelResult = (value: unknown): DuelActionResult => {
  if (!value || typeof value !== "object") return { ok: false, reason: "unknown", id: null, name: null };
  const record = value as Record<string, unknown>;
  const id = str(record.id);
  const name = str(record.name);
  if (record.ok === true) return { ok: true, id, code: str(record.code), name, settled: record.settled === true };
  return { ok: false, reason: str(record.reason) ?? "unknown", id, name };
};

export const duelFailureMessage = (reason: string, name?: string | null) => {
  switch (reason) {
    case "not_found":
      return "코드를 찾을 수 없어요. 코드는 연 뒤 15분 동안만 쓸 수 있어요.";
    case "self":
      return "내가 연 대결이에요. 옆의 친구가 이 코드를 넣어야 시작돼요.";
    case "not_friend":
      return `${name ?? "이 사람"}님과 먼저 친구를 맺어야 대결할 수 있어요.`;
    case "too_far":
      return `${name ?? "상대"}님과 ${DUEL_JOIN_DISTANCE_M}m 안에 있어야 시작할 수 있어요. 같은 자리에서 다시 시도해 주세요.`;
    case "location_mocked":
      return "가짜 위치 앱이 켜져 있어요. 끄고 다시 시도해 주세요.";
    case "location_inaccurate":
      return "위치가 정확하지 않아요. 하늘이 트인 곳에서 잠시 뒤 다시 시도해 주세요.";
    case "location_unavailable":
      return "위치를 확인하지 못했어요. 위치 권한을 허용해 주세요.";
    case "location_denied":
      return "대결은 같은 자리에 있는지 확인해야 해서 위치 권한이 필요해요.";
    case "busy":
      return "이미 진행 중인 대결이 있어요. 대결은 한 번에 하나만 할 수 있어요.";
    case "rate_limited":
      return "오늘은 코드를 더 넣을 수 없어요. 내일 다시 시도해 주세요.";
    case "not_ended":
      return "대결이 끝난 뒤에 결과를 확정할 수 있어요.";
    case "closed":
      return "이미 결과가 확정된 대결이에요.";
    case "not_reviewable":
      return "이 조과는 인정할 필요가 없어요.";
    case "invalid":
      return "대결 설정을 다시 확인해 주세요.";
    default:
      return "잠시 후 다시 시도해 주세요.";
  }
};

/** 미끼를 받지 못한 이유. 서버 duel_reward 의 note 와 같다. */
export const duelRewardNoteMessage = (note: string | null) => {
  switch (note) {
    case null:
      return null;
    case "no_evidence":
      return "현장 인증 조과가 없어 기록만 남았어요.";
    case "opponent_no_catch":
      return "상대가 한 마리도 잡지 못해 승리 기록만 남았어요.";
    case "same_opponent_this_week":
      return "이번 주에 이 친구와의 대결 미끼를 이미 받았어요.";
    case "weekly_cap":
      return "이번 주 대결 미끼를 모두 받았어요(주 3회).";
    default:
      return "이번 대결은 기록만 남았어요.";
  }
};

/** 조과 상태 이름. 결과가 확정된 뒤(final)에는 끝내 인정받지 못한 조과를 "점수 아님"으로 보여 준다. */
export const duelCatchStateLabel = (state: DuelCatchState, final = false) => {
  if (final && state === "waiting") return "점수 아님";
  switch (state) {
    case "auto":
      return "현장 인증";
    case "accepted":
      return "인정됨";
    case "rejected":
      return "인정 안 함";
    case "waiting":
      return "인정 대기";
    case "off_target":
      return "목표 외";
  }
};

/** 집계 중에 상대가 결과를 확정했는지 알려 주는 한 줄. */
export const duelConfirmLine = (duel: Pick<DuelSummary, "myConfirmed" | "opponentConfirmed" | "opponent">) => {
  const name = duel.opponent?.name ?? "상대";
  if (duel.opponentConfirmed && duel.myConfirmed) return "둘 다 확정했어요. 곧 결과가 나와요.";
  if (duel.opponentConfirmed) return `${name}님은 확정했어요. 나도 확정하면 바로 결과가 나와요.`;
  if (duel.myConfirmed) return `${name}님은 아직 확정하지 않았어요.`;
  return `${name}님도 아직 확정하지 않았어요.`;
};

export const duelOutcomeLabel = (outcome: DuelOutcome | null) =>
  outcome === "win" ? "승리" : outcome === "draw" ? "무승부" : outcome === "loss" ? "패배" : "";

export const duelRadiusLabel = (radiusM: number) =>
  DUEL_RADIUS_OPTIONS.find((option) => option.value === radiusM)?.label ?? `${Math.round(radiusM / 1000)}km`;

export const formatDuelDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}분`;
  return rest ? `${hours}시간 ${rest}분` : `${hours}시간`;
};

/** 남은 시간: "2시간 13분", "45분", "1분 미만". */
export const formatDuelRemaining = (ms: number) => {
  if (ms <= 0) return "0분";
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 1) return "1분 미만";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) return `${minutes}분`;
  return minutes ? `${hours}시간 ${minutes}분` : `${hours}시간`;
};

/** 집계 중일 때 자동 확정 시각: "내일 14:00", "오늘 09:30", "12월 5일 14:00". 한국 시간. */
export const formatSettleTime = (iso: string, now: Date = new Date()) => {
  const KST_OFFSET_MS = 9 * 60 * 60_000;
  const at = new Date(new Date(iso).getTime() + KST_OFFSET_MS);
  const today = new Date(now.getTime() + KST_OFFSET_MS);
  const dayIndex = (date: Date) => Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86_400_000);
  const diff = dayIndex(at) - dayIndex(today);
  const time = `${String(at.getUTCHours()).padStart(2, "0")}:${String(at.getUTCMinutes()).padStart(2, "0")}`;
  if (diff === 0) return `오늘 ${time}`;
  if (diff === 1) return `내일 ${time}`;
  return `${at.getUTCMonth() + 1}월 ${at.getUTCDate()}일 ${time}`;
};

/** 홈 띠 한 줄: "대결 중 · 2시간 13분 남음 · 3 : 2" */
export const duelBannerLine = (duel: DuelSummary, now: number = Date.now()) => {
  const score = `${duel.myScore ?? 0} : ${duel.opponentScore ?? 0}`;
  if (duel.phase === "live" && duel.endsAt) {
    return `대결 중 · ${formatDuelRemaining(new Date(duel.endsAt).getTime() - now)} 남음 · ${score}`;
  }
  if (duel.phase === "tallying") return `대결 집계 중 · ${score}`;
  if (duel.phase === "open") return "대결 대기 중 · 친구가 코드를 넣으면 시작해요";
  return `대결 · ${score}`;
};

/** 홈 띠에 보일 대결: 진행 중 > 열어 둔 것 > 집계 중(내가 아직 확정 안 함). */
export const pickBannerDuel = (duels: DuelSummary[]) =>
  duels.find((duel) => duel.phase === "live") ??
  duels.find((duel) => duel.phase === "open") ??
  duels.find((duel) => duel.phase === "tallying" && !duel.myConfirmed) ??
  null;

export const normalizeDuelCode = normalizeFriendCode;
export const isCompleteDuelCode = (input: string) => normalizeDuelCode(input).length === DUEL_CODE_LENGTH;

/** QR에 담는 값. 앱 밖 카메라로 찍어도 앱이 열리도록 공유 링크 모양으로 만든다. */
export const duelJoinUrl = (code: string) =>
  `${SMART_APP_LINK_URL}${SMART_APP_LINK_URL.includes("?") ? "&" : "?"}duel=${normalizeDuelCode(code)}`;

/** QR이나 붙여 넣은 글에서 참가 코드를 꺼낸다. 링크(?duel=)든 코드만이든 받는다. */
export const parseDuelCodeFromScan = (data: string): string | null => {
  const trimmed = data.trim();
  const match = /[?&]duel=([A-Za-z0-9-]+)/.exec(trimmed);
  const candidate = match ? match[1] : trimmed.length <= DUEL_CODE_LENGTH + 1 ? trimmed : "";
  return isCompleteDuelCode(candidate) ? normalizeDuelCode(candidate) : null;
};
