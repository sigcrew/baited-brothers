/**
 * 금어기·금지체장 계산. 해양수산부 기준을 옮긴 fish_regulations 행을 받아
 * "지금 금어기인지", "언제 풀리는지", "이 크기는 놓아 줘야 하는지"를 계산한다.
 * 날짜는 모두 한국 시간 기준이다.
 */

export type FishRegulation = {
  id: string;
  fish_id: string;
  regulation_type: string;
  prohibited_from: string | null;
  prohibited_to: string | null;
  min_size_cm: number | string | null;
  min_weight_g: number | null;
  measurement_method: string | null;
  rule_text: string;
  source_name: string;
  source_url: string;
  effective_from: string;
  effective_to: string | null;
};

type MonthDay = { month: number; day: number };

const DAY_MS = 86_400_000;
const KST_OFFSET_MS = 9 * 3_600_000;
// 연중 위치(띠 그래프)는 평년 365일 기준으로 그린다.
const CUMULATIVE_DAYS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
export const DAYS_IN_YEAR = 365;

const parseMonthDay = (value: string | null): MonthDay | null => {
  const match = value?.match(/^(\d{2})-(\d{2})$/);
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? { month, day } : null;
};

/** 1월 1일이 1인 연중 일수(평년 기준). */
export const dayOfYear = ({ month, day }: MonthDay) => CUMULATIVE_DAYS[month - 1] + day;

/** 한국 시간 기준 오늘 날짜. */
export const kstDate = (now: number = Date.now()) => {
  const shifted = new Date(now + KST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
};

const kstMidnightMs = (year: number, month: number, day: number) =>
  Date.UTC(year, month - 1, day) - KST_OFFSET_MS;

export const isEffective = (regulation: FishRegulation, now: number = Date.now()) => {
  const today = kstDate(now);
  const todayKey = `${today.year}-${String(today.month).padStart(2, "0")}-${String(today.day).padStart(2, "0")}`;
  return regulation.effective_from <= todayKey && (!regulation.effective_to || regulation.effective_to >= todayKey);
};

export const closedSeasonRange = (regulation: FishRegulation) => {
  if (regulation.regulation_type !== "closed_season") return null;
  const from = parseMonthDay(regulation.prohibited_from);
  const to = parseMonthDay(regulation.prohibited_to);
  return from && to ? { from, to } : null;
};

/**
 * 연중 띠 위에 칠할 구간(1~365일). 12월 1일~1월 31일처럼 해를 넘기면 두 조각이 된다.
 */
export const closedSeasonSegments = (regulation: FishRegulation): Array<[number, number]> => {
  const range = closedSeasonRange(regulation);
  if (!range) return [];
  const start = dayOfYear(range.from);
  const end = dayOfYear(range.to);
  return start <= end ? [[start, end]] : [[start, DAYS_IN_YEAR], [1, end]];
};

const isWithin = (date: MonthDay, from: MonthDay, to: MonthDay) => {
  const value = date.month * 100 + date.day;
  const start = from.month * 100 + from.day;
  const end = to.month * 100 + to.day;
  return start <= end ? value >= start && value <= end : value >= start || value <= end;
};

/** 오늘을 0으로 센, 다음에 오는 month-day까지 남은 날수. 오늘이면 0. */
const daysUntil = (target: MonthDay, now: number) => {
  const today = kstDate(now);
  const todayMs = kstMidnightMs(today.year, today.month, today.day);
  let targetMs = kstMidnightMs(today.year, target.month, target.day);
  if (targetMs < todayMs) targetMs = kstMidnightMs(today.year + 1, target.month, target.day);
  return Math.round((targetMs - todayMs) / DAY_MS);
};

export type ClosedSeasonState =
  | { kind: "closed"; endsInDays: number; until: MonthDay }
  | { kind: "open"; startsInDays: number; from: MonthDay };

export const closedSeasonState = (
  regulation: FishRegulation,
  now: number = Date.now(),
): ClosedSeasonState | null => {
  const range = closedSeasonRange(regulation);
  if (!range) return null;
  const today = kstDate(now);
  if (isWithin({ month: today.month, day: today.day }, range.from, range.to)) {
    return { kind: "closed", endsInDays: daysUntil(range.to, now), until: range.to };
  }
  return { kind: "open", startsInDays: daysUntil(range.from, now), from: range.from };
};

export const minimumSizeCm = (regulation: FishRegulation) => {
  if (regulation.regulation_type !== "minimum_size" || regulation.min_size_cm == null) return null;
  const value = Number(regulation.min_size_cm);
  return Number.isFinite(value) && value > 0 ? value : null;
};

/** "4월 1일부터 6월 30일 사이 고시하는 1개월"처럼 원문 확인이 필요한 규정. */
export const hasRegulationCaveat = (regulation: FishRegulation) =>
  // "1일부터"에도 "일부"가 들어 있어서 "일부 지정 해역"처럼 띄어 쓴 경우만 잡는다.
  /확인|고시|제외|예외|별도|일부\s/.test(regulation.rule_text);

/**
 * "4월 1일부터 6월 30일 사이 해양수산부장관이 고시하는 1개월"처럼 범위 안에서 해마다
 * 정해지는 금어기. 범위 전체가 금지인 것이 아니므로 화면에서 다르게 그린다.
 */
export const isAnnouncedWindow = (regulation: FishRegulation) =>
  regulation.regulation_type === "closed_season" && /사이/.test(regulation.rule_text) && /고시/.test(regulation.rule_text);

export const formatMonthDay = ({ month, day }: MonthDay) => `${month}.${day}`;
export const formatMonthDayKo = ({ month, day }: MonthDay) => `${month}월 ${day}일`;

export type CatchRegulationVerdict = {
  /** 오늘(또는 잡은 날) 금어기면 풀리는 날. */
  closedUntil: MonthDay | null;
  /** 금지체장. 이 값 "이하"는 포획 금지다. */
  minSizeCm: number | null;
  measurementMethod: string | null;
  /** 크기를 알 때 금지체장 이하인지. 크기를 모르면 null. */
  isUnderSize: boolean | null;
};

/**
 * 조과 한 마리에 대한 판정. 법령 문구가 "○cm 이하 포획 금지"라서 같은 길이도 방생 대상이다.
 */
export const catchRegulationVerdict = (
  regulations: readonly FishRegulation[],
  sizeCm: number | null,
  caughtAt: number = Date.now(),
): CatchRegulationVerdict => {
  let closedUntil: MonthDay | null = null;
  let minSizeCm: number | null = null;
  let measurementMethod: string | null = null;
  for (const regulation of regulations) {
    if (!isEffective(regulation, caughtAt)) continue;
    const state = closedSeasonState(regulation, caughtAt);
    if (state?.kind === "closed") closedUntil = state.until;
    const minimum = minimumSizeCm(regulation);
    if (minimum != null && (minSizeCm == null || minimum > minSizeCm)) {
      minSizeCm = minimum;
      measurementMethod = regulation.measurement_method;
    }
  }
  return {
    closedUntil,
    minSizeCm,
    measurementMethod,
    isUnderSize: minSizeCm != null && sizeCm != null && Number.isFinite(sizeCm) ? sizeCm <= minSizeCm : null,
  };
};
