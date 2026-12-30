import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import Share from "react-native-share";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ArchiveRule } from "@/components/design/ArchiveRule";
import { StatusBarCover } from "@/components/duels/DuelParts";
import { useAuth } from "@/src/contexts/AuthContext";
import { setPendingInvite } from "@/src/lib/pendingInvite";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { useFriends } from "@/src/hooks/useFriends";
import {
  FRIEND_CODE_LENGTH,
  formatFriendCode,
  friendFailureMessage,
  friendInviteMessage,
  isCompleteFriendCode,
  normalizeFriendCode,
  type FriendEntry,
} from "@/src/lib/friends";
import {
  FIELD_COLORS,
  antonNumberStyle,
  bodyExtraBoldFont,
  bodyFont,
  bodySemiBoldFont,
  displayFont,
  monoFont,
} from "@/src/theme/fieldJournal";

const SectionHeader = ({ title, label }: { title: string; label: string }) => (
  <View className="mb-1 flex-row items-end justify-between">
    <Text className="text-[22px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
      {title}
    </Text>
    <Text className="text-[10px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
      {label}
    </Text>
  </View>
);

/** 이름 첫 글자를 넣은 동그라미. 친구의 프로필 사진은 보여 주지 않는다(비공개 보관함). */
const Initial = ({ name }: { name: string }) => (
  <View
    className="h-10 w-10 items-center justify-center rounded-full"
    style={{ backgroundColor: FIELD_COLORS.photo }}
  >
    <Text className="text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
      {Array.from(name)[0] ?? "?"}
    </Text>
  </View>
);

const SmallButton = ({
  label,
  onPress,
  filled,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  filled?: boolean;
  disabled?: boolean;
  accessibilityLabel: string;
}) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    onPress={onPress}
    disabled={disabled}
    className="ml-2 border px-3 py-2"
    style={{
      borderColor: filled ? FIELD_COLORS.teal : FIELD_COLORS.rule,
      backgroundColor: filled ? FIELD_COLORS.teal : "transparent",
      opacity: disabled ? 0.5 : 1,
    }}
  >
    <Text className="text-[13px]" style={{ color: filled ? "#FFFFFF" : FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
      {label}
    </Text>
  </TouchableOpacity>
);

const FriendsScreen = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const { session } = useAuth();
  const { alert, confirm, choose, toast } = useFieldNotice();
  const { overview, isLoading, isUnavailable, refresh, requestFriend, respond, remove } = useFriends();
  const [codeInput, setCodeInput] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  // 초대 링크로 들어오면 코드가 채워진 채 열린다. 요청은 사람이 직접 누른다.
  useEffect(() => {
    if (typeof params.code === "string" && params.code) setCodeInput(normalizeFriendCode(params.code));
  }, [params.code]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (key: string, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  const sendRequest = () =>
    run("request", async () => {
      const result = await requestFriend(codeInput);
      if (!result.ok) {
        await alert({ eyebrow: "FRIENDS", title: "요청을 보내지 못했어요", message: friendFailureMessage(result.reason, result.name) });
        return;
      }
      setCodeInput("");
      toast(
        result.accepted
          ? `${result.name ?? "친구"}님과 친구가 됐어요.`
          : `${result.name ?? "친구"}님에게 요청을 보냈어요.`,
      );
    });

  const answer = (entry: FriendEntry, accept: boolean) =>
    run(`answer:${entry.id}`, async () => {
      const result = await respond(entry.id, accept);
      if (!result.ok) {
        await alert({ eyebrow: "FRIENDS", title: "처리하지 못했어요", message: friendFailureMessage(result.reason, entry.name) });
        return;
      }
      toast(accept ? `${entry.name}님과 친구가 됐어요.` : "요청을 거절했어요.");
    });

  const manageFriend = async (entry: FriendEntry) => {
    const choice = await choose({
      eyebrow: "FRIENDS",
      title: `${entry.name}님`,
      message: "친구를 끊으면 서로의 목록에서 사라져요. 차단하면 상대는 나에게 다시 요청할 수 없어요.",
      confirmLabel: "친구 끊기",
      secondaryLabel: "차단",
      secondaryDestructive: true,
      cancelLabel: "닫기",
      destructive: true,
    });
    if (choice === "cancel") return;
    await run(`manage:${entry.id}`, async () => {
      const result = await remove(entry.id, choice === "secondary");
      if (!result.ok) {
        await alert({ eyebrow: "FRIENDS", title: "처리하지 못했어요", message: friendFailureMessage(result.reason, entry.name) });
        return;
      }
      toast(choice === "secondary" ? `${entry.name}님을 차단했어요.` : `${entry.name}님과 친구를 끊었어요.`);
    });
  };

  const cancelRequest = (entry: FriendEntry) =>
    run(`cancel:${entry.id}`, async () => {
      const result = await remove(entry.id, false);
      if (result.ok) toast("보낸 요청을 취소했어요.");
    });

  const unblock = async (entry: FriendEntry) => {
    const ok = await confirm({
      eyebrow: "FRIENDS",
      title: `${entry.name}님 차단을 풀까요?`,
      message: "차단을 풀어도 친구로 돌아가지는 않아요. 다시 코드로 요청해야 해요.",
      confirmLabel: "차단 풀기",
      cancelLabel: "취소",
    });
    if (!ok) return;
    await run(`unblock:${entry.id}`, async () => {
      const result = await remove(entry.id, false);
      if (result.ok) toast("차단을 풀었어요.");
    });
  };

  const shareInvite = async () => {
    if (!overview.code) return;
    try {
      await Share.open({ title: "친구 초대", message: friendInviteMessage(overview.code), failOnCancel: false });
    } catch {
      // 공유 창을 닫은 것은 오류가 아니다.
    }
  };

  const header = (
    <View className="bg-white px-5 pb-5" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center justify-between">
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/profile"))}
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기"
          className="h-11 w-11 items-center justify-center border"
          style={{ borderColor: FIELD_COLORS.rule }}
        >
          <FontAwesome name="long-arrow-left" size={21} color={FIELD_COLORS.ink} />
        </TouchableOpacity>
        <Text className="text-[10px] tracking-[1.5px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
          FISHING MATES
        </Text>
      </View>
      <View className="mt-4">
        <ArchiveRule ticks />
      </View>
      <Text className="mt-6 text-[40px] leading-[48px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
        친구
      </Text>
      <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-[14px] leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
        같이 낚시 가는 사람과 코드로 친구를 맺어요. 친구에게는 내 이름만 보여요.
      </Text>
    </View>
  );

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
          setPendingInvite(isCompleteFriendCode(codeInput) ? { pathname: "/friends", code: codeInput } : null);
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

  const canRequest = isCompleteFriendCode(codeInput) && busy == null;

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
        {header}

        {!session ? (
          loginNotice("로그인하면 친구를 맺을 수 있어요.")
        ) : isUnavailable ? (
          notice("친구 기능을 준비하고 있어요.")
        ) : isLoading && !overview.code ? (
          <View className="mt-3 items-center bg-white py-12">
            <ActivityIndicator color={FIELD_COLORS.teal} />
          </View>
        ) : (
          <>
            {/* 내 코드 */}
            <View className="mx-5 mt-5 border px-5 py-5" style={{ borderColor: FIELD_COLORS.ink, backgroundColor: FIELD_COLORS.cream }}>
              <Text className="text-[10px] tracking-[1.6px]" style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}>
                MY CODE
              </Text>
              <Text
                selectable
                accessibilityLabel={`내 친구 코드 ${Array.from(overview.code ?? "").join(" ")}`}
                className="mt-1"
                style={{ color: FIELD_COLORS.ink, letterSpacing: 4, ...antonNumberStyle(40) }}
              >
                {formatFriendCode(overview.code)}
              </Text>
              <Text lineBreakStrategyIOS="hangul-word" className="mt-1 text-[12px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                이 코드를 친구에게 알려 주세요. 코드를 길게 누르면 복사할 수 있어요.
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="친구에게 초대 보내기"
                onPress={() => void shareInvite()}
                className="mt-4 flex-row items-center justify-center py-3.5"
                style={{ backgroundColor: FIELD_COLORS.teal }}
              >
                <FontAwesome name="share-alt" size={15} color="#FFFFFF" />
                <Text className="ml-2 text-[15px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>
                  초대 보내기
                </Text>
              </TouchableOpacity>
            </View>

            {/* 같이 낚시 대결 */}
            {overview.friends.length > 0 ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="같이 낚시 대결 열기"
                onPress={() => router.push("/duels")}
                className="mx-5 mt-3 flex-row items-center border px-5 py-4"
                style={{ borderColor: FIELD_COLORS.rule, backgroundColor: "#FFFFFF" }}
              >
                <FontAwesome name="flag" size={16} color={FIELD_COLORS.teal} />
                <View className="ml-3 min-w-0 flex-1">
                  <Text className="text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                    같이 낚시 대결
                  </Text>
                  <Text className="mt-0.5 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
                    옆에 있는 친구와 그 자리에서 대결을 열어요
                  </Text>
                </View>
                <FontAwesome name="angle-right" size={20} color={FIELD_COLORS.muted} />
              </TouchableOpacity>
            ) : null}

            {/* 코드로 추가 */}
            <View className="mt-5 bg-white px-5 pb-5 pt-5">
              <SectionHeader title="코드로 추가" label="ADD BY CODE" />
              <View className="mt-2 flex-row items-stretch">
                <TextInput
                  accessibilityLabel="친구 코드 입력"
                  value={formatFriendCode(codeInput)}
                  onChangeText={(text) => setCodeInput(normalizeFriendCode(text))}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={FRIEND_CODE_LENGTH + 1}
                  placeholder="ABC-DEF"
                  placeholderTextColor={FIELD_COLORS.rule}
                  returnKeyType="send"
                  onSubmitEditing={() => (canRequest ? void sendRequest() : undefined)}
                  className="flex-1 border bg-white px-4 py-3.5 text-[18px]"
                  style={{ borderColor: FIELD_COLORS.rule, color: FIELD_COLORS.ink, fontFamily: monoFont, letterSpacing: 2 }}
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="친구 요청 보내기"
                  accessibilityState={{ disabled: !canRequest, busy: busy === "request" }}
                  disabled={!canRequest}
                  onPress={() => void sendRequest()}
                  className="ml-2 items-center justify-center px-5"
                  style={{ backgroundColor: canRequest ? FIELD_COLORS.teal : FIELD_COLORS.locked }}
                >
                  {busy === "request" ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text className="text-[15px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>
                      요청
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* 받은 요청 */}
            {overview.incoming.length > 0 ? (
              <View className="mt-3 bg-white px-5 pb-2 pt-5">
                <SectionHeader title="받은 요청" label={`${String(overview.incoming.length).padStart(2, "0")} PENDING`} />
                {overview.incoming.map((entry) => (
                  <View key={entry.id} className="flex-row items-center border-b py-3.5" style={{ borderColor: FIELD_COLORS.rule }}>
                    <Initial name={entry.name} />
                    <Text numberOfLines={1} className="ml-3 flex-1 text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                      {entry.name}
                    </Text>
                    <SmallButton
                      label="거절"
                      accessibilityLabel={`${entry.name}님의 친구 요청 거절`}
                      disabled={busy != null}
                      onPress={() => void answer(entry, false)}
                    />
                    <SmallButton
                      label="수락"
                      filled
                      accessibilityLabel={`${entry.name}님의 친구 요청 수락`}
                      disabled={busy != null}
                      onPress={() => void answer(entry, true)}
                    />
                  </View>
                ))}
              </View>
            ) : null}

            {/* 친구 목록 */}
            <View className="mt-3 bg-white px-5 pb-2 pt-5">
              <SectionHeader title="내 친구" label={`${overview.friends.length} / ${overview.limit}`} />
              {overview.friends.length === 0 ? (
                <Text lineBreakStrategyIOS="hangul-word" className="py-6 text-center text-[13px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                  아직 친구가 없어요. 코드를 주고받아 첫 친구를 맺어 보세요.
                </Text>
              ) : (
                overview.friends.map((entry) => (
                  <View key={entry.id} className="flex-row items-center border-b py-3.5" style={{ borderColor: FIELD_COLORS.rule }}>
                    <Initial name={entry.name} />
                    <Text numberOfLines={1} className="ml-3 flex-1 text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                      {entry.name}
                    </Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`${entry.name}님 관리`}
                      onPress={() => void manageFriend(entry)}
                      className="h-10 w-10 items-center justify-center"
                    >
                      <FontAwesome name="ellipsis-h" size={18} color={FIELD_COLORS.muted} />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>

            {/* 보낸 요청 */}
            {overview.outgoing.length > 0 ? (
              <View className="mt-3 bg-white px-5 pb-2 pt-5">
                <SectionHeader title="보낸 요청" label="WAITING" />
                {overview.outgoing.map((entry) => (
                  <View key={entry.id} className="flex-row items-center border-b py-3.5" style={{ borderColor: FIELD_COLORS.rule }}>
                    <Initial name={entry.name} />
                    <View className="ml-3 min-w-0 flex-1">
                      <Text numberOfLines={1} className="text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                        {entry.name}
                      </Text>
                      <Text className="mt-0.5 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
                        수락을 기다리는 중
                      </Text>
                    </View>
                    <SmallButton
                      label="취소"
                      accessibilityLabel={`${entry.name}님에게 보낸 요청 취소`}
                      disabled={busy != null}
                      onPress={() => void cancelRequest(entry)}
                    />
                  </View>
                ))}
              </View>
            ) : null}

            {/* 차단한 사람 */}
            {overview.blocked.length > 0 ? (
              <View className="mt-3 bg-white px-5 pb-2 pt-5">
                <SectionHeader title="차단한 사람" label="BLOCKED" />
                {overview.blocked.map((entry) => (
                  <View key={entry.id} className="flex-row items-center border-b py-3.5" style={{ borderColor: FIELD_COLORS.rule }}>
                    <Initial name={entry.name} />
                    <Text numberOfLines={1} className="ml-3 flex-1 text-[15px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyExtraBoldFont }}>
                      {entry.name}
                    </Text>
                    <SmallButton
                      label="차단 풀기"
                      accessibilityLabel={`${entry.name}님 차단 풀기`}
                      disabled={busy != null}
                      onPress={() => void unblock(entry)}
                    />
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <StatusBarCover />
    </KeyboardAvoidingView>
  );
};

export default FriendsScreen;
