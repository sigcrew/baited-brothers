import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Stack, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBarCover } from "@/components/design/StatusBarCover";

import { ArchiveRule } from "@/components/design/ArchiveRule";
import { FieldDateLine } from "@/components/design/FieldDateLine";
import { getField60Illustration } from "@/src/data/field60Illustrations";
import {
  regulationsForFish,
  useRegulationSummary,
  type ClosedSeasonEntry,
  type SizeLimitEntry,
} from "@/src/hooks/useFishRegulations";
import type { Fish } from "@/src/hooks/useFishes";
import { useUserCatches } from "@/src/hooks/useUserCatches";
import {
  DAYS_IN_YEAR,
  closedSeasonRange,
  closedSeasonSegments,
  dayOfYear,
  formatMonthDay,
  hasRegulationCaveat,
  isAnnouncedWindow,
  kstDate,
  type FishRegulation,
} from "@/src/lib/fishRegulations";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
  bodySemiBoldFont,
  displayFont,
  monoFont,
  antonNumberStyle
} from "@/src/theme/fieldJournal";

const MONTH_ABBR = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const WEEKDAY_ABBR = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
// 금지체장 자 눈금의 끝. 도감 60종 기준 최대 35cm라 여유를 둔다.
const RULER_MAX_CM = 40;
const RULER_LABELS = [10, 20, 30];
const ORANGE_WASH = "rgba(233, 90, 40, 0.16)";
const DEFAULT_METHOD = "전장";
// 한 해 금어기의 어종 이름 칸. "문치가자미 예외"가 한 줄에 들어가는 폭.
const NAME_COLUMN_WIDTH = 108;

const fishName = (fish: Fish) => fish.name_ko ?? fish.name;
const formatCm = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

const regulationLabel = (regulation: FishRegulation) =>
  regulation.regulation_type === "closed_season"
    ? "금어기"
    : regulation.regulation_type === "minimum_weight"
      ? "금지체중"
      : "금지체장";

/** "4~6월 중 1개월"처럼 고시로 정해지는 금어기의 범위 문구. */
const announcedRangeLabel = (regulation: FishRegulation) => {
  const range = closedSeasonRange(regulation);
  return range ? `${range.from.month}~${range.to.month}월 중 1개월` : "고시 기간";
};

const SpeciesThumb = ({ fish, width, height }: { fish: Fish; width: number; height: number }) => {
  const source = getField60Illustration(fish.catalog_sort_order, "color");
  return (
    <View className="items-center justify-center overflow-hidden" style={{ width, height, backgroundColor: FIELD_COLORS.locked }}>
      {source ? (
        <Image source={source} style={{ width: "90%", height: "90%" }} resizeMode="contain" />
      ) : (
        <FontAwesome name="tint" size={Math.min(width, height) * 0.4} color={FIELD_COLORS.muted} />
      )}
    </View>
  );
};

/** 도장처럼 비스듬히 찍힌 라벨. 영문 모노 전용(한글 넣지 않는다). */
const Stamp = ({ lines, color = FIELD_COLORS.orange }: { lines: string[]; color?: string }) => (
  <View accessible={false} className="items-center border-2 px-3 py-1.5" style={{ borderColor: color, transform: [{ rotate: "-9deg" }] }}>
    {lines.map((line) => (
      <Text key={line} className="text-[11px] tracking-[2px]" style={{ color, fontFamily: monoFont }}>
        {line}
      </Text>
    ))}
  </View>
);

const DayChip = ({ prefix, days, tone }: { prefix: string; days: number; tone: "orange" | "teal" }) => (
  <View className="flex-row items-center px-2" style={{ backgroundColor: tone === "orange" ? FIELD_COLORS.orange : FIELD_COLORS.teal, height: 26 }}>
    <Text style={{ color: "#FFFFFF", ...antonNumberStyle(16) }}>
      {days === 0 ? `${prefix}-DAY` : `${prefix}-${days}`}
    </Text>
  </View>
);

/** 지역·어업 방식에 따라 기간이 달라지는 규정. 별표보다 뜻이 바로 읽히게 글자로 붙인다. */
const ExceptionTag = () => (
  <View className="ml-1 border px-1" style={{ borderColor: FIELD_COLORS.orange }}>
    <Text lineBreakStrategyIOS="hangul-word" className="text-[9px] leading-[13px]" style={{ color: FIELD_COLORS.orange, fontFamily: bodyExtraBoldFont }}>
      예외
    </Text>
  </View>
);

const NoticeChip = ({ label }: { label: string }) => (
  <View className="flex-row items-center border px-2" style={{ borderColor: FIELD_COLORS.orange, height: 26 }}>
    <Text className="text-[11px]" style={{ color: FIELD_COLORS.orange, fontFamily: bodyExtraBoldFont }}>
      {label}
    </Text>
  </View>
);

const SectionHead = ({ index, title, caption }: { index: string; title: string; caption: string }) => (
  <View className="mb-5">
    <View className="flex-row items-end justify-between">
      <Text className="text-[24px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
        {title}
      </Text>
      <Text className="text-[10px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
        {index}
      </Text>
    </View>
    <Text lineBreakStrategyIOS="hangul-word" className="mt-1.5 text-[13px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
      {caption}
    </Text>
  </View>
);

const ClosedStatus = ({ entry }: { entry: ClosedSeasonEntry }) =>
  entry.state.kind !== "closed" ? null : isAnnouncedWindow(entry.regulation) ? (
    <NoticeChip label="고시 확인" />
  ) : (
    <DayChip prefix="D" days={entry.state.endsInDays} tone="orange" />
  );

/** 지금 금어기가 여러 종일 때 가로로 넘기는 카드. */
const ClosedNowCard = ({ entry, onPress }: { entry: ClosedSeasonEntry; onPress: () => void }) => {
  if (entry.state.kind !== "closed") return null;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${fishName(entry.fish)} 금어기, ${formatMonthDay(entry.state.until)}까지`}
      activeOpacity={0.85}
      onPress={onPress}
      className="mr-3 w-[168px] border bg-white"
      style={{ borderColor: FIELD_COLORS.ink }}
    >
      <SpeciesThumb fish={entry.fish} width={168} height={120} />
      <View className="px-3 pb-3 pt-2.5">
        <Text numberOfLines={1} className="text-[17px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
          {fishName(entry.fish)}
        </Text>
        <View className="mt-2 flex-row items-center justify-between">
          <Text className="text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
            {formatMonthDay(entry.state.until)} 해제
          </Text>
          <ClosedStatus entry={entry} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

/** 지금 금어기가 한 종뿐이면 화면 폭을 다 쓰고 규정 문구까지 보여 준다. */
const ClosedNowWideCard = ({ entry, onPress }: { entry: ClosedSeasonEntry; onPress: () => void }) => {
  if (entry.state.kind !== "closed") return null;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${fishName(entry.fish)} 금어기, ${formatMonthDay(entry.state.until)}까지. 규정 보기`}
      activeOpacity={0.85}
      onPress={onPress}
      className="mt-5 flex-row border bg-white"
      style={{ borderColor: FIELD_COLORS.ink }}
    >
      <SpeciesThumb fish={entry.fish} width={132} height={132} />
      <View className="min-w-0 flex-1 justify-between px-4 py-3">
        <View>
          <Text numberOfLines={1} className="text-[20px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
            {fishName(entry.fish)}
          </Text>
          <Text lineBreakStrategyIOS="hangul-word" numberOfLines={3} className="mt-1 text-[12px] leading-[18px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
            {entry.regulation.rule_text}
          </Text>
        </View>
        <View className="mt-2 flex-row items-center justify-between">
          <Text className="text-[13px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
            {formatMonthDay(entry.state.until)} 해제
          </Text>
          <ClosedStatus entry={entry} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const YearMapRow = ({ entry, todayRatio, onPress }: { entry: ClosedSeasonEntry; todayRatio: number; onPress: () => void }) => {
  const closedNow = entry.state.kind === "closed";
  const announced = isAnnouncedWindow(entry.regulation);
  const caveat = hasRegulationCaveat(entry.regulation);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${fishName(entry.fish)} 금어기 ${announced ? announcedRangeLabel(entry.regulation) : `${entry.regulation.prohibited_from}부터 ${entry.regulation.prohibited_to}까지`}. 규정 보기`}
      activeOpacity={0.8}
      onPress={onPress}
      className="flex-row items-center border-b py-2.5"
      style={{ borderColor: FIELD_COLORS.rule }}
    >
      <View className="flex-row items-center pr-2" style={{ width: NAME_COLUMN_WIDTH }}>
        <Text numberOfLines={1} className="shrink text-[13px]" style={{ color: closedNow ? FIELD_COLORS.orange : FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
          {fishName(entry.fish)}
        </Text>
        {caveat ? <ExceptionTag /> : null}
      </View>
      <View className="flex-1" style={{ height: 18 }}>
        <View className="absolute inset-0 flex-row">
          {MONTH_ABBR.map((month, index) => (
            <View
              key={month}
              className="flex-1"
              style={{ backgroundColor: index % 2 === 0 ? FIELD_COLORS.foam : "#EAF0EF", borderLeftWidth: index === 0 ? 0 : 1, borderColor: "#FFFFFF" }}
            />
          ))}
        </View>
        {closedSeasonSegments(entry.regulation).map(([start, end]) => (
          <View
            key={`${start}-${end}`}
            className="absolute items-center justify-center"
            style={{
              left: `${((start - 1) / DAYS_IN_YEAR) * 100}%`,
              width: `${((end - start + 1) / DAYS_IN_YEAR) * 100}%`,
              top: 2,
              bottom: 2,
              // 고시로 정해지는 금어기는 범위 전체가 금지가 아니어서 점선 테두리로만 그린다.
              backgroundColor: announced ? ORANGE_WASH : FIELD_COLORS.orange,
              borderWidth: announced ? 1.5 : 0,
              borderStyle: announced ? "dashed" : "solid",
              borderColor: FIELD_COLORS.orange,
              opacity: announced || closedNow ? 1 : 0.55,
            }}
          >
            {announced ? (
              <Text numberOfLines={1} className="text-[9px]" style={{ color: FIELD_COLORS.orange, fontFamily: bodyExtraBoldFont }}>
                중 1개월
              </Text>
            ) : null}
          </View>
        ))}
        <View className="absolute" style={{ left: `${todayRatio * 100}%`, top: -5, bottom: -5, width: 2, marginLeft: -1, backgroundColor: FIELD_COLORS.teal }} />
      </View>
    </TouchableOpacity>
  );
};

type SizeGroup = {
  key: string;
  isWeight: boolean;
  limitCm: number | null;
  limitLabel: string;
  method: string;
  entries: SizeLimitEntry[];
};

/** 같은 금지체장(길이·측정 기준)인 어종을 한 자에 묶는다. */
const groupSizeLimits = (sizes: SizeLimitEntry[]): SizeGroup[] => {
  const groups = new Map<string, SizeGroup>();
  for (const entry of sizes) {
    const isWeight = entry.regulation.regulation_type === "minimum_weight";
    const method = entry.regulation.measurement_method ?? (isWeight ? "체중" : DEFAULT_METHOD);
    const limitLabel = isWeight ? `${entry.regulation.min_weight_g ?? "-"}g` : entry.minSizeCm != null ? `${formatCm(entry.minSizeCm)}cm` : "-";
    const key = `${isWeight ? "w" : "l"}|${limitLabel}|${method}`;
    const group = groups.get(key) ?? { key, isWeight, limitCm: isWeight ? null : entry.minSizeCm, limitLabel, method, entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => {
    if (a.isWeight !== b.isWeight) return a.isWeight ? 1 : -1;
    return (a.limitCm ?? 0) - (b.limitCm ?? 0);
  });
};

const Ruler = ({ limitCm }: { limitCm: number }) => (
  <View style={{ height: 30 }}>
    <View className="absolute inset-x-0 top-0 border" style={{ height: 22, borderColor: FIELD_COLORS.ink, backgroundColor: FIELD_COLORS.creamLight }} />
    <View
      className="absolute left-0 top-0"
      style={{ width: `${Math.min(1, limitCm / RULER_MAX_CM) * 100}%`, height: 22, backgroundColor: ORANGE_WASH, borderRightWidth: 2, borderColor: FIELD_COLORS.orange }}
    />
    {Array.from({ length: RULER_MAX_CM + 1 }).map((_, cm) => {
      const major = cm % 10 === 0;
      const mid = cm % 5 === 0;
      return (
        <View
          key={cm}
          className="absolute top-0"
          style={{
            left: `${(cm / RULER_MAX_CM) * 100}%`,
            width: 1,
            height: major ? 12 : mid ? 8 : 4,
            backgroundColor: FIELD_COLORS.ink,
            opacity: cm === 0 || cm === RULER_MAX_CM ? 0 : 0.75,
          }}
        />
      );
    })}
    {/* 금지체장 선과 겹치는 눈금 숫자는 빼서 선이 글자를 가로지르지 않게 한다. */}
    {RULER_LABELS.filter((cm) => Math.abs(cm - limitCm) >= 2).map((cm) => (
      <Text
        key={cm}
        className="absolute text-[8px]"
        style={{ left: `${(cm / RULER_MAX_CM) * 100}%`, top: 11, marginLeft: -6, color: FIELD_COLORS.ink, fontFamily: monoFont }}
      >
        {cm}
      </Text>
    ))}
  </View>
);

const SizeGroupRow = ({ group, onOpenFish }: { group: SizeGroup; onOpenFish: (fish: Fish) => void }) => {
  const showMethod = group.isWeight || group.method !== DEFAULT_METHOD;
  return (
    <View className="border-b py-4" style={{ borderColor: FIELD_COLORS.rule }}>
      <View className="flex-row items-end">
        <Text style={{ color: FIELD_COLORS.orange, ...antonNumberStyle(30) }}>
          {group.limitLabel}
        </Text>
        <Text className="mb-1 ml-2 text-[13px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
          이하 방생
        </Text>
        {showMethod ? (
          <View className="mb-1 ml-2 border px-1.5 py-0.5" style={{ borderColor: FIELD_COLORS.ink }}>
            <Text className="text-[10px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
              {group.method} 기준
            </Text>
          </View>
        ) : null}
      </View>
      {group.limitCm != null ? (
        <View className="mt-2.5">
          <Ruler limitCm={group.limitCm} />
        </View>
      ) : null}
      <View className="mt-2 flex-row flex-wrap" style={{ gap: 8 }}>
        {group.entries.map((entry) => (
          <TouchableOpacity
            key={entry.regulation.id}
            accessibilityRole="button"
            accessibilityLabel={`${fishName(entry.fish)} ${group.method} ${group.limitLabel} 이하 방생. 규정 보기`}
            activeOpacity={0.8}
            onPress={() => onOpenFish(entry.fish)}
            className="flex-row items-center border bg-white pr-3"
            style={{ borderColor: FIELD_COLORS.rule }}
          >
            <SpeciesThumb fish={entry.fish} width={44} height={32} />
            <Text className="ml-2 text-[13px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
              {fishName(entry.fish)}
            </Text>
            {hasRegulationCaveat(entry.regulation) ? <ExceptionTag /> : null}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

/** 어종을 누르면 뜨는 규정 시트. 도감을 아직 못 연 사용자도 규정과 원문을 볼 수 있다. */
const RegulationSheet = ({
  fish,
  regulations,
  canOpenDex,
  onClose,
  onOpenDex,
  bottomInset,
}: {
  fish: Fish | null;
  regulations: FishRegulation[];
  canOpenDex: boolean;
  onClose: () => void;
  onOpenDex: () => void;
  bottomInset: number;
}) => (
  <Modal visible={Boolean(fish)} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable accessibilityLabel="닫기" onPress={onClose} className="flex-1" style={{ backgroundColor: "rgba(11, 39, 48, 0.45)" }} />
    {fish ? (
      <View className="bg-white px-5 pt-3" style={{ paddingBottom: bottomInset + 20 }}>
        <View className="mb-4 self-center" style={{ width: 40, height: 4, backgroundColor: FIELD_COLORS.rule }} />
        <View className="flex-row items-center">
          <SpeciesThumb fish={fish} width={88} height={64} />
          <View className="ml-4 min-w-0 flex-1">
            <Text className="text-[10px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
              FIELD 60 · {String(fish.catalog_sort_order ?? 0).padStart(2, "0")}
            </Text>
            <Text numberOfLines={1} className="mt-1 text-[26px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
              {fishName(fish)}
            </Text>
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} hitSlop={12} className="h-10 w-10 items-center justify-center">
            <FontAwesome name="close" size={18} color={FIELD_COLORS.ink} />
          </TouchableOpacity>
        </View>
        <View className="mt-4"><ArchiveRule ticks /></View>
        {regulations.map((regulation) => (
          <View key={regulation.id} className="mt-4 border-l-4 bg-white pl-3" style={{ borderLeftColor: FIELD_COLORS.orange }}>
            <Text className="text-[12px]" style={{ color: FIELD_COLORS.orange, fontFamily: bodyExtraBoldFont }}>
              {regulationLabel(regulation)}
              {isAnnouncedWindow(regulation) ? ` · ${announcedRangeLabel(regulation)}` : ""}
            </Text>
            <Text lineBreakStrategyIOS="hangul-word" className="mt-1 text-[15px] leading-6" style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}>
              {regulation.rule_text}
            </Text>
            <TouchableOpacity onPress={() => Linking.openURL(regulation.source_url)} className="mt-1.5 flex-row items-center self-start">
              <Text className="mr-1.5 text-[11px]" style={{ color: FIELD_COLORS.teal, fontFamily: bodySemiBoldFont }}>
                해양수산부 원문
              </Text>
              <FontAwesome name="external-link" size={10} color={FIELD_COLORS.teal} />
            </TouchableOpacity>
          </View>
        ))}
        {canOpenDex ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={onOpenDex}
            className="mt-6 flex-row items-center justify-center py-3.5"
            style={{ backgroundColor: FIELD_COLORS.teal }}
          >
            <Text className="mr-2 text-[15px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>
              도감에서 자세히 보기
            </Text>
            <FontAwesome name="long-arrow-right" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        ) : (
          <Text lineBreakStrategyIOS="hangul-word" className="mt-6 text-[12px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
            이 어종을 기록하면 도감에서 특징과 사진을 볼 수 있어요.
          </Text>
        )}
      </View>
    ) : null}
  </Modal>
);

const RegulationsScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { closedNow, upcoming, nextUp, seasons, sizes, regulations, isLoading, error, refetch } = useRegulationSummary();
  const { unlockedFishIds } = useUserCatches();
  const [sheetFish, setSheetFish] = useState<Fish | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const today = kstDate();
  const todayRatio = (dayOfYear({ month: today.month, day: today.day }) - 0.5) / DAYS_IN_YEAR;
  const weekday = WEEKDAY_ABBR[new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay()];
  const sizeGroups = useMemo(() => groupSizeLimits(sizes), [sizes]);
  const sources = useMemo(() => {
    const unique = new Map<string, string>();
    regulations.forEach((regulation) => unique.set(regulation.source_url, regulation.source_name));
    return [...unique.entries()];
  }, [regulations]);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  return (
    <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={FIELD_COLORS.teal} />}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <View className="bg-white px-5 pb-5" style={{ paddingTop: insets.top + 12 }}>
          <View className="flex-row items-center justify-between">
            <TouchableOpacity
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
              accessibilityRole="button"
              accessibilityLabel="뒤로 가기"
              className="h-11 w-11 items-center justify-center border"
              style={{ borderColor: FIELD_COLORS.rule }}
            >
              <FontAwesome name="long-arrow-left" size={21} color={FIELD_COLORS.ink} />
            </TouchableOpacity>
            <Text className="text-[10px] tracking-[1.5px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
              CLOSED SEASON · {today.year}
            </Text>
          </View>
          <View className="mt-4"><ArchiveRule ticks /></View>
          <Text className="mt-6 text-[40px] leading-[48px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
            금어기 달력
          </Text>
          <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-[14px] leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
            지금 잡아도 되는지, 몇 cm부터 가져갈 수 있는지 한 장에 모았습니다.
          </Text>
        </View>

        {/* 지금 금어기 */}
        <View className="px-5 pb-7 pt-6" style={{ backgroundColor: FIELD_COLORS.cream, borderTopWidth: 1, borderBottomWidth: 1, borderColor: FIELD_COLORS.ink }}>
          <View className="flex-row items-start justify-between">
            <View>
              <Text className="text-[10px] tracking-[1.8px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
                {MONTH_ABBR[today.month - 1]} {String(today.day).padStart(2, "0")} · {weekday}
              </Text>
              {isLoading ? (
                <ActivityIndicator className="mt-6 self-start" color={FIELD_COLORS.ink} />
              ) : (
                <FieldDateLine
                  color={closedNow.length > 0 ? FIELD_COLORS.orange : FIELD_COLORS.ink}
                  numberSize={92}
                  unitSize={34}
                  lineHeightRatio={1.1}
                  style={{ marginTop: 6 }}
                  parts={[
                    { kind: "number", value: String(closedNow.length) },
                    { kind: "unit", value: "종" },
                  ]}
                />
              )}
              <Text className="mt-1 text-[22px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
                지금 금어기
              </Text>
            </View>
            <View className="mt-4">
              <Stamp lines={closedNow.length > 0 ? ["CLOSED", "NOW"] : ["ALL", "CLEAR"]} color={closedNow.length > 0 ? FIELD_COLORS.orange : FIELD_COLORS.teal} />
            </View>
          </View>

          {error && regulations.length === 0 ? (
            <TouchableOpacity onPress={onRefresh} className="mt-5 border px-4 py-3" style={{ borderColor: FIELD_COLORS.rule, backgroundColor: FIELD_COLORS.paper }}>
              <Text className="text-[13px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
                규정 정보를 불러오지 못했습니다 · 눌러서 다시 시도
              </Text>
            </TouchableOpacity>
          ) : closedNow.length === 1 ? (
            <ClosedNowWideCard entry={closedNow[0]} onPress={() => setSheetFish(closedNow[0].fish)} />
          ) : closedNow.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 mt-5" contentContainerStyle={{ paddingHorizontal: 20 }}>
              {closedNow.map((entry) => (
                <ClosedNowCard key={entry.regulation.id} entry={entry} onPress={() => setSheetFish(entry.fish)} />
              ))}
            </ScrollView>
          ) : !isLoading ? (
            <Text lineBreakStrategyIOS="hangul-word" className="mt-4 text-[14px] leading-6" style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}>
              지금은 도감 60종 중 금어기인 어종이 없어요.
              {nextUp && nextUp.state.kind === "open" ? ` 다음은 ${fishName(nextUp.fish)}, ${nextUp.state.startsInDays}일 뒤 시작합니다.` : ""}
            </Text>
          ) : null}

          {upcoming.length > 0 ? (
            <View className="mt-6">
              <Text className="mb-2 text-[10px] tracking-[1.8px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
                COMING UP · 45 DAYS
              </Text>
              {upcoming.map((entry) =>
                entry.state.kind === "open" ? (
                  <TouchableOpacity
                    key={entry.regulation.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${fishName(entry.fish)} ${entry.state.startsInDays}일 뒤 금어기 시작. 규정 보기`}
                    onPress={() => setSheetFish(entry.fish)}
                    className="flex-row items-center border-t py-3"
                    style={{ borderColor: FIELD_COLORS.rule }}
                  >
                    <DayChip prefix="D" days={entry.state.startsInDays} tone="teal" />
                    <Text className="ml-3 flex-1 text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                      {fishName(entry.fish)}
                    </Text>
                    <Text className="text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
                      {isAnnouncedWindow(entry.regulation) ? announcedRangeLabel(entry.regulation) : `${formatMonthDay(entry.state.from)} 시작`}
                    </Text>
                  </TouchableOpacity>
                ) : null,
              )}
            </View>
          ) : null}
        </View>

        {/* 연중 금어기 지도 */}
        <View className="bg-white px-5 py-7">
          <SectionHead index="01 · YEAR MAP" title="한 해 금어기" caption="주황 띠가 잡으면 안 되는 기간, 청록 선이 오늘입니다." />
          <View className="flex-row">
            <View style={{ width: NAME_COLUMN_WIDTH }} />
            <View className="flex-1 flex-row">
              {MONTH_ABBR.map((month, index) => (
                <Text
                  key={month}
                  className="flex-1 text-center text-[9px]"
                  style={{ color: index === today.month - 1 ? FIELD_COLORS.teal : FIELD_COLORS.muted, fontFamily: monoFont }}
                >
                  {index + 1}
                </Text>
              ))}
            </View>
          </View>
          <View className="mt-1.5 border-t" style={{ borderColor: FIELD_COLORS.ink }}>
            {seasons.map((entry) => (
              <YearMapRow key={entry.regulation.id} entry={entry} todayRatio={todayRatio} onPress={() => setSheetFish(entry.fish)} />
            ))}
          </View>
          <View className="mt-3 flex-row flex-wrap items-center" style={{ rowGap: 6 }}>
            <View style={{ width: 14, height: 8, backgroundColor: FIELD_COLORS.orange }} />
            <Text lineBreakStrategyIOS="hangul-word" className="ml-1.5 mr-4 text-[11px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>금어기</Text>
            <View style={{ width: 14, height: 8, borderWidth: 1.5, borderStyle: "dashed", borderColor: FIELD_COLORS.orange, backgroundColor: ORANGE_WASH }} />
            <Text lineBreakStrategyIOS="hangul-word" className="ml-1.5 mr-4 text-[11px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>범위 중 고시 기간</Text>
            <View style={{ width: 2, height: 12, backgroundColor: FIELD_COLORS.teal }} />
            <Text lineBreakStrategyIOS="hangul-word" className="ml-1.5 mr-4 text-[11px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>오늘</Text>
            <View className="flex-row items-center">
              <ExceptionTag />
              <Text lineBreakStrategyIOS="hangul-word" className="ml-1.5 text-[11px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>지역·어업 방식에 따라 다름</Text>
            </View>
          </View>
        </View>

        <View className="mx-5"><ArchiveRule /></View>

        {/* 금지체장 */}
        <View className="bg-white px-5 py-7">
          <SectionHead index="02 · SIZE LIMIT" title="금지체장" caption="표시한 길이 이하는 잡자마자 놓아 줘야 합니다. 따로 적지 않은 길이는 전장(주둥이~꼬리 끝) 기준입니다." />
          <View className="border-t" style={{ borderColor: FIELD_COLORS.ink }}>
            {sizeGroups.map((group) => (
              <SizeGroupRow key={group.key} group={group} onOpenFish={setSheetFish} />
            ))}
          </View>
        </View>

        <View className="px-5 pt-6">
          <Text className="text-[10px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
            SOURCE
          </Text>
          {sources.map(([url, name]) => (
            <TouchableOpacity key={url} onPress={() => Linking.openURL(url)} className="mt-2 flex-row items-center">
              <Text lineBreakStrategyIOS="hangul-word" className="mr-2 flex-1 text-[12px] leading-5" style={{ color: FIELD_COLORS.teal, fontFamily: bodySemiBoldFont }}>
                {name}
              </Text>
              <FontAwesome name="external-link" size={11} color={FIELD_COLORS.teal} />
            </TouchableOpacity>
          ))}
          <Text lineBreakStrategyIOS="hangul-word" className="mt-3 text-[12px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
            도감 60종 중 여기에 없는 어종은 수산자원관리법 시행령(별표 1·2)에 국가 금어기·금지체장이 없습니다. 참고용 정보이며, 시·도 조례나 어업 방식에 따라 기간이 다를 수 있으니 '예외' 표시가 있는 어종은 원문을 확인하세요.
          </Text>
        </View>
      </ScrollView>
      <StatusBarCover />

      <RegulationSheet
        fish={sheetFish}
        regulations={regulationsForFish(regulations, sheetFish?.id)}
        canOpenDex={Boolean(sheetFish && unlockedFishIds.has(sheetFish.id))}
        onClose={() => setSheetFish(null)}
        onOpenDex={() => {
          const fish = sheetFish;
          setSheetFish(null);
          if (fish) router.push(`/fishes/${fish.id}`);
        }}
        bottomInset={insets.bottom}
      />
    </View>
  );
};

export default RegulationsScreen;
