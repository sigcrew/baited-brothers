import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DuelButton, DuelScreenHeader, DuelSection, DuelSectionHeader, StatusBarCover } from "@/components/duels/DuelParts";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { useDuel, useDuels } from "@/src/hooks/useDuels";
import {
  duelCatchStateLabel,
  duelConfirmLine,
  duelFailureMessage,
  duelJoinUrl,
  duelOutcomeLabel,
  duelRadiusLabel,
  duelRewardNoteMessage,
  formatDuelDuration,
  formatDuelRemaining,
  formatSettleTime,
  type DuelCatch,
  type DuelDetail,
} from "@/src/lib/duels";
import { formatFriendCode } from "@/src/lib/friends";
import { createSignedUserMediaUrls } from "@/src/lib/userMedia";
import {
  FIELD_COLORS,
  antonNumberStyle,
  bodyExtraBoldFont,
  bodyFont,
  bodySemiBoldFont,
  monoFont,
} from "@/src/theme/fieldJournal";

const STATE_COLORS: Record<DuelCatch["state"], string> = {
  auto: FIELD_COLORS.teal,
  accepted: FIELD_COLORS.teal,
  waiting: FIELD_COLORS.muted,
  rejected: FIELD_COLORS.rule,
  off_target: FIELD_COLORS.rule,
};

/** 30초마다 다시 그려 남은 시간을 갱신한다. */
const useNow = (intervalMs: number) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
};

const Scoreboard = ({ detail }: { detail: DuelDetail }) => (
  <View className="mx-5 mt-5 flex-row border" style={{ borderColor: FIELD_COLORS.ink, backgroundColor: FIELD_COLORS.cream }}>
    {[
      { label: "나", score: detail.myScore ?? 0 },
      { label: detail.opponent?.name ?? "상대", score: detail.opponentScore ?? 0 },
    ].map((side, index) => (
      <View
        key={side.label + index}
        className="flex-1 items-center py-5"
        style={index === 1 ? { borderLeftWidth: 1, borderColor: FIELD_COLORS.ink } : undefined}
      >
        <Text numberOfLines={1} className="px-2 text-[13px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
          {side.label}
        </Text>
        <Text style={{ color: FIELD_COLORS.ink, ...antonNumberStyle(48) }}>{side.score}</Text>
      </View>
    ))}
  </View>
);

const CatchRow = ({
  item,
  photoUrl,
  canReview,
  busy,
  onReview,
  final = false,
}: {
  item: DuelCatch;
  /** 결과가 확정된 대결이면 true. 끝내 인정받지 못한 조과를 "점수 아님"으로 보인다. */
  final?: boolean;
  photoUrl: string | null;
  canReview: boolean;
  busy: boolean;
  onReview: (accept: boolean) => void;
}) => (
  <View className="border-b py-3" style={{ borderColor: FIELD_COLORS.rule }}>
    <View className="flex-row items-center">
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} accessibilityLabel={`${item.species} 사진`} className="h-14 w-14" style={{ backgroundColor: FIELD_COLORS.photo }} />
      ) : (
        <View className="h-14 w-14" style={{ backgroundColor: FIELD_COLORS.photo }} />
      )}
      <View className="ml-3 min-w-0 flex-1">
        <Text numberOfLines={1} className="text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
          {item.species}
          {item.sizeCm != null ? ` · ${item.sizeCm}cm` : ""}
        </Text>
        <Text
          className="mt-0.5 text-[12px]"
          style={{ color: final && item.state === "waiting" ? FIELD_COLORS.muted : STATE_COLORS[item.state], fontFamily: bodySemiBoldFont }}
        >
          {duelCatchStateLabel(item.state, final)}
          {item.capturedAt
            ? ` · ${new Date(item.capturedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}`
            : ""}
        </Text>
      </View>
    </View>
    {canReview ? (
      <View className="mt-2 flex-row justify-end">
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`${item.species} 인정 안 함`}
          accessibilityState={{ selected: item.state === "rejected", disabled: busy }}
          disabled={busy}
          onPress={() => onReview(false)}
          className="border px-3 py-2"
          style={{ borderColor: item.state === "rejected" ? FIELD_COLORS.ink : FIELD_COLORS.rule }}
        >
          <Text className="text-[13px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
            인정 안 함
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`${item.species} 인정`}
          accessibilityState={{ selected: item.state === "accepted", disabled: busy }}
          disabled={busy}
          onPress={() => onReview(true)}
          className="ml-2 border px-3 py-2"
          style={{
            borderColor: FIELD_COLORS.teal,
            backgroundColor: item.state === "accepted" ? FIELD_COLORS.teal : "transparent",
          }}
        >
          <Text
            className="text-[13px]"
            style={{ color: item.state === "accepted" ? "#FFFFFF" : FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}
          >
            인정
          </Text>
        </TouchableOpacity>
      </View>
    ) : null}
  </View>
);

const DuelScreen = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { alert, confirm, toast } = useFieldNotice();
  const { detail, isLoading, missing, reload } = useDuel(typeof id === "string" ? id : null);
  const { cancelDuel, confirmDuel, reviewCatch } = useDuels();
  const [busy, setBusy] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Map<string, string>>(new Map());
  const now = useNow(detail?.phase === "open" ? 1_000 : 30_000);

  const photoKey = detail?.catches.map((item) => item.thumbnailPath ?? "").join("|") ?? "";
  useEffect(() => {
    const paths = detail?.catches.map((item) => item.thumbnailPath).filter((path): path is string => Boolean(path)) ?? [];
    if (!paths.length) return;
    let active = true;
    createSignedUserMediaUrls(paths)
      .then((urls) => active && setPhotos(urls))
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // 조과 사진 목록(photoKey)이 바뀔 때만 다시 서명한다.
  }, [photoKey]);

  const run = async (key: string, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try {
      await action();
      await reload();
    } finally {
      setBusy(null);
    }
  };

  const review = (item: DuelCatch, accept: boolean) =>
    run(`review:${item.id}`, async () => {
      if (!detail) return;
      const result = await reviewCatch(detail.id, item.id, accept);
      if (!result.ok) await alert({ eyebrow: "DUEL", title: "처리하지 못했어요", message: duelFailureMessage(result.reason) });
    });

  const cancel = async () => {
    if (!detail) return;
    const ok = await confirm({
      eyebrow: "DUEL",
      title: "대결을 취소할까요?",
      message: "아직 아무도 참가하지 않았어요. 취소하면 코드가 사라져요.",
      confirmLabel: "취소하기",
      cancelLabel: "닫기",
      destructive: true,
    });
    if (!ok) return;
    await run("cancel", async () => {
      const result = await cancelDuel(detail.id);
      if (result.ok) toast("대결을 취소했어요.");
    });
  };

  const settle = () =>
    run("confirm", async () => {
      if (!detail) return;
      const result = await confirmDuel(detail.id);
      if (!result.ok) {
        await alert({ eyebrow: "DUEL", title: "확정하지 못했어요", message: duelFailureMessage(result.reason) });
        return;
      }
      toast(result.settled ? "결과가 확정됐어요." : "확정했어요. 상대도 확정하면 결과가 나와요.");
    });

  const body = () => {
    if (isLoading && !detail) {
      return <ActivityIndicator className="mt-10" color={FIELD_COLORS.teal} />;
    }
    if (!detail || missing) {
      return (
        <Text lineBreakStrategyIOS="hangul-word" className="mt-10 px-5 text-center text-[14px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
          대결을 찾을 수 없어요.
        </Text>
      );
    }

    const settingsLine = [
      detail.target ? `목표 어종 ${detail.target.name}` : "전체 마릿수",
      duelRadiusLabel(detail.radiusM),
      formatDuelDuration(detail.durationMinutes),
    ].join(" · ");

    if (detail.phase === "open" || detail.phase === "canceled") {
      const left = detail.joinExpiresAt ? new Date(detail.joinExpiresAt).getTime() - now : 0;
      return (
        <>
          <View className="mx-5 mt-5 items-center border px-5 py-6" style={{ borderColor: FIELD_COLORS.ink, backgroundColor: FIELD_COLORS.cream }}>
            {detail.phase === "open" && detail.code ? (
              <>
                <Text className="text-[10px] tracking-[1.6px]" style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}>
                  SCAN TO JOIN
                </Text>
                <View className="mt-3 bg-white p-3">
                  <QRCode value={duelJoinUrl(detail.code)} size={200} />
                </View>
                <Text
                  selectable
                  accessibilityLabel={`대결 참가 코드 ${Array.from(detail.code).join(" ")}`}
                  className="mt-4"
                  style={{ color: FIELD_COLORS.ink, letterSpacing: 4, ...antonNumberStyle(40) }}
                >
                  {formatFriendCode(detail.code)}
                </Text>
                <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-center text-[13px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                  옆의 친구가 친구 → 대결에서 이 QR을 찍거나 코드를 넣으면 바로 시작해요.
                  {"\n"}
                  {left > 0 ? `${formatDuelRemaining(left)} 안에 참가해야 해요.` : "코드가 곧 만료돼요."}
                </Text>
              </>
            ) : (
              <Text lineBreakStrategyIOS="hangul-word" className="text-center text-[14px] leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                {detail.phase === "canceled" ? "취소됐거나 아무도 참가하지 않아 끝난 대결이에요." : "친구의 참가를 기다리고 있어요."}
              </Text>
            )}
          </View>
          <Text className="mx-5 mt-3 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
            {settingsLine}
          </Text>
          {detail.phase === "open" && detail.role === "challenger" ? (
            <View className="mx-5">
              <DuelButton label="대결 취소" variant="outline" disabled={busy != null} onPress={() => void cancel()} />
            </View>
          ) : null}
        </>
      );
    }

    const mine = detail.catches.filter((item) => item.mine);
    const theirs = detail.catches.filter((item) => !item.mine);
    const reviewable = detail.phase === "live" || detail.phase === "tallying";
    const remaining = detail.endsAt ? new Date(detail.endsAt).getTime() - now : 0;

    return (
      <>
        <View className="mx-5 mt-5">
          <Text className="text-[10px] tracking-[1.6px]" style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}>
            {detail.phase === "live" ? "LIVE" : detail.phase === "tallying" ? "TALLYING" : "FINAL"}
          </Text>
          <Text className="mt-1 text-[18px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
            {detail.phase === "live"
              ? `${formatDuelRemaining(remaining)} 남음`
              : detail.phase === "tallying"
                ? `집계 중 · ${detail.settleAfter ? formatSettleTime(detail.settleAfter) : ""} 자동 확정`
                : duelOutcomeLabel(detail.outcome)}
          </Text>
          <Text className="mt-1 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
            {settingsLine}
          </Text>
        </View>

        <Scoreboard detail={detail} />

        {detail.phase === "settled" ? (
          <View className="mx-5 mt-3 border px-4 py-4" style={{ borderColor: FIELD_COLORS.rule, backgroundColor: "#FFFFFF" }}>
            <Text className="text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
              {detail.myReward ? `앱이 주는 미끼 ${detail.myReward}개를 받았어요.` : "이번 대결은 기록만 남았어요."}
            </Text>
            {duelRewardNoteMessage(detail.myRewardNote) ? (
              <Text lineBreakStrategyIOS="hangul-word" className="mt-1 text-[13px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                {duelRewardNoteMessage(detail.myRewardNote)}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View className="mx-5">
          {detail.phase === "live" ? (
            <DuelButton label="현장에서 기록하기" icon="camera" onPress={() => router.push("/record")} />
          ) : null}
          {detail.phase === "tallying" ? (
            <>
              <DuelButton
                label={detail.myConfirmed ? "확정함 · 상대 확정 대기" : "결과 확정"}
                disabled={detail.myConfirmed || busy != null}
                onPress={() => void settle()}
              />
              <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-[13px] leading-5" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
                {duelConfirmLine(detail)}
              </Text>
              <Text lineBreakStrategyIOS="hangul-word" className="mt-1 text-[12px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                바다에서 못 올린 조과가 있으면 올린 뒤에 확정하세요. 둘 다 확정하지 않아도 끝나고 24시간 뒤에 자동으로 확정돼요.
              </Text>
            </>
          ) : null}
        </View>

        <DuelSection>
          <DuelSectionHeader title={`${detail.opponent?.name ?? "상대"}님의 조과`} label={`${theirs.length} CATCHES`} />
          {reviewable && theirs.some((item) => item.state === "waiting") ? (
            <Text lineBreakStrategyIOS="hangul-word" className="mt-1 text-[12px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
              사진을 보고 인정하면 점수가 돼요. 현장 인증 조과는 따로 인정하지 않아도 돼요.
            </Text>
          ) : null}
          {theirs.length === 0 ? (
            <Text lineBreakStrategyIOS="hangul-word" className="py-5 text-center text-[13px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
              아직 올린 조과가 없어요.
            </Text>
          ) : (
            theirs.map((item) => (
              <CatchRow
                key={item.id}
                item={item}
                photoUrl={item.thumbnailPath ? (photos.get(item.thumbnailPath) ?? null) : null}
                canReview={reviewable && item.state !== "auto" && item.state !== "off_target"}
                busy={busy != null}
                onReview={(accept) => void review(item, accept)}
                final={detail.phase === "settled"}
              />
            ))
          )}
        </DuelSection>

        <DuelSection>
          <DuelSectionHeader title="내 조과" label={`${mine.length} CATCHES`} />
          <Text lineBreakStrategyIOS="hangul-word" className="mt-1 text-[12px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
            앱 카메라로 대결 시간 안에, 장소 범위 안에서 찍은 조과만 보여요.
          </Text>
          {mine.length === 0 ? (
            <Text lineBreakStrategyIOS="hangul-word" className="py-5 text-center text-[13px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
              아직 올린 조과가 없어요.
            </Text>
          ) : (
            mine.map((item) => (
              <CatchRow
                key={item.id}
                item={item}
                photoUrl={item.thumbnailPath ? (photos.get(item.thumbnailPath) ?? null) : null}
                canReview={false}
                busy={false}
                onReview={() => undefined}
                final={detail.phase === "settled"}
              />
            ))
          )}
        </DuelSection>
      </>
    );
  };

  return (
    <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void reload()} tintColor={FIELD_COLORS.teal} />}
      >
        <DuelScreenHeader
          stamp="FISHING DUEL"
          title={detail?.opponent ? `${detail.opponent.name}님과 대결` : "대결"}
          fallbackHref="/duels"
        />
        {body()}
      </ScrollView>
      <StatusBarCover />
    </View>
  );
};

export default DuelScreen;
