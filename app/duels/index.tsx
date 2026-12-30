import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  DuelButton,
  DuelChip,
  DuelScreenHeader,
  DuelSection,
  DuelSectionHeader,
  StatusBarCover,
} from "@/components/duels/DuelParts";
import { useAuth } from "@/src/contexts/AuthContext";
import { setPendingInvite } from "@/src/lib/pendingInvite";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { useDuels } from "@/src/hooks/useDuels";
import { useFishes } from "@/src/hooks/useFishes";
import {
  DUEL_CODE_LENGTH,
  DUEL_DURATION_OPTIONS,
  DUEL_RADIUS_OPTIONS,
  duelFailureMessage,
  duelOutcomeLabel,
  formatDuelDuration,
  formatDuelRemaining,
  isCompleteDuelCode,
  normalizeDuelCode,
  type DuelSummary,
} from "@/src/lib/duels";
import { formatFriendCode } from "@/src/lib/friends";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
  bodySemiBoldFont,
  monoFont,
} from "@/src/theme/fieldJournal";

const RULES_MESSAGE =
  "앱 카메라로 대결 시간 안에 찍은 조과만 세요. 현장 인증 조과는 바로 점수가 되고, 나머지는 상대가 사진을 보고 인정해야 점수가 돼요.\n\n" +
  "이기면 미끼 25개, 비기면 10개, 지면 5개를 앱이 줘요. 본인 점수에 현장 인증 조과가 있어야 하고, 주 3회·같은 친구와는 주 1회까지예요. 서로 미끼를 주고받지는 않아요.";

const duelStatusLine = (duel: DuelSummary, now: number) => {
  switch (duel.phase) {
    case "open":
      return "친구의 참가를 기다리는 중";
    case "live":
      return duel.endsAt ? `진행 중 · ${formatDuelRemaining(new Date(duel.endsAt).getTime() - now)} 남음` : "진행 중";
    case "tallying":
      return duel.myConfirmed ? "집계 중 · 상대 확정 대기" : "집계 중 · 결과 확정 필요";
    case "settled":
      return `${duelOutcomeLabel(duel.outcome)}${duel.myReward ? ` · 미끼 ${duel.myReward}` : ""}`;
    default:
      return "";
  }
};

const DuelsScreen = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const { session } = useAuth();
  const { alert, confirm } = useFieldNotice();
  const { duels, isLoading, isUnavailable, refresh, openDuel, joinDuel } = useDuels();
  const { fishes } = useFishes();

  const [codeInput, setCodeInput] = useState("");
  const [busy, setBusy] = useState<"open" | "join" | null>(null);
  const [minutes, setMinutes] = useState<number>(180);
  const [radiusM, setRadiusM] = useState<number>(3000);
  const [targetMode, setTargetMode] = useState<"all" | "species">("all");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [speciesQuery, setSpeciesQuery] = useState("");

  // 초대 링크·QR(/open?duel=코드)로 들어오면 코드가 채워진 채 열린다. 참가는 사람이 직접 누른다.
  useEffect(() => {
    if (typeof params.code === "string" && params.code) setCodeInput(normalizeDuelCode(params.code));
  }, [params.code]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const now = Date.now();
  const target = fishes.find((fish) => fish.id === targetId) ?? null;
  const speciesMatches = useMemo(() => {
    const query = speciesQuery.trim();
    const list = query
      ? fishes.filter((fish) => (fish.name_ko ?? fish.name).includes(query) || fish.name.toLowerCase().includes(query.toLowerCase()))
      : fishes;
    return list.slice(0, 12);
  }, [fishes, speciesQuery]);

  const run = async (key: "open" | "join", action: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  const handleBusy = async (id: string | null) => {
    if (!id) return;
    const go = await confirm({
      eyebrow: "DUEL",
      title: "진행 중인 대결이 있어요",
      message: "대결은 한 번에 하나만 할 수 있어요. 진행 중인 대결을 볼까요?",
      confirmLabel: "대결 보기",
      cancelLabel: "닫기",
    });
    if (go) router.push({ pathname: "/duels/[id]", params: { id } });
  };

  const join = (code: string) =>
    run("join", async () => {
      const result = await joinDuel(code);
      if (!result.ok) {
        if (result.reason === "busy") return handleBusy(result.id);
        await alert({ eyebrow: "DUEL", title: "참가하지 못했어요", message: duelFailureMessage(result.reason, result.name) });
        return;
      }
      setCodeInput("");
      if (result.id) router.push({ pathname: "/duels/[id]", params: { id: result.id } });
    });

  const open = async () => {
    if (targetMode === "species" && !targetId) {
      await alert({ eyebrow: "DUEL", title: "목표 어종을 골라 주세요", message: "목표 어종 대결은 그 어종만 점수가 돼요." });
      return;
    }
    const summary = [
      targetMode === "species" && target ? `목표 어종 ${target.name_ko ?? target.name}` : "전체 마릿수",
      DUEL_RADIUS_OPTIONS.find((option) => option.value === radiusM)?.detail ?? "",
      formatDuelDuration(minutes),
    ].join(" · ");
    const ok = await confirm({
      eyebrow: "DUEL · RULES",
      title: "대결을 열까요?",
      message: `${summary}\n\n${RULES_MESSAGE}\n\n지금 위치가 시작 지점이 돼요. 옆의 친구가 15분 안에 코드를 넣으면 바로 시작해요.`,
      confirmLabel: "대결 열기",
      cancelLabel: "취소",
    });
    if (!ok) return;
    await run("open", async () => {
      const result = await openDuel({ minutes, radiusM, targetFishId: targetMode === "species" ? targetId : null });
      if (!result.ok) {
        if (result.reason === "busy") return handleBusy(result.id);
        await alert({ eyebrow: "DUEL", title: "대결을 열지 못했어요", message: duelFailureMessage(result.reason) });
        return;
      }
      if (result.id) router.push({ pathname: "/duels/[id]", params: { id: result.id } });
    });
  };

  const canJoin = isCompleteDuelCode(codeInput) && busy == null;

  const loginNotice = (message: string) => (
    <View className="mt-3 items-center bg-white px-5 py-12">
      <Text lineBreakStrategyIOS="hangul-word" className="text-center text-[14px] leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
        {message}
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="로그인하기"
        onPress={() => {
          // 초대 코드로 들어왔으면 로그인 뒤 이 화면으로 코드와 함께 돌아온다.
          setPendingInvite(isCompleteDuelCode(codeInput) ? { pathname: "/duels", code: codeInput } : null);
          router.push("/(auth)/login");
        }}
        className="mt-5 min-h-[48px] items-center justify-center px-8"
        style={{ backgroundColor: FIELD_COLORS.teal }}
      >
        <Text className="text-[15px] text-white" style={{ fontFamily: bodySemiBoldFont }}>로그인하기</Text>
      </TouchableOpacity>
    </View>
  );

  const notice = (message: string) => (
    <View className="mt-3 items-center bg-white px-5 py-12">
      <Text lineBreakStrategyIOS="hangul-word" className="text-center text-[14px] leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
        {message}
      </Text>
    </View>
  );

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ backgroundColor: FIELD_COLORS.foam }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <DuelScreenHeader
          stamp="FISHING DUEL"
          title="같이 낚시 대결"
          description="같은 바닷가에 나온 친구와 그 자리에서 대결을 열어, 정한 시간 동안 누가 더 많이 잡는지 겨뤄요."
          fallbackHref="/friends"
        />

        {!session ? (
          loginNotice("로그인하면 친구와 대결할 수 있어요.")
        ) : isUnavailable ? (
          notice("대결 기능을 준비하고 있어요.")
        ) : (
          <>
            {/* 코드로 참가 */}
            <DuelSection>
              <DuelSectionHeader title="코드로 참가" label="JOIN" />
              <Text lineBreakStrategyIOS="hangul-word" className="mt-1 text-[12px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                옆의 친구가 연 대결의 QR을 찍거나 코드를 넣어요. 서로 {"500m"} 안에 있어야 해요.
              </Text>
              <View className="mt-3 flex-row items-stretch">
                <TextInput
                  accessibilityLabel="대결 참가 코드 입력"
                  value={formatFriendCode(codeInput)}
                  onChangeText={(text) => setCodeInput(normalizeDuelCode(text))}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={DUEL_CODE_LENGTH + 1}
                  placeholder="ABC-DEF"
                  placeholderTextColor={FIELD_COLORS.rule}
                  returnKeyType="go"
                  onSubmitEditing={() => (canJoin ? void join(codeInput) : undefined)}
                  className="flex-1 border bg-white px-4 py-3.5 text-[18px]"
                  style={{ borderColor: FIELD_COLORS.rule, color: FIELD_COLORS.ink, fontFamily: monoFont, letterSpacing: 2 }}
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="대결 참가"
                  accessibilityState={{ disabled: !canJoin, busy: busy === "join" }}
                  disabled={!canJoin}
                  onPress={() => void join(codeInput)}
                  className="ml-2 items-center justify-center px-5"
                  style={{ backgroundColor: canJoin ? FIELD_COLORS.teal : FIELD_COLORS.locked }}
                >
                  {busy === "join" ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text className="text-[15px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>
                      참가
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
              <DuelButton
                label="QR 찍어서 참가"
                icon="qrcode"
                variant="outline"
                disabled={busy != null}
                onPress={() => router.push("/duels/scan")}
              />
            </DuelSection>

            {/* 대결 열기 */}
            <DuelSection>
              <DuelSectionHeader title="대결 열기" label="OPEN" />
              <Text className="mb-2 mt-3 text-[13px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
                종목
              </Text>
              <View className="flex-row flex-wrap">
                <DuelChip label="전체 마릿수" selected={targetMode === "all"} onPress={() => setTargetMode("all")} />
                <DuelChip
                  label={target ? `목표 어종 · ${target.name_ko ?? target.name}` : "목표 어종"}
                  selected={targetMode === "species"}
                  onPress={() => setTargetMode("species")}
                />
              </View>
              {targetMode === "species" ? (
                <View className="mt-1 border p-3" style={{ borderColor: FIELD_COLORS.rule }}>
                  <TextInput
                    accessibilityLabel="목표 어종 찾기"
                    value={speciesQuery}
                    onChangeText={setSpeciesQuery}
                    placeholder="어종 이름 찾기"
                    placeholderTextColor={FIELD_COLORS.muted}
                    className="border-b pb-2 text-[15px]"
                    style={{ borderColor: FIELD_COLORS.rule, color: FIELD_COLORS.ink, fontFamily: bodyFont }}
                  />
                  <View className="mt-2 flex-row flex-wrap">
                    {speciesMatches.map((fish) => (
                      <DuelChip
                        key={fish.id}
                        label={fish.name_ko ?? fish.name}
                        selected={fish.id === targetId}
                        onPress={() => setTargetId(fish.id)}
                      />
                    ))}
                  </View>
                  <Text lineBreakStrategyIOS="hangul-word" className="text-[11px] leading-4" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                    목표 어종이 아닌 조과는 점수에 들어가지 않아요.
                  </Text>
                </View>
              ) : null}

              <Text className="mb-2 mt-4 text-[13px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
                장소
              </Text>
              <View className="flex-row flex-wrap">
                {DUEL_RADIUS_OPTIONS.map((option) => (
                  <DuelChip
                    key={option.value}
                    label={option.label}
                    detail={option.detail}
                    selected={radiusM === option.value}
                    onPress={() => setRadiusM(option.value)}
                  />
                ))}
              </View>

              <Text className="mb-2 mt-4 text-[13px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
                길이
              </Text>
              <View className="flex-row flex-wrap">
                {DUEL_DURATION_OPTIONS.map((option) => (
                  <DuelChip
                    key={option}
                    label={formatDuelDuration(option)}
                    selected={minutes === option}
                    onPress={() => setMinutes(option)}
                  />
                ))}
              </View>

              <DuelButton
                label={busy === "open" ? "위치를 확인하는 중…" : "대결 열기"}
                icon="flag"
                disabled={busy != null}
                onPress={() => void open()}
              />
            </DuelSection>

            {/* 내 대결 */}
            <DuelSection>
              <DuelSectionHeader title="내 대결" label={`${duels.length} DUELS`} />
              {isLoading && duels.length === 0 ? (
                <ActivityIndicator className="py-6" color={FIELD_COLORS.teal} />
              ) : duels.length === 0 ? (
                <Text lineBreakStrategyIOS="hangul-word" className="py-6 text-center text-[13px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                  아직 대결이 없어요. 친구와 같이 낚시하러 가면 대결을 열어 보세요.
                </Text>
              ) : (
                duels.map((duel) => (
                  <TouchableOpacity
                    key={duel.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${duel.opponent?.name ?? "참가 대기"} 대결 보기`}
                    onPress={() => router.push({ pathname: "/duels/[id]", params: { id: duel.id } })}
                    className="flex-row items-center border-b py-3.5"
                    style={{ borderColor: FIELD_COLORS.rule }}
                  >
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className="text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                        {duel.opponent ? `${duel.opponent.name}님과` : "참가 대기"}
                        {duel.target ? ` · ${duel.target.name}` : ""}
                      </Text>
                      <Text className="mt-0.5 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
                        {duelStatusLine(duel, now)}
                      </Text>
                    </View>
                    {duel.myScore != null ? (
                      <Text className="ml-3 text-[18px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                        {duel.myScore} : {duel.opponentScore ?? 0}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                ))
              )}
            </DuelSection>
          </>
        )}
      </ScrollView>
      <StatusBarCover />
    </KeyboardAvoidingView>
  );
};

export default DuelsScreen;
