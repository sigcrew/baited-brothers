import { useState } from "react";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { File, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library/legacy";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBarCover } from "@/components/design/StatusBarCover";

import { ArchiveRule } from "@/components/design/ArchiveRule";
import { FieldDateLine } from "@/components/design/FieldDateLine";
import { stampFullDateTime, stampTime } from "@/src/lib/stampDate";
import { TripFormModal } from "@/components/trips/TripFormModal";
import { CatchEditModal } from "@/components/catches/CatchEditModal";
import { TripMiniMap } from "@/components/map/TripMiniMap";
import {
  useFishingTrips,
  type FishingTrip,
  type UpdateTripInput,
} from "@/src/hooks/useFishingTrips";
import { useUserCatches, type UserCatch } from "@/src/hooks/useUserCatches";
import { useFishes } from "@/src/hooks/useFishes";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
  bodySemiBoldFont,
  displayFont,
  monoFont,
} from "@/src/theme/fieldJournal";
import { trackAnalyticsEvent } from "@/src/lib/analytics";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { toUserMessage } from "@/src/lib/appErrors";
import { isTripOverdue } from "@/src/lib/tripSchedule";
import { chooseTripCompletion, supportsTripJournal } from "@/src/lib/tripCompletion";

const DEFAULT_COVER = require("@/assets/images/design/first-trip-cover-v1.png");
const TRIP_COVER_HEIGHT = 360;

const STATUS_LABEL: Record<FishingTrip["status"], string> = {
  planned: "출조 예정",
  done: "출조 완료",
  canceled: "출조 취소",
};

const actionColor = (status: FishingTrip["status"]) => {
  if (status === "planned") return FIELD_COLORS.orange;
  if (status === "canceled") return FIELD_COLORS.red;
  return FIELD_COLORS.teal;
};

const TripDetailScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const tripId = typeof params.id === "string" ? params.id : "";
  const [editVisible, setEditVisible] = useState(false);
  const [coverScrolledPast, setCoverScrolledPast] = useState(false);
  const [editingCatch, setEditingCatch] = useState<UserCatch | null>(null);
  const [isSavingCatch, setIsSavingCatch] = useState(false);
  const [savingPhotoCatchId, setSavingPhotoCatchId] = useState<string | null>(
    null,
  );
  const { alert, confirm, choose, toast } = useFieldNotice();
  const {
    trips,
    isLoading,
    isRefreshing,
    isSaving,
    refetch,
    updateTrip,
    markDone,
    cancelTrip,
    deleteTrip,
  } = useFishingTrips();
  const {
    catches,
    isLoading: catchesLoading,
    isRefreshing: catchesRefreshing,
    error: catchesError,
    refetch: refetchCatches,
    updateCatch,
    deleteCatch,
  } = useUserCatches(tripId || undefined);
  const { fishes } = useFishes(null, "core");
  const trip = trips.find((item) => item.id === tripId);

  const refresh = async () => {
    await Promise.all([refetch(), refetchCatches()]);
  };

  const runActionWithRetry = async (
    action: () => Promise<{ error: Error | null }>,
    onSuccess?: () => void,
    destructive = false,
  ) => {
    for (;;) {
      let actionError: Error | null;
      try {
        actionError = (await action()).error;
      } catch (error) {
        actionError = error instanceof Error ? error : new Error("요청을 처리하지 못했습니다.");
      }
      if (!actionError) {
        onSuccess?.();
        return;
      }

      const retry = await confirm({
        eyebrow: "FIELD LOG · RETRY",
        title: "처리하지 못했습니다",
        message: toUserMessage(actionError),
        confirmLabel: "다시 시도",
        cancelLabel: "닫기",
        destructive,
      });
      if (!retry) return;
    }
  };

  const confirmAction = async (
    title: string,
    message: string,
    confirmText: string,
    action: () => Promise<{ error: Error | null }>,
    onSuccess?: () => void,
    destructive = false,
  ) => {
    const confirmed = await confirm({
      eyebrow: destructive ? "FIELD LOG · CAUTION" : "FIELD LOG · UPDATE",
      title,
      message,
      confirmLabel: confirmText,
      cancelLabel: "아니오",
      destructive,
    });
    if (confirmed) await runActionWithRetry(action, onSuccess, destructive);
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: FIELD_COLORS.foam }}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={FIELD_COLORS.teal} />
      </View>
    );
  }

  if (!trip) {
    return (
      <View className="flex-1 items-center justify-center px-6" style={{ backgroundColor: FIELD_COLORS.foam }}>
        <Stack.Screen options={{ headerShown: false }} />
        <FontAwesome name="file-text-o" size={32} color={FIELD_COLORS.muted} />
        <Text className="mt-5 text-[26px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
          일지를 찾지 못했습니다
        </Text>
        <TouchableOpacity onPress={() => router.replace("/(tabs)/journal")} className="mt-6 px-6 py-3" style={{ backgroundColor: FIELD_COLORS.teal }}>
          <Text className="text-white" style={{ fontFamily: bodyExtraBoldFont }}>일지 목록으로</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const completeTrip = async () => {
    const mode = await chooseTripCompletion(
      { confirm, choose },
      trip,
      catchesLoading || Boolean(catchesError) || catches.length > 0,
    );
    if (mode) await runActionWithRetry(() => markDone(trip.id, mode));
  };

  const date = new Date(trip.scheduled_at);
  const month = String(date.getMonth() + 1);
  const day = String(date.getDate());
  const weekday = new Intl.DateTimeFormat("ko-KR", { weekday: "long" }).format(date);
  const fullDate = stampFullDateTime(date);
  const accent = actionColor(trip.status);
  // 예정일이 지난 예정 출조는 일지·홈과 같이 "예정일 지남"으로 보여 준다.
  const statusLabel =
    trip.status === "planned" && isTripOverdue(trip.scheduled_at)
      ? "예정일 지남"
      : STATUS_LABEL[trip.status];
  const coverSource = trip.cover_image_url ? { uri: trip.cover_image_url } : DEFAULT_COVER;

  const submitEdit = async (input: UpdateTripInput) => {
    const { error } = await updateTrip(trip.id, input);
    return error;
  };

  const saveCatchEdit = async (
    item: UserCatch,
    input: {
      sizeCm: number | null;
      memo: string | null;
      fishId: string | null;
      customSpeciesName: string | null;
    },
  ) => {
    setIsSavingCatch(true);
    try {
      const { error } = await updateCatch(item.id, input);
      if (!error) setEditingCatch(null);
      return error;
    } catch (error) {
      return error instanceof Error
        ? error
        : new Error("조과 저장에 실패했습니다.");
    } finally {
      setIsSavingCatch(false);
    }
  };

  const confirmCatchDelete = (item: UserCatch) =>
    void confirmAction(
      "조과 삭제",
      `${item.fish?.name_ko ?? item.fish?.name ?? item.custom_species_name ?? "이 조과"} 기록과 사진을 삭제할까요?`,
      "삭제",
      () => deleteCatch(item),
      undefined,
      true,
    );

  const saveCatchPhoto = async (item: UserCatch) => {
    if (!item.image_url) {
      await alert({ eyebrow: "CATCH PHOTO · NOTICE", title: "저장할 사진이 없습니다", message: "사진이 있는 조과만 사진 앱에 저장할 수 있습니다." });
      return;
    }

    setSavingPhotoCatchId(item.id);
    let downloadedPhoto: File | null = null;

    try {
      const isAvailable = await MediaLibrary.isAvailableAsync();
      if (!isAvailable) {
        throw new Error("이 기기에서는 사진 앱 저장을 사용할 수 없습니다.");
      }

      let permission = await MediaLibrary.getPermissionsAsync(true, ["photo"]);
      if (!permission.granted) {
        void trackAnalyticsEvent("permission_prompted", {
          permission_kind: "photo_add",
        });
        permission = await MediaLibrary.requestPermissionsAsync(true, ["photo"]);
        void trackAnalyticsEvent("permission_result", {
          permission_kind: "photo_add",
          granted: permission.granted,
          can_ask_again: permission.canAskAgain,
        });
      }
      if (!permission.granted) {
        void trackAnalyticsEvent("photo_library_save_failed", {
          failure_kind: "permission",
        });
        await alert({
          eyebrow: "CATCH PHOTO · PERMISSION",
          title: "사진 저장 권한이 필요합니다",
          message: "기기 설정에서 사진 추가 권한을 허용한 뒤 다시 시도해 주세요.",
        });
        return;
      }

      let localUri = item.image_url;
      if (!localUri.startsWith("file://")) {
        const destination = new File(
          Paths.cache,
          `catch-${item.id}-${Date.now()}.jpg`,
        );
        await File.downloadFileAsync(localUri, destination, {
          idempotent: true,
        });
        downloadedPhoto = destination;
        localUri = destination.uri;
      }

      await MediaLibrary.saveToLibraryAsync(localUri);
      void trackAnalyticsEvent("photo_library_save_succeeded");
      toast({ message: "조과 사진을 사진 앱에 저장했습니다.", tone: "success" });
    } catch (error) {
      void trackAnalyticsEvent("photo_library_save_failed", {
        failure_kind:
          error instanceof Error && error.message.includes("권한")
            ? "permission"
            : "save",
      });
      await alert({
        eyebrow: "CATCH PHOTO · SAVE ERROR",
        title: "사진 저장 실패",
        message: error instanceof Error
          ? error.message
          : "사진을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      });
    } finally {
      if (downloadedPhoto?.exists) downloadedPhoto.delete();
      setSavingPhotoCatchId(null);
    }
  };

  const goRecord = () =>
    router.push({
      pathname: "/record",
      params: { tripId: trip.id, tripName: trip.spot_name },
    });

  return (
    <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        accessibilityElementsHidden={Boolean(editVisible || editingCatch)}
        importantForAccessibility={
          editVisible || editingCatch ? "no-hide-descendants" : "auto"
        }
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(event) => {
          const past = event.nativeEvent.contentOffset.y >= TRIP_COVER_HEIGHT - insets.top;
          setCoverScrolledPast((current) => (current === past ? current : past));
        }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing || catchesRefreshing}
            onRefresh={refresh}
            tintColor={FIELD_COLORS.teal}
          />
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        <ImageBackground source={coverSource} resizeMode="cover" style={{ height: TRIP_COVER_HEIGHT, width: "100%" }}>
          <View className="flex-row items-center justify-between px-5" style={{ paddingTop: insets.top + 12 }}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="일지 목록으로 돌아가기"
              onPress={() => router.back()}
              className="h-11 w-11 items-center justify-center bg-black/55"
            >
              <FontAwesome name="long-arrow-left" size={22} color="#fff" />
            </TouchableOpacity>
            <View
              accessible
              accessibilityRole="text"
              accessibilityLabel={`상태: ${statusLabel}`}
              className="items-end"
            >
              <Text
                className="text-[9px] tracking-[1.6px] text-white"
                style={{
                  fontFamily: monoFont,
                  textShadowColor: "rgba(0,0,0,0.75)",
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 3,
                }}
              >
                STATUS
              </Text>
              <View className="mt-1 flex-row items-center">
                <Text
                  className="text-xs"
                  style={{
                    color: accent,
                    fontFamily: bodyExtraBoldFont,
                  }}
                >
                  {statusLabel}
                </Text>
              </View>
            </View>
          </View>
          <View className="absolute bottom-0 left-0 right-0 flex-row items-end justify-between bg-black/50 px-5 py-4">
            <Text className="text-[11px] tracking-[1.5px] text-white" style={{ fontFamily: monoFont }}>
              FIELD NOTE · {date.getFullYear()}.{String(date.getMonth() + 1).padStart(2, "0")}.{String(date.getDate()).padStart(2, "0")}
            </Text>
            <Text className="text-xs text-white" style={{ fontFamily: bodySemiBoldFont }}>
              {trip.cover_image_url ? "나의 커버" : "기본 커버"}
            </Text>
          </View>
        </ImageBackground>

        <View className="bg-white px-5 pb-6 pt-5">
          {/* 홈 히어로와 같은 날짜 줄. 숫자 글리프가 예전 Text(66pt)와 같은 크기가 되도록 77로 둔다. */}
          <FieldDateLine
            color={FIELD_COLORS.ink}
            numberSize={77}
            unitSize={29}
            weekdaySize={34}
            lineHeightRatio={1}
            style={{ marginTop: -6 }}
            parts={[
              { kind: "number", value: month },
              { kind: "unit", value: "월 " },
              { kind: "number", value: day },
              { kind: "unit", value: "일, " },
              { kind: "weekday", value: weekday },
            ]}
          />
          <Text className="mt-2 text-[30px] leading-[40px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
            {trip.spot_name}
          </Text>
          <Text className="mt-3 text-xs tracking-[0.6px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
            {fullDate}
          </Text>
          <View className="mt-5">
            <ArchiveRule ticks />
          </View>
          <Text lineBreakStrategyIOS="hangul-word" className="mt-5 text-sm leading-6" style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}>
            {trip.memo || "이 출조에 남겨둔 메모가 없습니다."}
          </Text>
          {supportsTripJournal(trip) && trip.status !== "canceled" ? (
            <View className="mt-3">
              {([["준비 메모", trip.preparation_note], ["돌아보기", trip.reflection_note], ["바람", trip.wind_note], ["물결", trip.wave_note]] as const)
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => (
                  <Text lineBreakStrategyIOS="hangul-word" key={label} className="mt-1 text-xs" style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}>{label} · {value}</Text>
                ))}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={trip.status === "planned" ? "준비 메모 편집" : "돌아보기 및 바다 상태 편집"}
                onPress={() => setEditVisible(true)}
                className="py-2"
              >
                <Text className="text-xs" style={{ color: FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}>
                  {trip.status === "planned" ? "준비 메모 편집" : "돌아보기 · 바람 · 물결 편집"}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {trip.reported_no_catch === true && !catchesLoading && !catchesError && catches.length === 0 ? (
            <View className="mt-3">
              <Text className="text-xs" style={{ color: FIELD_COLORS.teal, fontFamily: bodySemiBoldFont }}>조과 없음으로 완료</Text>
              {!trip.memo?.trim() ? (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="빈손의 기록을 위한 출조 메모 남기기" onPress={() => setEditVisible(true)} className="mt-1 py-2">
                  <Text className="text-xs" style={{ color: FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}>출조 메모 남기기</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
          {trip.spot_lat != null && trip.spot_lng != null ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`${trip.spot_name} 지도에서 보기`}
              activeOpacity={0.86}
              onPress={() => router.push({
                pathname: "/(tabs)/map",
                params: { focusId: `trip:${trip.id}` },
              })}
              className="mt-6 border"
              style={{ borderColor: FIELD_COLORS.ink }}
            >
              <TripMiniMap
                latitude={Number(trip.spot_lat)}
                longitude={Number(trip.spot_lng)}
                name={trip.spot_name}
              />
              <View className="flex-row items-center justify-between border-t px-4 py-3" style={{ borderColor: FIELD_COLORS.ink }}>
                <View>
                  <Text className="text-[9px] tracking-[1.2px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
                    TRIP LOCATION
                  </Text>
                  <Text className="mt-1 text-sm" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                    {trip.spot_name}
                  </Text>
                </View>
                <View className="flex-row items-center">
                  <Text className="mr-2 text-xs" style={{ color: FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}>
                    지도에서 보기
                  </Text>
                  <FontAwesome name="long-arrow-right" size={16} color={FIELD_COLORS.orange} />
                </View>
              </View>
            </TouchableOpacity>
          ) : null}
        </View>

        <View className="px-5 pt-6">
          <View className="flex-row items-end justify-between">
            <Text className="text-xl" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>출조 관리</Text>
            <Text className="text-[10px] tracking-[1.3px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>MANAGE NOTE</Text>
          </View>
          <View className="mt-3 flex-row border-y" style={{ borderColor: FIELD_COLORS.rule }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="출조 수정" onPress={() => setEditVisible(true)} disabled={isSaving} className="flex-1 items-center border-r py-4" style={{ borderColor: FIELD_COLORS.rule }}>
              <FontAwesome name="pencil" size={18} color={FIELD_COLORS.ink} />
              <Text className="mt-2 text-sm" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>수정</Text>
            </TouchableOpacity>
            {trip.status === "planned" ? (
              <>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="출조 완료"
                  onPress={() => void completeTrip()}
                  disabled={isSaving}
                  className="flex-1 items-center border-r py-4"
                  style={{ borderColor: FIELD_COLORS.rule }}
                >
                  <FontAwesome name="check" size={18} color={FIELD_COLORS.teal} />
                  <Text className="mt-2 text-sm" style={{ color: FIELD_COLORS.teal, fontFamily: bodySemiBoldFont }}>완료</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="출조 취소"
                  onPress={() => void confirmAction("출조 취소", `${trip.spot_name} 출조를 취소할까요?`, "취소하기", () => cancelTrip(trip.id), undefined, true)}
                  disabled={isSaving}
                  className="flex-1 items-center border-r py-4"
                  style={{ borderColor: FIELD_COLORS.rule }}
                >
                  <FontAwesome name="ban" size={18} color={FIELD_COLORS.red} />
                  <Text className="mt-2 text-sm" style={{ color: FIELD_COLORS.red, fontFamily: bodySemiBoldFont }}>취소</Text>
                </TouchableOpacity>
              </>
            ) : null}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="출조 삭제"
              onPress={() => void confirmAction("출조 삭제", `${trip.spot_name} 일지를 삭제할까요? 연결된 조과 기록은 보존됩니다.`, "삭제", () => deleteTrip(trip.id), () => router.replace("/(tabs)/journal"), true)}
              disabled={isSaving}
              className="flex-1 items-center py-4"
            >
              <FontAwesome name="trash-o" size={18} color={FIELD_COLORS.muted} />
              <Text className="mt-2 text-sm" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>삭제</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${trip.spot_name} 현장 조과 기록`}
            onPress={goRecord}
            className="mt-6 flex-row items-center px-5 py-5"
            style={{ backgroundColor: FIELD_COLORS.teal }}
          >
            <FontAwesome name="camera" size={24} color="#fff" />
            <Text className="ml-4 flex-1 text-lg text-white" style={{ fontFamily: bodyExtraBoldFont }}>이 출조에 조과 기록하기</Text>
            <FontAwesome name="long-arrow-right" size={24} color="#fff" />
          </TouchableOpacity>

          <View className="mt-8 flex-row items-end justify-between">
            <Text className="text-xl" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>현장 기록</Text>
            <Text className="text-[10px] tracking-[1.3px]" style={{ color: accent, fontFamily: monoFont }}>CATCHES {catches.length}</Text>
          </View>
          <View className="mt-3 border-t" style={{ borderColor: FIELD_COLORS.rule }}>
            {catchesLoading ? (
              <View className="h-36 items-center justify-center"><ActivityIndicator color={FIELD_COLORS.teal} /></View>
            ) : catches.length ? (
              catches.map((item, index) => {
                const caughtDate = new Date(item.caught_at);
                return (
                  <View
                    key={item.id}
                    className="border-b py-4"
                    style={{ borderColor: FIELD_COLORS.rule }}
                  >
                    <View className="flex-row">
                      {item.thumbnail_url ?? item.image_url ? (
                        <Image
                          source={{ uri: item.thumbnail_url ?? item.image_url! }}
                          resizeMode="cover"
                          style={{ width: 112, height: 112 }}
                        />
                      ) : (
                        <View
                          className="h-28 w-28 items-center justify-center"
                          style={{ backgroundColor: FIELD_COLORS.locked }}
                        >
                          <FontAwesome
                            name="image"
                            size={24}
                            color={FIELD_COLORS.muted}
                          />
                        </View>
                      )}
                      <View className="min-w-0 flex-1 justify-center pl-4">
                        <Text
                          className="text-[11px] tracking-[1px]"
                          style={{
                            color: FIELD_COLORS.muted,
                            fontFamily: monoFont,
                          }}
                        >
                          #{String(index + 1).padStart(2, "0")} ·{" "}
                          {stampTime(caughtDate)}
                        </Text>
                        <Text
                          className="mt-2 text-xl"
                          style={{
                            color: FIELD_COLORS.ink,
                            fontFamily: bodyExtraBoldFont,
                          }}
                        >
                          {item.fish?.name_ko ??
                            item.fish?.name ??
                            item.custom_species_name ??
                            "어종 미확인"}
                        </Text>
                        <Text lineBreakStrategyIOS="hangul-word"
                          className="mt-2 text-sm"
                          style={{
                            color: FIELD_COLORS.ink,
                            fontFamily: bodyFont,
                          }}
                        >
                          {item.size_cm
                            ? `${item.size_cm} cm`
                            : "크기 미기록"}
                        </Text>
                      </View>
                    </View>

                    {item.memo ? (
                      <View
                        className="mt-4 border-t pt-3"
                        style={{ borderColor: FIELD_COLORS.rule }}
                      >
                        <Text
                          className="text-[10px] tracking-[1.2px]"
                          style={{
                            color: FIELD_COLORS.teal,
                            fontFamily: monoFont,
                          }}
                        >
                          FIELD NOTE
                        </Text>
                        <Text lineBreakStrategyIOS="hangul-word"
                          className="mt-2 text-sm leading-5"
                          style={{
                            color: FIELD_COLORS.muted,
                            fontFamily: bodyFont,
                          }}
                        >
                          {item.memo}
                        </Text>
                      </View>
                    ) : null}
                    <View className="mt-3 flex-row items-center justify-between">
                      {item.image_url && Platform.OS !== "web" ? (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`${item.fish?.name_ko ?? item.fish?.name ?? "조과"} 사진을 사진 앱에 저장`}
                          onPress={() => void saveCatchPhoto(item)}
                          disabled={savingPhotoCatchId !== null}
                          className="flex-row items-center px-3 py-2"
                          style={{
                            opacity:
                              savingPhotoCatchId !== null &&
                              savingPhotoCatchId !== item.id
                                ? 0.45
                                : 1,
                          }}
                        >
                          {savingPhotoCatchId === item.id ? (
                            <ActivityIndicator
                              size="small"
                              color={FIELD_COLORS.teal}
                            />
                          ) : (
                            <FontAwesome
                              name="download"
                              size={16}
                              color={FIELD_COLORS.teal}
                            />
                          )}
                          <Text
                            className="ml-2 text-xs"
                            style={{
                              color: FIELD_COLORS.teal,
                              fontFamily: bodySemiBoldFont,
                            }}
                          >
                            {savingPhotoCatchId === item.id
                              ? "저장 중"
                              : "사진 저장"}
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <View />
                      )}
                      <View className="flex-row">
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`${item.fish?.name_ko ?? item.fish?.name ?? item.custom_species_name ?? "조과"} 기록 수정`}
                          onPress={() => setEditingCatch(item)}
                          className="px-3 py-2"
                        >
                          <Text
                            className="text-xs"
                            style={{ color: FIELD_COLORS.teal, fontFamily: bodySemiBoldFont }}
                          >
                            수정
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`${item.fish?.name_ko ?? item.fish?.name ?? item.custom_species_name ?? "조과"} 기록 삭제`}
                          onPress={() => confirmCatchDelete(item)}
                          className="ml-2 px-3 py-2"
                        >
                          <Text
                            className="text-xs"
                            style={{ color: FIELD_COLORS.red, fontFamily: bodySemiBoldFont }}
                          >
                            삭제
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              <View className="items-center border-b px-6 py-12" style={{ borderColor: FIELD_COLORS.rule }}>
                <FontAwesome name="camera" size={28} color={FIELD_COLORS.muted} />
                <Text className="mt-4 text-lg" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>아직 현장 기록이 없습니다</Text>
                <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-center text-sm leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                  이 출조에서 잡은 물고기를 촬영하면{`\n`}사진과 조과가 시간순으로 쌓입니다.
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
      {/* 커버 사진이 시계 밑을 지나간 뒤에만 가린다. 그 전에는 사진이 화면 끝까지 보여야 한다. */}
      {coverScrolledPast ? <StatusBarCover /> : null}

      <TripFormModal
        visible={editVisible}
        trip={trip}
        isSaving={isSaving}
        onClose={() => setEditVisible(false)}
        onSubmit={submitEdit}
      />
      <CatchEditModal
        item={editingCatch}
        fishes={fishes}
        isSaving={isSavingCatch}
        onClose={() => setEditingCatch(null)}
        onSave={saveCatchEdit}
      />
    </View>
  );
};

export default TripDetailScreen;
