/**
 * 친구 맺기의 순수 함수. 요청·수락·차단은 전부 서버 함수(RPC)가 하고,
 * 앱은 결과를 읽어 보여 주기만 한다. 설계: docs/friend-duels.md
 */
import { SMART_APP_LINK_URL } from "@/src/lib/shareCard";

export type FriendEntry = { id: string; name: string; at: string | null };

export type FriendOverview = {
  /** 내 친구 코드(6자리). 서버가 아직 준비되지 않았으면 null. */
  code: string | null;
  limit: number;
  friends: FriendEntry[];
  incoming: FriendEntry[];
  outgoing: FriendEntry[];
  blocked: FriendEntry[];
};

export const EMPTY_FRIEND_OVERVIEW: FriendOverview = {
  code: null,
  limit: 50,
  friends: [],
  incoming: [],
  outgoing: [],
  blocked: [],
};

export const FRIEND_CODE_LENGTH = 6;
// 헷갈리는 글자(0/O, 1/I/L)는 코드에 쓰지 않는다. 서버 private.new_friend_code 와 같다.
const CODE_ALPHABET = /[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g;

/** 입력한 코드를 서버가 받는 모양으로: 대문자, 기호·공백 제거, 6자까지. */
export const normalizeFriendCode = (input: string) =>
  input.toUpperCase().replace(CODE_ALPHABET, "").slice(0, FRIEND_CODE_LENGTH);

export const isCompleteFriendCode = (input: string) => normalizeFriendCode(input).length === FRIEND_CODE_LENGTH;

/** 화면에 보일 때는 세 글자씩 끊는다: ABC-DEF */
export const formatFriendCode = (code: string | null | undefined) => {
  const clean = normalizeFriendCode(code ?? "");
  return clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
};

const parseEntries = (value: unknown, timeKey: string): FriendEntry[] => {
  if (!Array.isArray(value)) return [];
  const entries: FriendEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string") continue;
    const at = record[timeKey];
    entries.push({
      id: record.id,
      name: typeof record.name === "string" && record.name.trim() ? record.name.trim() : "낚시꾼",
      at: typeof at === "string" ? at : null,
    });
  }
  return entries;
};

/** RPC 응답(jsonb)을 안전하게 읽는다. 모양이 이상하면 빈 목록. */
export const parseFriendOverview = (value: unknown): FriendOverview => {
  if (!value || typeof value !== "object") return EMPTY_FRIEND_OVERVIEW;
  const record = value as Record<string, unknown>;
  return {
    code: typeof record.code === "string" && record.code ? record.code : null,
    limit: typeof record.limit === "number" && record.limit > 0 ? record.limit : 50,
    friends: parseEntries(record.friends, "since"),
    incoming: parseEntries(record.incoming, "requested_at"),
    outgoing: parseEntries(record.outgoing, "requested_at"),
    blocked: parseEntries(record.blocked, "requested_at"),
  };
};

export type FriendActionResult =
  | { ok: true; accepted: boolean; name: string | null }
  | { ok: false; reason: string; name: string | null };

export const parseFriendResult = (value: unknown): FriendActionResult => {
  if (!value || typeof value !== "object") return { ok: false, reason: "unknown", name: null };
  const record = value as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name : null;
  if (record.ok === true) return { ok: true, accepted: record.accepted === true, name };
  return { ok: false, reason: typeof record.reason === "string" ? record.reason : "unknown", name };
};

export const friendFailureMessage = (reason: string, name?: string | null) => {
  switch (reason) {
    case "not_found":
      return "코드를 찾을 수 없어요. 여섯 글자를 다시 확인해 주세요.";
    case "self":
      return "내 코드예요. 친구의 코드를 넣어 주세요.";
    case "already":
      return `${name ?? "이 사람"}님과는 이미 친구예요.`;
    case "pending":
      return `${name ?? "이 사람"}님에게 이미 요청을 보냈어요. 수락을 기다리고 있어요.`;
    case "blocked_by_me":
      return "차단한 사람이에요. 차단을 풀면 다시 요청할 수 있어요.";
    case "full":
      return "친구는 50명까지 맺을 수 있어요.";
    case "other_full":
      return "상대의 친구 목록이 가득 찼어요.";
    case "rate_limited":
      return "오늘은 코드를 더 넣을 수 없어요. 내일 다시 시도해 주세요.";
    default:
      return "잠시 후 다시 시도해 주세요.";
  }
};

/** 초대 링크. 앱이 깔려 있으면 친구 화면이 코드가 채워진 채 열린다. */
export const friendInviteUrl = (code: string) =>
  `${SMART_APP_LINK_URL}${SMART_APP_LINK_URL.includes("?") ? "&" : "?"}friend=${normalizeFriendCode(code)}`;

export const friendInviteMessage = (code: string) =>
  `낚시당한 녀석들에서 같이 낚시해요.\n내 친구 코드: ${formatFriendCode(code)}\n${friendInviteUrl(code)}`;
