import type { NoticeChoice } from "@/src/contexts/FieldNoticeContext";

export type TripCompletionMode = "done" | "no_catch";

type TripForCompletion = {
  spot_name: string;
  reported_no_catch?: boolean | null;
};

type CompletionNotice = {
  eyebrow: string;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
};

type NoticeActions = {
  confirm: (options: CompletionNotice) => Promise<boolean>;
  choose: (options: CompletionNotice & { secondaryLabel: string }) => Promise<NoticeChoice>;
};

export const chooseTripCompletion = async (
  notice: NoticeActions,
  trip: TripForCompletion,
  hasLinkedCatchOrUnknown: boolean,
): Promise<TripCompletionMode | null> => {
  const options = {
    eyebrow: "FIELD LOG · COMPLETE",
    title: "출조 완료",
    message: `${trip.spot_name} 출조를 완료할까요?`,
    confirmLabel: "완료",
    cancelLabel: "나중에",
  };
  // Older API schemas omit the column; do not send it until the server supports it.
  if (hasLinkedCatchOrUnknown || !Object.prototype.hasOwnProperty.call(trip, "reported_no_catch")) {
    return (await notice.confirm(options)) ? "done" : null;
  }
  const choice = await notice.choose({
    ...options,
    message: `${options.message}\n잡은 물고기가 없다면 ‘조과 없음으로 완료’를 선택하세요. 출조 메모도 남기면 ‘빈손의 기록’ 배지가 열려요.`,
    secondaryLabel: "조과 없음으로 완료",
  });
  return choice === "secondary" ? "no_catch" : choice === "confirm" ? "done" : null;
};

export const makeTripCompletionPatch = (mode: TripCompletionMode, now = new Date()) => ({
  status: "done" as const,
  completed_at: now.toISOString(),
  ...(mode === "no_catch" ? { reported_no_catch: true } : {}),
});

export type TripJournalDraft = {
  preparation: string;
  reflection: string;
  wind: string;
  wave: string;
};

export const supportsTripJournal = (trip?: { preparation_note?: string | null } | null) =>
  Boolean(trip && Object.prototype.hasOwnProperty.call(trip, "preparation_note"));

export const tripJournalPatch = (status: string, journal?: TripJournalDraft) => {
  if (!journal) return {};
  if (status === "planned") return { preparation_note: journal.preparation.trim() || null };
  if (status === "done") return {
    reflection_note: journal.reflection.trim() || null,
    wind_note: journal.wind.trim() || null,
    wave_note: journal.wave.trim() || null,
  };
  return {};
};
