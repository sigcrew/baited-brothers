import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Image, Text, TouchableOpacity, View } from "react-native";

import { getField60Illustration } from "@/src/data/field60Illustrations";
import type { ClosedSeasonEntry } from "@/src/hooks/useFishRegulations";
import { formatMonthDay } from "@/src/lib/fishRegulations";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodySemiBoldFont,
  displayFont,
  monoFont,
  antonNumberStyle
} from "@/src/theme/fieldJournal";

const fishName = (entry: ClosedSeasonEntry) => entry.fish.name_ko ?? entry.fish.name;

/**
 * 홈의 금어기 띠. 지금 금어기가 있으면 주황 도장과 해제까지 남은 날,
 * 없으면 다음 금어기를 보여 주고 금어기 달력으로 보낸다.
 */
export const ClosedSeasonBanner = ({
  closedNow,
  nextUp,
  onPress,
}: {
  closedNow: ClosedSeasonEntry[];
  nextUp: ClosedSeasonEntry | null;
  onPress: () => void;
}) => {
  const lead = closedNow[0] ?? null;
  const featured = lead ?? nextUp;
  if (!featured) return null;
  const illustration = getField60Illustration(featured.fish.catalog_sort_order, "color");
  const isClosed = lead?.state.kind === "closed";

  const title = isClosed
    ? closedNow.length > 1
      ? `${fishName(lead)} 외 ${closedNow.length - 1}종 금어기`
      : `지금은 ${fishName(lead)} 금어기`
    : `금어기 없음 · 다음은 ${fishName(featured)}`;
  const detail =
    featured.state.kind === "closed"
      ? `${formatMonthDay(featured.state.until)}까지 잡으면 안 돼요`
      : `${formatMonthDay(featured.state.from)}부터 금어기예요`;
  const days = featured.state.kind === "closed" ? featured.state.endsInDays : featured.state.startsInDays;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}. 금어기 달력 열기`}
      activeOpacity={0.88}
      onPress={onPress}
      className="overflow-hidden"
      style={{ backgroundColor: FIELD_COLORS.paper, borderWidth: 1, borderColor: isClosed ? FIELD_COLORS.orange : FIELD_COLORS.rule }}
    >
      <View className="flex-row items-stretch">
        <View className="w-[92px] items-center justify-center" style={{ backgroundColor: FIELD_COLORS.photo }}>
          {illustration ? (
            <Image source={illustration} style={{ width: 80, height: 58 }} resizeMode="contain" />
          ) : null}
          <View
            className="absolute border px-1.5"
            style={{
              top: 6,
              left: 6,
              borderColor: isClosed ? FIELD_COLORS.orange : FIELD_COLORS.teal,
              backgroundColor: FIELD_COLORS.paper,
              transform: [{ rotate: "-8deg" }],
            }}
          >
            <Text className="text-[8px] tracking-[1.2px]" style={{ color: isClosed ? FIELD_COLORS.orange : FIELD_COLORS.teal, fontFamily: monoFont }}>
              {isClosed ? "CLOSED" : "OPEN"}
            </Text>
          </View>
        </View>
        <View className="min-w-0 flex-1 px-4 py-3.5">
          <Text className="text-[9px] tracking-[1.6px]" style={{ color: isClosed ? FIELD_COLORS.orange : FIELD_COLORS.muted, fontFamily: monoFont }}>
            CLOSED SEASON
          </Text>
          <Text numberOfLines={1} className="mt-1 text-[17px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
            {title}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
            {detail}
          </Text>
        </View>
        <View className="items-center justify-center pr-4">
          <View className="items-center px-2 py-0.5" style={{ backgroundColor: isClosed ? FIELD_COLORS.orange : FIELD_COLORS.teal }}>
            <Text style={{ color: "#FFFFFF", ...antonNumberStyle(18) }}>
              {days === 0 ? "D-DAY" : `D-${days}`}
            </Text>
          </View>
          <View className="mt-2 flex-row items-center">
            <Text className="mr-1 text-[10px]" style={{ color: FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}>
              달력
            </Text>
            <FontAwesome name="long-arrow-right" size={12} color={FIELD_COLORS.teal} />
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};
