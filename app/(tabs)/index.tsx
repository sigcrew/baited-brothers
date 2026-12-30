import { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  ImageBackground,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
} from "react-native";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { takePendingInvite } from "@/src/lib/pendingInvite";
import {
  useFishingTrips,
  type UpdateTripInput,
} from "@/src/hooks/useFishingTrips";
import { useUserCatches } from "@/src/hooks/useUserCatches";
import { useFishes } from "@/src/hooks/useFishes";
import { ActiveDuelBanner } from "@/components/duels/ActiveDuelBanner";
import { HERO_FALLBACK_TITLE, HERO_GUEST_SUBTITLE, pickSeasonalSpecies } from "@/src/lib/homeHero";
import { FieldDateLine } from "@/components/design/FieldDateLine";
import { stampShortDateTime } from "@/src/lib/stampDate";
import { useImageContrast } from "@/src/hooks/useImageContrast";
import { useAuth } from "@/src/contexts/AuthContext";
import { trackAnalyticsEvent } from "@/src/lib/analytics";
import {
  listPendingCatches,
  removePendingCatch,
  subscribePendingCatchQueue,
  type PendingCatchJob,
} from "@/src/lib/pendingCatchQueue";
import { ArchiveTabHeader } from "@/components/design/ArchiveTabHeader";
import { TripCoverActionSheet } from "@/components/trips/TripCoverActionSheet";
import { TripFormModal } from "@/components/trips/TripFormModal";
import { TAB_BAR_HEIGHT } from "@/src/theme/tabBar";
import { ClosedSeasonBanner } from "@/components/home/ClosedSeasonBanner";
import { useRegulationSummary } from "@/src/hooks/useFishRegulations";
import { yearReviewWindow } from "@/src/lib/yearStats";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { chooseTripCompletion } from "@/src/lib/tripCompletion";
import { formatCountdown, pickNextTrip, tripCountdown } from "@/src/lib/tripSchedule";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodySemiBoldFont,
  displayFont,
  monoFont,
} from "@/src/theme/fieldJournal";

const DEFAULT_HERO_IMAGE = require("@/assets/images/design/first-trip-cover-v1.png");
/** 히어로 타이포 기준 폭 (큰 기기에서 현재 룩이 맞는 너비) */
const HERO_TYPE_BASE_WIDTH = 430;
const HERO_HORIZONTAL_PADDING = 40; // px-5 * 2. 머리글·아래 목록과 같은 왼쪽 선

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Anton 숫자는 RN Text ascent 클리핑이 있어 SVG + 상단 여유로 그림 */
const pendingCatchStatusLabel = (pending: PendingCatchJob) => {
  if (pending.status === "needs_confirmation") return "어종 확인 필요";
  if (pending.status === "pending_upload" || pending.status === "uploading") {
    return "업로드 대기";
  }
  if (pending.status === "failed_retryable") return "다시 시도 필요";
  if (pending.status === "failed_terminal") return "자동 재시도 중단 · 직접 이어가기";
  if (pending.status === "analyzing") return "AI 분석 중";
  return "AI 분석 대기";
};

const HomeScreen = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // 히어로는 첫 화면의 절반 남짓만 쓰고, 그 아래에 할 일이 바로 보이게 한다.
  // "현장에서 기록하기"는 히어로 안 아래쪽에 있어 늘 첫 화면에 보인다.
  const heroHeight = clamp(
    (windowHeight - insets.top - (TAB_BAR_HEIGHT + insets.bottom)) * 0.62,
    400,
    520,
  );
  const heroTypeScale = clamp(
    (windowWidth - HERO_HORIZONTAL_PADDING) / (HERO_TYPE_BASE_WIDTH - HERO_HORIZONTAL_PADDING),
    0.72,
    1,
  );
  const heroDateNumberSize = Math.round(82 * heroTypeScale);
  const heroDateUnitSize = Math.round(39 * heroTypeScale);
  const heroDateWeekdaySize = Math.round(47 * heroTypeScale);
  const heroTitleSize = Math.round(44 * heroTypeScale);
  const heroTitleLineHeight = Math.round(54 * heroTypeScale);
  const heroSpotSize = Math.round(25 * heroTypeScale);
  const heroSpotLineHeight = Math.round(34 * heroTypeScale);
  const [addVisible, setAddVisible] = useState(false);
  const [coverActionsVisible, setCoverActionsVisible] = useState(false);
  const [pendingCatches, setPendingCatches] = useState<PendingCatchJob[]>([]);
  const { alert, confirm, choose } = useFieldNotice();
  const { session } = useAuth();
  const {
    trips,
    plannedTrips,
    recentDoneTrips,
    isLoading,
    isRefreshing,
    isSaving,
    error,
    isLoggedIn,
    refetch,
    createTrip,
    updateTripCover,
    removeTripCover,
    markDone,
  } = useFishingTrips({ syncReminders: true });
  const { catches, isLoading: catchesLoading, error: catchesError } = useUserCatches();
  const regulationSummary = useRegulationSummary();
  const yearReview = yearReviewWindow();
  const { fishes: catalogFishes } = useFishes();
  const heroSeason = pickSeasonalSpecies(catalogFishes);

  const refreshPendingCatches = useCallback(async () => {
    const userId = session?.user.id;
    if (!userId) {
      setPendingCatches([]);
      return;
    }
    setPendingCatches(await listPendingCatches(userId));
  }, [session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      void refreshPendingCatches();
    }, [refreshPendingCatches]),
  );

  // 초대 링크로 들어와 로그인한 사람은 로그인 뒤 홈으로 오므로, 여기서 초대 화면으로 다시 보낸다.
  const signedInUserId = session?.user.id;
  useFocusEffect(
    useCallback(() => {
      if (!signedInUserId) return;
      const invite = takePendingInvite();
      if (invite) router.push({ pathname: invite.pathname, params: { code: invite.code } });
    }, [router, signedInUserId]),
  );

  useFocusEffect(
    useCallback(() => {
      const unsubscribe = subscribePendingCatchQueue(() => {
        void refreshPendingCatches();
      });
      return unsubscribe;
    }, [refreshPendingCatches]),
  );

  const handleCreate = async (input: UpdateTripInput) => {
    const { error: createError } = await createTrip(input);
    return createError;
  };

  // 오늘 이후 예정 출조가 우선. 전부 지났으면 가장 최근 것을 보여 주고 정리를 유도한다.
  const nextTripPick = pickNextTrip(plannedTrips);
  const nextTrip = nextTripPick?.trip;
  const nextTripCountdown = nextTrip ? tripCountdown(nextTrip.scheduled_at) : null;
  const nextTripOverdue = nextTripCountdown?.kind === "overdue";
  // 히어로는 앞으로 갈 출조만 보여 준다. 지난 예정 출조는 아래 "정리할 출조" 칸에서만 다룬다.
  const heroTrip = nextTripOverdue ? undefined : nextTrip;
  const overdueTripCount = nextTripPick?.overdueCount ?? 0;
  const handleMarkNextTripDone = async () => {
    if (!nextTrip) return;
    const mode = await chooseTripCompletion(
      { confirm, choose },
      nextTrip,
      catchesLoading || Boolean(catchesError) || catches.some((item) => item.trip_id === nextTrip.id),
    );
    if (!mode) return;
    try {
      const { error: doneError } = await markDone(nextTrip.id, mode);
      if (doneError) throw doneError;
    } catch {
      void alert({ eyebrow: "FIELD LOG · ERROR", title: "완료 처리에 실패했습니다", message: "일지 상태를 확인한 뒤 다시 시도해 주세요." });
    }
  };
  const latestDoneTrip = recentDoneTrips[0];
  const hasTripHistory = Boolean(latestDoneTrip);
  const heroSource = heroTrip?.cover_image_url
    ? { uri: heroTrip.cover_image_url }
    : latestDoneTrip?.cover_image_url
      ? { uri: latestDoneTrip.cover_image_url }
      : DEFAULT_HERO_IMAGE;
  const isDarkHero = useImageContrast(heroSource);
  const heroTextColor = isDarkHero ? FIELD_COLORS.paper : FIELD_COLORS.ink;
  const heroRuleColor = isDarkHero ? "rgba(255,255,255,0.72)" : FIELD_COLORS.rule;
  const nextDate = heroTrip ? new Date(heroTrip.scheduled_at) : null;
  const dateMonth = nextDate ? String(nextDate.getMonth() + 1) : "";
  const dateDay = nextDate ? String(nextDate.getDate()) : "";
  const dateWeekday = nextDate
    ? new Intl.DateTimeFormat("ko-KR", { weekday: "long" }).format(nextDate)
    : "";
  const countdownLabel = nextTripCountdown ? formatCountdown(nextTripCountdown) : "";
  const overdueDays = nextTripCountdown?.kind === "overdue" ? nextTripCountdown.daysOverdue : 0;
  const todoCount = pendingCatches.length + (nextTrip && nextTripOverdue ? 1 : 0);
  const heroLinkStyle = { color: heroTextColor, fontFamily: bodyExtraBoldFont, textDecorationLine: "underline" as const };
  // 로그인 전 사용자가 어디서 로그인 화면으로 넘어갔는지 남긴다.
  const promptLogin = (source: "record" | "add_trip") => {
    void trackAnalyticsEvent("login_prompted", { source });
    router.push("/(auth)/login");
  };
  const handleRecord = () => isLoggedIn ? router.push("/record") : promptLogin("record");
  const handleAddTrip = () => isLoggedIn ? setAddVisible(true) : promptLogin("add_trip");
  const discardPendingCatch = async (pending: PendingCatchJob) => {
    const userId = session?.user.id;
    if (!userId) return;
    const confirmed = await confirm({
      eyebrow: "LOCAL RECORD · DELETE",
      title: "미완료 기록을 삭제할까요?",
      message: "기기에 보관된 사진과 촬영 정보가 함께 삭제됩니다.\n삭제한 기록은 복구할 수 없습니다.",
      cancelLabel: "취소",
      confirmLabel: "삭제",
      destructive: true,
    });
    if (!confirmed) return;
    await removePendingCatch(userId, pending.localId);
    await refreshPendingCatches();
  };
  const handleChangeCover = () => {
    if (!heroTrip || isSaving) return;
    setCoverActionsVisible(true);
  };

  return (
    <View className="flex-1" style={{ paddingTop: insets.top, backgroundColor: FIELD_COLORS.foam }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refetch} tintColor={FIELD_COLORS.teal} />}
      >
        <ImageBackground
          source={heroSource}
          resizeMode="cover"
          style={{ width: "100%", height: heroHeight }}
        >
          <ArchiveTabHeader
            title="낚시당한 녀석들"
            backgroundColor="transparent"
            foregroundColor={heroTextColor}
            ruleColor={heroRuleColor}
            leadingSlot={(
              <View
                accessibilityRole="image"
                accessibilityLabel="낚시당한 녀석들 앱 아이콘"
                style={{ width: 34, height: 44, overflow: "hidden" }}
              >
                <Image
                  source={require("@/assets/images/card-app-icon-transparent.png")}
                  resizeMode="contain"
                  style={{
                    position: "absolute",
                    width: 72,
                    height: 72,
                    left: -19,
                    top: -20,
                  }}
                />
              </View>
            )}
            rightSlot={(
              <Text
                accessibilityLabel={`누적 일지 ${trips.length}개`}
                className="text-[10px] tracking-[1.5px]"
                style={{ color: heroTextColor, fontFamily: monoFont }}
              >
                FIELD LOG {String(trips.length).padStart(3, "0")}
              </Text>
            )}
          />
          <View className="px-5 pt-4">
            {isLoading ? (
              <View className="h-28 items-start justify-center">
                <ActivityIndicator color={heroTextColor} />
              </View>
            ) : heroTrip ? (
              <>
                <FieldDateLine
                  color={heroTextColor}
                  numberSize={heroDateNumberSize}
                  unitSize={heroDateUnitSize}
                  weekdaySize={heroDateWeekdaySize}
                  lineHeightRatio={1.1}
                  style={{ marginTop: 4 }}
                  parts={[
                    { kind: "number", value: dateMonth },
                    { kind: "unit", value: "월 " },
                    { kind: "number", value: dateDay },
                    { kind: "unit", value: "일, " },
                    { kind: "weekday", value: dateWeekday },
                  ]}
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.65}
                  allowFontScaling={false}
                  className="mt-1"
                  style={{
                    color: heroTextColor,
                    fontFamily: displayFont,
                    fontSize: heroSpotSize,
                    lineHeight: heroSpotLineHeight,
                  }}
                >
                  다음 출조는 {heroTrip.spot_name}입니다.
                </Text>
                <Text className="mt-4 text-[15px]" style={{ color: heroTextColor, fontFamily: bodySemiBoldFont }}>
                  {nextDate?.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })} 출조 예정 · {countdownLabel}
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`${heroTrip.spot_name} 출조 상세 보기`}
                  onPress={() => router.push({ pathname: "/trips/[id]", params: { id: heroTrip.id } })}
                  className="mt-3 self-start py-1"
                >
                  <Text className="text-[15px]" style={heroLinkStyle}>출조 상세 보기 →</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View>
                {heroSeason ? (
                  <>
                    {/* 다가오는 출조 히어로와 같은 모양: 큰 숫자 날짜 줄 + 한 줄 제목 */}
                    <FieldDateLine
                      color={heroTextColor}
                      numberSize={heroDateNumberSize}
                      unitSize={heroDateUnitSize}
                      lineHeightRatio={1.1}
                      style={{ marginTop: 4 }}
                      parts={[
                        { kind: "number", value: String(heroSeason.month) },
                        { kind: "unit", value: "월," },
                      ]}
                    />
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.65}
                      allowFontScaling={false}
                      className="mt-1"
                      style={{
                        color: heroTextColor,
                        fontFamily: displayFont,
                        fontSize: heroSpotSize,
                        lineHeight: heroSpotLineHeight,
                      }}
                    >
                      {heroSeason.name} 시즌입니다.
                    </Text>
                  </>
                ) : (
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}
                    allowFontScaling={false}
                    className="max-w-[580px] tracking-[-1.5px]"
                    style={{
                      color: heroTextColor,
                      fontFamily: displayFont,
                      fontSize: heroTitleSize,
                      lineHeight: heroTitleLineHeight,
                    }}
                  >
                    {HERO_FALLBACK_TITLE}
                  </Text>
                )}
                {isLoggedIn ? null : (
                  <Text className="mt-4 text-[15px]" style={{ color: heroTextColor, fontFamily: bodySemiBoldFont }}>
                    {HERO_GUEST_SUBTITLE}
                  </Text>
                )}
                {/* 주 행동은 아래 "현장에서 기록하기" 하나. 지도·출조 추가는 글자 링크로 약하게 둔다.
                    게스트는 지도에서 수온·물때를 볼 수 없으므로 "둘러보기"라고만 약속한다. */}
                <View className="mt-4 flex-row flex-wrap items-center">
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={isLoggedIn ? "지도에서 물때 보기" : "지도 둘러보기"}
                    accessibilityHint="지도 탭을 엽니다"
                    onPress={() => router.push("/(tabs)/map")}
                    className="mr-5 py-1"
                  >
                    <Text className="text-[15px]" style={heroLinkStyle}>
                      {isLoggedIn ? "지도에서 물때 보기 →" : "지도 둘러보기 →"}
                    </Text>
                  </TouchableOpacity>
                  {/* 이 자리는 다가오는 출조가 없을 때만 그려진다. 지난 출조가 정리 전이어도 새 계획은 세울 수 있다. */}
                  {isLoggedIn ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={hasTripHistory ? "새 출조 추가" : "첫 출조 추가"}
                      accessibilityHint="낚시터와 출조 날짜를 입력하는 화면을 엽니다"
                      onPress={handleAddTrip}
                      className="py-1"
                    >
                      <Text className="text-[15px]" style={heroLinkStyle}>출조 계획하기 +</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            )}
          </View>
          {heroTrip && isLoggedIn ? (
            <TouchableOpacity
              accessibilityLabel="출조 커버 사진 변경"
              onPress={handleChangeCover}
              disabled={isSaving}
              className="absolute right-4 flex-row items-center bg-black/55 px-3 py-2"
              style={{ bottom: 96 }}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <FontAwesome name="camera" size={14} color="#fff" />
              )}
              <Text className="ml-2 text-xs font-semibold text-white">커버 변경</Text>
            </TouchableOpacity>
          ) : null}
          {/* 홈의 주 행동은 이것 하나. 히어로 아래쪽에 붙여 첫 화면에 늘 보이게 한다. */}
          <View className="absolute bottom-0 left-0 right-0 px-5 pb-4">
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleRecord}
              className="flex-row items-center px-5 py-5"
              style={{ backgroundColor: FIELD_COLORS.teal }}
            >
              <FontAwesome name="camera" size={26} color="white" />
              <Text className="ml-4 flex-1 text-xl text-white" style={{ fontFamily: bodyExtraBoldFont }}>현장에서 기록하기</Text>
              <FontAwesome name="long-arrow-right" size={28} color="white" />
            </TouchableOpacity>
          </View>
        </ImageBackground>
        {isLoggedIn ? <ActiveDuelBanner /> : null}

        {/* 할 일: 이어서 저장할 현장 기록과 정리할 지난 출조를 한 목록에 모은다. 없으면 숨긴다. */}
        {todoCount > 0 ? (
          <View className="bg-white px-5 pb-2 pt-5">
            {/* "최근 조과" 머리줄과 같은 모양: 제목 + 작은 영문 라벨, 오른쪽에 전체 보기 */}
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-baseline">
                <Text className="text-xl" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                  할 일
                </Text>
                <Text
                  accessibilityLabel={`${todoCount}건`}
                  className="ml-2 text-[10px] tracking-[1px]"
                  style={{ color: FIELD_COLORS.orange, fontFamily: monoFont }}
                >
                  {String(todoCount).padStart(2, "0")} PENDING
                </Text>
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="출조 일지 전체 보기" onPress={() => router.push("/(tabs)/journal")}>
                <Text className="text-[11px] tracking-[1px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>ALL LOGS →</Text>
              </TouchableOpacity>
            </View>
            {pendingCatches.slice(0, 3).map((pending) => (
              <View
                key={pending.localId}
                className="flex-row items-center border-b py-3.5"
                style={{ borderColor: FIELD_COLORS.rule }}
              >
                <View className="min-w-0 flex-1 pr-3">
                  <Text numberOfLines={1} style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                    미완료 현장 기록{pending.tripName ? ` · ${pending.tripName}` : ""}
                  </Text>
                  <Text className="mt-1 text-xs" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
                    {pendingCatchStatusLabel(pending)} · 사진은 이 기기에 보관 중
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="미완료 조과 기록 이어가기"
                  onPress={() =>
                    router.push({
                      pathname: "/record",
                      params: { pendingId: pending.localId },
                    })
                  }
                  className="px-3 py-2"
                  style={{ backgroundColor: FIELD_COLORS.teal }}
                >
                  <Text className="text-[13px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>
                    이어가기
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="미완료 조과 기록 삭제"
                  onPress={() => void discardPendingCatch(pending)}
                  className="ml-1 px-2 py-2"
                >
                  <FontAwesome name="trash-o" size={18} color={FIELD_COLORS.muted} />
                </TouchableOpacity>
              </View>
            ))}
            {nextTrip && nextTripOverdue ? (
              <View className="flex-row items-center border-b py-3.5" style={{ borderColor: FIELD_COLORS.rule }}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`${nextTrip.spot_name} 출조 상세 보기`}
                  accessibilityHint="못 갔다면 상세에서 취소로 표시할 수 있습니다"
                  activeOpacity={0.72}
                  onPress={() => router.push({ pathname: "/trips/[id]", params: { id: nextTrip.id } })}
                  className="min-w-0 flex-1 pr-3"
                >
                  <Text numberOfLines={1} style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                    {nextTrip.spot_name} 출조 정리
                  </Text>
                  <Text numberOfLines={1} className="mt-1 text-xs" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
                    {stampShortDateTime(nextTrip.scheduled_at)} ·{" "}
                    <Text style={{ color: FIELD_COLORS.orange }}>{overdueDays}일 지남</Text>
                    {overdueTripCount > 1 ? ` · 지난 예정 ${overdueTripCount}건` : ""}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`${nextTrip.spot_name} 출조 완료로 표시`}
                  onPress={() => void handleMarkNextTripDone()}
                  disabled={isSaving}
                  className="px-3 py-2"
                  style={{ backgroundColor: FIELD_COLORS.teal }}
                >
                  <Text className="text-[13px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>완료로 표시</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* 알림: 금어기·연말 돌아보기를 한 줄씩. 큰 카드 대신 목록으로 둬서 할 일보다 약하게 보인다. */}
        {regulationSummary.closedNow.length > 0 || regulationSummary.nextUp || (yearReview && isLoggedIn) ? (
          <View className="mt-3 bg-white px-5">
            <ClosedSeasonBanner
              closedNow={regulationSummary.closedNow}
              nextUp={regulationSummary.nextUp}
              onPress={() => router.push("/regulations")}
            />
            {yearReview && isLoggedIn ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`${yearReview.year}년 나의 낚시 돌아보기`}
                activeOpacity={0.72}
                onPress={() => router.push({ pathname: "/year-stats", params: { year: String(yearReview.year) } })}
                className="flex-row items-center py-3.5"
                // 위에 금어기 줄이 있을 때만 구분선을 긋는다.
                style={{
                  borderTopWidth: regulationSummary.closedNow.length > 0 || regulationSummary.nextUp ? 1 : 0,
                  borderColor: FIELD_COLORS.rule,
                }}
              >
                <FontAwesome name="book" size={15} color={FIELD_COLORS.teal} style={{ width: 20 }} />
                <View className="ml-2 min-w-0 flex-1">
                  <Text className="text-[9px] tracking-[1.6px]" style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}>
                    ANNUAL FIELD LOG
                  </Text>
                  <Text className="mt-0.5 text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                    {yearReview.year} 나의 낚시 돌아보기
                  </Text>
                </View>
                <FontAwesome name="angle-right" size={18} color={FIELD_COLORS.muted} />
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <View className="mt-3 bg-white px-5 py-6">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-baseline">
              <Text
                className="text-xl"
                style={{
                  color: FIELD_COLORS.ink,
                  fontFamily: bodyExtraBoldFont,
                }}
              >
                최근 조과
              </Text>
              {catches.length ? (
                <Text
                  className="ml-2 text-[10px] tracking-[1px]"
                  style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}
                >
                  LATEST 3
                </Text>
              ) : null}
            </View>
            {catches.length ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="전체 조과 카드 보기"
              onPress={() =>
                router.push({
                  pathname: "/(tabs)/encyclopedia",
                  params: { segment: "cards" },
                })
              }
            >
              <Text
                className="text-[11px] tracking-[1px]"
                style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}
              >
                ALL CARDS →
              </Text>
            </TouchableOpacity>
            ) : null}
          </View>
          <View
            className="mt-3 flex-row border-t pt-3"
            style={{ borderColor: FIELD_COLORS.rule }}
          >
            {catches.length ? (
              catches.slice(0, 3).map((item, index) => (
                <TouchableOpacity
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.fish?.name_ko ?? item.custom_species_name ?? "어종"} 조과 카드 열기`}
                  activeOpacity={0.84}
                  onPress={() =>
                    router.push({
                      pathname: "/(tabs)/encyclopedia",
                      params: { segment: "cards", catchId: item.id },
                    })
                  }
                  className="flex-1 overflow-hidden border"
                  style={{
                    marginRight: index < Math.min(catches.length, 3) - 1 ? 8 : 0,
                    borderColor: FIELD_COLORS.rule,
                  }}
                >
                  {item.thumbnail_url ?? item.image_url ? (
                    <Image
                      source={{ uri: item.thumbnail_url ?? item.image_url! }}
                      resizeMode="cover"
                      style={{ width: "100%", height: 96 }}
                    />
                  ) : (
                    <View
                      className="h-24 items-center justify-center"
                      style={{ backgroundColor: FIELD_COLORS.locked }}
                    >
                      <FontAwesome
                        name="image"
                        size={24}
                        color={FIELD_COLORS.muted}
                      />
                    </View>
                  )}
                  <View className="bg-white p-2">
                    <Text
                      numberOfLines={1}
                      style={{
                        color: FIELD_COLORS.ink,
                        fontFamily: bodyExtraBoldFont,
                      }}
                    >
                      {item.fish?.name_ko ?? item.custom_species_name ?? "어종"}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="첫 조과 기록하기"
                onPress={handleRecord}
                activeOpacity={0.84}
                className="flex-1 flex-row items-center justify-center border border-dashed py-4"
                style={{ borderColor: FIELD_COLORS.rule }}
              >
                <FontAwesome
                  name="camera"
                  size={16}
                  color={FIELD_COLORS.muted}
                />
                <Text
                  className="ml-2 text-xs font-semibold"
                  style={{ color: FIELD_COLORS.muted }}
                >
                  첫 조과를 기록하면 여기에 카드가 쌓입니다
                </Text>
              </TouchableOpacity>
            )}
          </View>
          {error ? <Text className="mt-4 text-xs" style={{ color: FIELD_COLORS.orange }}>{error.message}</Text> : null}
        </View>
      </ScrollView>

      <TripFormModal
        visible={addVisible}
        trip={null}
        onClose={() => setAddVisible(false)}
        onSubmit={handleCreate}
        isSaving={isSaving}
      />
      <TripCoverActionSheet
        hasCover={Boolean(heroTrip?.cover_image_url)}
        visible={coverActionsVisible}
        isBusy={isSaving}
        onClose={() => setCoverActionsVisible(false)}
        onSelect={async (image) => {
          if (!heroTrip) return;
          const { error: coverError } = await updateTripCover(heroTrip.id, image);
          if (coverError) void alert({ eyebrow: "TRIP COVER · ERROR", title: "사진 변경 실패", message: coverError.message });
        }}
        onRemove={async () => {
          if (!heroTrip) return;
          const { error: coverError } = await removeTripCover(heroTrip.id);
          if (coverError) void alert({ eyebrow: "TRIP COVER · ERROR", title: "커버 초기화 실패", message: coverError.message });
        }}
      />
    </View>
  );
};

export default HomeScreen;
