import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import Share from "react-native-share";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBarCover } from "@/components/design/StatusBarCover";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";

import { ArchiveRule } from "@/components/design/ArchiveRule";
import { FieldDateLine } from "@/components/design/FieldDateLine";
import { CardThemePicker, useSelectedCardTheme } from "@/components/share/CardThemePicker";
import { useShareCardImages } from "@/components/share/useShareCardImages";
import { YearStatsShareCard } from "@/components/share/YearStatsShareCard";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { getField60Illustration } from "@/src/data/field60Illustrations";
import { useBaitWallet } from "@/src/hooks/useBaitWallet";
import { useFishingTrips } from "@/src/hooks/useFishingTrips";
import { useUserCatches } from "@/src/hooks/useUserCatches";
import { trackAnalyticsEvent } from "@/src/lib/analytics";
import {
  availableStatYears,
  computeYearStats,
  kstYearMonth,
  monthlySummaryLabel,
  topSpotDetail,
  yearHeadline,
  yearHeroFigures,
  yearShareMessage,
} from "@/src/lib/yearStats";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
  bodySemiBoldFont,
  displayFont,
  monoFont,
  antonNumberStyle,
} from "@/src/theme/fieldJournal";

const YEAR_COVER = require("@/assets/images/design/first-trip-cover-v1.png");
// 하늘이 밝은 사진이라 글자 뒤에 옅은 그림자를 깔아 읽히게 한다.
const PHOTO_TEXT = {
  textShadowColor: "rgba(11,39,48,0.55)",
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 8,
};
const MONTH_LABELS = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
  "12",
];

const formatSize = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);
const formatDate = (value: string) => {
  const { month } = kstYearMonth(value);
  const day = new Date(Date.parse(value) + 9 * 3_600_000).getUTCDate();
  return `${month}.${day}`;
};

const SectionHead = ({ index, title }: { index: string; title: string }) => (
  <View className="mb-4 flex-row items-end justify-between">
    <Text
      className="text-[22px]"
      style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}
    >
      {title}
    </Text>
    <Text
      className="text-[10px] tracking-[1.4px]"
      style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}
    >
      {index}
    </Text>
  </View>
);

const HeroFigure = ({
  value,
  label,
  accent = false,
}: {
  value: string;
  label: string;
  accent?: boolean;
}) => (
  <View className="flex-1 items-center py-3">
    <Text
      style={{
        color: accent ? FIELD_COLORS.orange : FIELD_COLORS.ink,
        ...antonNumberStyle(44),
      }}
    >
      {value}
    </Text>
    <Text
      className="mt-0.5 text-[12px]"
      style={{ color: FIELD_COLORS.muted, fontFamily: bodyExtraBoldFont }}
    >
      {label}
    </Text>
  </View>
);

const YearStatsScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { alert, toast } = useFieldNotice();
  const { catches, isLoading: catchesLoading, isLoggedIn } = useUserCatches();
  const { trips, isLoading: tripsLoading } = useFishingTrips();
  const years = useMemo(
    () => availableStatYears(catches, trips),
    [catches, trips],
  );
  const params = useLocalSearchParams<{ year?: string }>();
  const [year, setYear] = useState(() => {
    const requested = Number(params.year);
    return Number.isInteger(requested) && requested > 2000
      ? requested
      : kstYearMonth(Date.now()).year;
  });
  const stats = useMemo(
    () => computeYearStats(catches, trips, year),
    [catches, trips, year],
  );
  const [shareVisible, setShareVisible] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const shotRef = useRef<ViewShotRef>(null);
  const sharingGuard = useRef(false);
  const { themeId: cardThemeId, select: selectCardTheme } = useSelectedCardTheme();
  const { claimShareBait } = useBaitWallet();
  const images = useShareCardImages(JSON.stringify([shareVisible, cardThemeId]), ["paper", "brand", "photo"]);
  const shareDisabled = isSharing || !images.ready;

  const isLoading = catchesLoading || tripsLoading;

  // 연도마다 한 번, 숫자가 다 불러와진 뒤에 기록한다(공유로 이어지는지 보려는 용도).
  const viewedYears = useRef(new Set<number>());
  useEffect(() => {
    if (isLoading || viewedYears.current.has(year)) return;
    viewedYears.current.add(year);
    void trackAnalyticsEvent("year_stats_viewed", {
      year,
      trip_count: stats.tripCount,
      catch_count: stats.catchCount,
      species_count: stats.speciesCount,
    });
  }, [isLoading, stats.catchCount, stats.speciesCount, stats.tripCount, year]);
  const maxMonthly = Math.max(1, ...stats.monthlyCatches);
  const biggestArt = stats.biggest
    ? getField60Illustration(stats.biggest.sortOrder, "color")
    : null;
  const cardWidth = Math.min(width - 40, 380);
  const isEmpty = stats.catchCount === 0 && stats.tripCount === 0;

  const share = async () => {
    if (sharingGuard.current || !images.ready) return;
    sharingGuard.current = true;
    setIsSharing(true);
    try {
      const uri = await shotRef.current?.capture?.();
      if (!uri) throw new Error("카드 이미지를 만들지 못했습니다.");
      void trackAnalyticsEvent("year_stats_shared", {
        year,
        trip_count: stats.tripCount,
        catch_count: stats.catchCount,
      });
      const result = await Share.open({
        title: `${year} 나의 낚시`,
        message: yearShareMessage(stats),
        url: uri,
        type: "image/png",
        filename: `baited-brothers-${year}`,
        failOnCancel: false,
        useInternalStorage: true,
      });
      // 실제로 공유했을 때만 하루 한 번 미끼를 받는다.
      if (result?.success) {
        const earned = await claimShareBait();
        if (earned > 0) toast(`공유 미끼 +${earned}`);
      }
    } catch (error) {
      void trackAnalyticsEvent("share_card_failed", { source: "year_stats" });
      void alert({
        eyebrow: "SHARE CARD · ERROR",
        title: "공유할 수 없어요",
        message:
          error instanceof Error
            ? error.message
            : "잠시 후 다시 시도해 주세요.",
      });
    } finally {
      sharingGuard.current = false;
      setIsSharing(false);
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
      >
        <View
          className="bg-white px-5 pb-5"
          style={{ paddingTop: insets.top + 12 }}
        >
          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace("/(tabs)/profile")
              }
              accessibilityRole="button"
              accessibilityLabel="뒤로 가기"
              className="h-11 w-11 items-center justify-center border"
              style={{ borderColor: FIELD_COLORS.rule }}
            >
              <FontAwesome
                name="long-arrow-left"
                size={21}
                color={FIELD_COLORS.ink}
              />
            </TouchableOpacity>
            <Text
              className="text-[10px] tracking-[1.5px]"
              style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}
            >
              ANNUAL FIELD LOG
            </Text>
          </View>
          <View className="mt-4">
            <ArchiveRule ticks />
          </View>
          <Text
            className="mt-6 text-[40px] leading-[48px]"
            style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}
          >
            한 해 낚시
          </Text>
          {years.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 mt-4"
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
              {years.map((item) => {
                const selected = item === year;
                return (
                  <TouchableOpacity
                    key={item}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => setYear(item)}
                    className="border px-4 py-1.5"
                    style={{
                      borderColor: selected
                        ? FIELD_COLORS.ink
                        : FIELD_COLORS.rule,
                      backgroundColor: selected ? FIELD_COLORS.ink : "#FFFFFF",
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? "#FFFFFF" : FIELD_COLORS.ink,
                        ...antonNumberStyle(18),
                      }}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : null}
        </View>

        {/* 큰 숫자: 공유 카드와 같은 새벽 바다 사진 위에 연도를 얹는다. */}
        <View style={{ backgroundColor: FIELD_COLORS.photo }}>
          <Image
            source={YEAR_COVER}
            resizeMode="cover"
            style={{ position: "absolute", width: "100%", height: "100%" }}
          />
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: "rgba(11,39,48,0.22)",
            }}
          />
          <View className="px-5 pb-6 pt-6">
            <Text
              className="text-[10px] tracking-[1.8px]"
              style={{
                ...PHOTO_TEXT,
                color: FIELD_COLORS.cream,
                fontFamily: monoFont,
              }}
            >
              FISHING YEAR IN REVIEW
            </Text>
            {isLoading && isLoggedIn ? (
              <ActivityIndicator
                className="mt-8 self-start"
                color={FIELD_COLORS.cream}
              />
            ) : (
              <>
                <FieldDateLine
                  color={FIELD_COLORS.cream}
                  numberSize={88}
                  unitSize={30}
                  lineHeightRatio={1.1}
                  style={{ marginTop: 4 }}
                  parts={[
                    { kind: "number", value: String(year) },
                    { kind: "unit", value: "년" },
                  ]}
                />
                <Text
                  className="mt-1 text-[20px]"
                  style={{
                    ...PHOTO_TEXT,
                    color: FIELD_COLORS.cream,
                    fontFamily: displayFont,
                  }}
                >
                  {yearHeadline(stats)}
                </Text>
              </>
            )}
          </View>
        </View>
        {!(isLoading && isLoggedIn) ? (
          <View className="bg-white px-5 pb-5">
            <View
              className="flex-row border-b"
              style={{ borderColor: FIELD_COLORS.rule }}
            >
              {yearHeroFigures(stats).map((figure, index) => (
                <View key={figure.label} className="flex-1 flex-row">
                  {index > 0 ? (
                    <View
                      style={{ width: 1, backgroundColor: FIELD_COLORS.rule }}
                    />
                  ) : null}
                  <HeroFigure
                    value={String(figure.value)}
                    label={figure.label}
                    accent={figure.accent}
                  />
                </View>
              ))}
            </View>
            {/* 출조가 없으면 새 어종이 이미 큰 숫자 칸에 있으니 칩은 출조가 있을 때만 쓴다. */}
            {(stats.tripCount > 0 && stats.newSpeciesCount > 0) ||
            stats.catchRate != null ? (
              <View className="mt-4 flex-row flex-wrap" style={{ gap: 8 }}>
                {stats.tripCount > 0 && stats.newSpeciesCount > 0 ? (
                  <View
                    className="border px-2.5 py-1"
                    style={{
                      borderColor: FIELD_COLORS.teal,
                      backgroundColor: FIELD_COLORS.tealWash,
                    }}
                  >
                    <Text
                      className="text-[12px]"
                      style={{
                        color: FIELD_COLORS.teal,
                        fontFamily: bodyExtraBoldFont,
                      }}
                    >
                      도감 새 어종 +{stats.newSpeciesCount}
                    </Text>
                  </View>
                ) : null}
                {stats.catchRate != null ? (
                  <View
                    className="border px-2.5 py-1"
                    style={{ borderColor: FIELD_COLORS.rule }}
                  >
                    <Text
                      className="text-[12px]"
                      style={{
                        color: FIELD_COLORS.ink,
                        fontFamily: bodyExtraBoldFont,
                      }}
                    >
                      조과 성공률 {Math.round(stats.catchRate * 100)}%
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {isEmpty && !isLoading ? (
          <View className="bg-white px-5 py-8">
            <Text lineBreakStrategyIOS="hangul-word"
              className="text-[15px] leading-6"
              style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}
            >
              {isLoggedIn
                ? "출조를 완료하고 조과를 기록하면 이곳에 한 해의 숫자가 쌓입니다."
                : "로그인하면 내 출조와 조과로 한 해 기록을 만들어 드려요."}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() =>
                router.push(isLoggedIn ? "/record" : "/(auth)/login")
              }
              className="mt-5 flex-row items-center justify-center py-3.5"
              style={{ backgroundColor: FIELD_COLORS.teal }}
            >
              <Text
                className="text-[15px] text-white"
                style={{ fontFamily: bodyExtraBoldFont }}
              >
                {isLoggedIn ? "첫 조과 기록하기" : "로그인하기"}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* 하이라이트 */}
            <View className="bg-white px-5 py-7">
              <SectionHead index="01 · HIGHLIGHTS" title="올해의 기록" />
              <View
                className="flex-row border"
                style={{ borderColor: FIELD_COLORS.ink }}
              >
                <View
                  className="w-[132px] items-center justify-center"
                  style={{ backgroundColor: FIELD_COLORS.locked }}
                >
                  {biggestArt ? (
                    <Image
                      source={biggestArt}
                      style={{ width: 116, height: 84 }}
                      resizeMode="contain"
                    />
                  ) : (
                    <FontAwesome
                      name="trophy"
                      size={30}
                      color={FIELD_COLORS.muted}
                    />
                  )}
                </View>
                <View className="flex-1 px-4 py-3.5">
                  <Text
                    className="text-[10px] tracking-[1.4px]"
                    style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}
                  >
                    PERSONAL BEST
                  </Text>
                  {stats.biggest ? (
                    <>
                      <Text
                        numberOfLines={1}
                        className="mt-1 text-[20px]"
                        style={{
                          color: FIELD_COLORS.ink,
                          fontFamily: displayFont,
                        }}
                      >
                        {stats.biggest.name}
                      </Text>
                      <Text
                        style={{
                          color: FIELD_COLORS.orange,
                          ...antonNumberStyle(34),
                        }}
                      >
                        {formatSize(stats.biggest.sizeCm)}cm
                      </Text>
                      <Text
                        className="text-[11px]"
                        style={{
                          color: FIELD_COLORS.muted,
                          fontFamily: bodySemiBoldFont,
                        }}
                      >
                        {formatDate(stats.biggest.caughtAt)} 기록
                      </Text>
                    </>
                  ) : (
                    <Text lineBreakStrategyIOS="hangul-word"
                      className="mt-1.5 text-[13px] leading-5"
                      style={{
                        color: FIELD_COLORS.muted,
                        fontFamily: bodyFont,
                      }}
                    >
                      크기를 적으면 최대어가 이곳에 남아요.
                    </Text>
                  )}
                </View>
              </View>
              <View className="mt-3 flex-row" style={{ gap: 12 }}>
                <View
                  className="flex-1 border px-4 py-3.5"
                  style={{ borderColor: FIELD_COLORS.rule }}
                >
                  <Text
                    className="text-[10px] tracking-[1.4px]"
                    style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}
                  >
                    HOME WATERS
                  </Text>
                  <Text
                    numberOfLines={2}
                    className="mt-1 text-[17px] leading-6"
                    style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}
                  >
                    {stats.topSpot?.name ?? "장소 기록 없음"}
                  </Text>
                  {stats.topSpot ? (
                    <Text
                      className="mt-0.5 text-[12px]"
                      style={{
                        color: FIELD_COLORS.muted,
                        fontFamily: bodySemiBoldFont,
                      }}
                    >
                      {topSpotDetail(stats.topSpot)}
                    </Text>
                  ) : null}
                </View>
                <View
                  className="flex-1 border px-4 py-3.5"
                  style={{ borderColor: FIELD_COLORS.rule }}
                >
                  <Text
                    className="text-[10px] tracking-[1.4px]"
                    style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}
                  >
                    PEAK MONTH
                  </Text>
                  <Text
                    className="mt-1 text-[17px] leading-6"
                    style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}
                  >
                    {stats.busiestMonth
                      ? `${stats.busiestMonth}월`
                      : "아직 없음"}
                  </Text>
                  {stats.busiestMonth ? (
                    <Text
                      className="mt-0.5 text-[12px]"
                      style={{
                        color: FIELD_COLORS.muted,
                        fontFamily: bodySemiBoldFont,
                      }}
                    >
                      {stats.monthlyCatches[stats.busiestMonth - 1]}마리
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>

            {/* 월별 조과 */}
            <View className="mt-3 bg-white px-5 py-7">
              <SectionHead index="02 · BY MONTH" title="달마다 잡은 수" />
              <View
                accessible
                accessibilityLabel={monthlySummaryLabel(stats.monthlyCatches)}
                className="flex-row items-end border-b"
                style={{ height: 120, borderColor: FIELD_COLORS.ink }}
              >
                {stats.monthlyCatches.map((count, index) => {
                  const peak = index + 1 === stats.busiestMonth;
                  return (
                    <View
                      key={index}
                      className="flex-1 items-center justify-end"
                      style={{ height: "100%" }}
                    >
                      {count > 0 ? (
                        <Text
                          className="mb-1 text-[10px]"
                          style={{
                            color: peak
                              ? FIELD_COLORS.orange
                              : FIELD_COLORS.ink,
                            fontFamily: monoFont,
                          }}
                        >
                          {count}
                        </Text>
                      ) : null}
                      <View
                        style={{
                          width: "58%",
                          height:
                            count > 0
                              ? Math.max(4, (count / maxMonthly) * 92)
                              : 2,
                          backgroundColor: peak
                            ? FIELD_COLORS.orange
                            : count > 0
                              ? FIELD_COLORS.teal
                              : FIELD_COLORS.locked,
                        }}
                      />
                    </View>
                  );
                })}
              </View>
              <View className="mt-1.5 flex-row">
                {MONTH_LABELS.map((label) => (
                  <Text
                    key={label}
                    className="flex-1 text-center text-[10px]"
                    style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}
                  >
                    {label}
                  </Text>
                ))}
              </View>
            </View>

            {/* 어종 순위 */}
            {stats.topSpecies.length > 0 ? (
              <View className="mt-3 bg-white px-5 py-7">
                <SectionHead index="03 · SPECIES" title="많이 잡은 어종" />
                {stats.topSpecies.slice(0, 5).map((item, index) => {
                  const art = getField60Illustration(item.sortOrder, "color");
                  const ratio = item.count / stats.topSpecies[0].count;
                  return (
                    <View
                      key={item.key}
                      className="flex-row items-center border-b py-3"
                      style={{ borderColor: FIELD_COLORS.rule }}
                    >
                      <Text
                        className="w-6 text-[13px]"
                        style={{
                          color:
                            index === 0
                              ? FIELD_COLORS.orange
                              : FIELD_COLORS.muted,
                          fontFamily: monoFont,
                        }}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </Text>
                      <View
                        className="h-10 w-14 items-center justify-center"
                        style={{ backgroundColor: FIELD_COLORS.locked }}
                      >
                        {art ? (
                          <Image
                            source={art}
                            style={{ width: 50, height: 34 }}
                            resizeMode="contain"
                          />
                        ) : (
                          <FontAwesome
                            name="tint"
                            size={14}
                            color={FIELD_COLORS.muted}
                          />
                        )}
                      </View>
                      <View className="ml-3 flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-[15px]"
                          style={{
                            color: FIELD_COLORS.ink,
                            fontFamily: bodyExtraBoldFont,
                          }}
                        >
                          {item.name}
                        </Text>
                        <View
                          className="mt-1.5"
                          style={{
                            height: 4,
                            backgroundColor: FIELD_COLORS.foam,
                          }}
                        >
                          <View
                            style={{
                              width: `${ratio * 100}%`,
                              height: 4,
                              backgroundColor:
                                index === 0
                                  ? FIELD_COLORS.orange
                                  : FIELD_COLORS.teal,
                            }}
                          />
                        </View>
                      </View>
                      <Text
                        className="ml-3"
                        style={{
                          color: FIELD_COLORS.ink,
                          ...antonNumberStyle(20),
                        }}
                      >
                        {item.count}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <StatusBarCover />

      {!isEmpty ? (
        <View
          className="absolute inset-x-0 bottom-0 border-t bg-white px-5 pt-3"
          style={{
            borderColor: FIELD_COLORS.rule,
            paddingBottom: insets.bottom + 12,
          }}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${year}년 기록 카드로 공유하기`}
            onPress={() => setShareVisible(true)}
            className="flex-row items-center justify-center py-4"
            style={{ backgroundColor: FIELD_COLORS.teal }}
          >
            <FontAwesome name="share-alt" size={17} color="#FFFFFF" />
            <Text
              className="ml-2.5 text-[17px] text-white"
              style={{ fontFamily: bodyExtraBoldFont }}
            >
              {year} 기록 카드 공유
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <Modal
        visible={shareVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => { if (!isSharing) setShareVisible(false); }}
      >
        <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
          <View
            className="flex-row items-center border-b px-4 pb-2"
            style={{
              paddingTop: insets.top + 9,
              borderColor: FIELD_COLORS.rule,
            }}
          >
            <View style={{ width: 42 }} />
            <Text
              className="flex-1 text-center text-[19px]"
              style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}
            >
              기록 카드 공유
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="닫기"
              disabled={isSharing}
              onPress={() => setShareVisible(false)}
              className="h-[42px] w-[42px] items-center justify-center"
            >
              <FontAwesome name="close" size={21} color={FIELD_COLORS.ink} />
            </TouchableOpacity>
          </View>
          <ScrollView
            contentContainerStyle={{
              alignItems: "center",
              padding: 20,
              paddingBottom: insets.bottom + 110,
            }}
          >
            <CardThemePicker
              value={cardThemeId}
              onChange={selectCardTheme}
              disabled={isSharing}
              onOpenShop={() => setShareVisible(false)}
            />
            <ViewShot
              ref={shotRef}
              options={{ format: "png", quality: 1, result: "tmpfile" }}
            >
              <YearStatsShareCard key={images.revision} stats={stats} width={cardWidth} themeId={cardThemeId} imageEvents={images.imageEvents} />
            </ViewShot>
            <Text lineBreakStrategyIOS="hangul-word"
              className="mt-4 text-center text-[12px] leading-5"
              style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}
            >
              인스타그램·카카오톡에 그대로 올릴 수 있는 이미지예요.{"\n"}정확한
              포인트 위치는 들어가지 않습니다.
            </Text>
          </ScrollView>
          <View
            className="absolute inset-x-0 bottom-0 border-t bg-white px-5 pt-3"
            style={{
              borderColor: FIELD_COLORS.rule,
              paddingBottom: insets.bottom + 12,
            }}
          >
            {images.failed ? (
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="카드 이미지 다시 불러오기" onPress={images.retry}>
                <Text style={{ color: FIELD_COLORS.teal, textAlign: "center", marginBottom: 8 }}>
                  카드 이미지를 불러오지 못했어요. 다시 불러오기
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: shareDisabled, busy: isSharing || (!images.ready && !images.failed) }}
              disabled={shareDisabled}
              onPress={() => void share()}
              className="flex-row items-center justify-center py-4"
              style={{
                backgroundColor: FIELD_COLORS.teal,
                opacity: shareDisabled ? 0.6 : 1,
              }}
            >
              {isSharing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <FontAwesome name="share-alt" size={17} color="#FFFFFF" />
              )}
              <Text
                className="ml-2.5 text-[17px] text-white"
                style={{ fontFamily: bodyExtraBoldFont }}
              >
                {!images.ready && !images.failed ? "카드 이미지 불러오는 중…" : "이미지로 공유하기"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default YearStatsScreen;
