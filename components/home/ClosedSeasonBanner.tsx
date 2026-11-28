import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Text, TouchableOpacity, View } from "react-native";

import type { ClosedSeasonEntry } from "@/src/hooks/useFishRegulations";
import { formatMonthDay } from "@/src/lib/fishRegulations";
import { FIELD_COLORS, bodyExtraBoldFont, bodySemiBoldFont, monoFont } from "@/src/theme/fieldJournal";

const fishName = (entry: ClosedSeasonEntry) => entry.fish.name_ko ?? entry.fish.name;

/**
 * 홈 알림 목록의 금어기 한 줄. 지금 금어기가 있으면 해제까지 남은 날,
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
      activeOpacity={0.72}
      onPress={onPress}
      className="flex-row items-center py-3.5"
    >
      <View style={{ width: 20 }}>
        <View
          style={{
            width: 9,
            height: 9,
            borderRadius: 5,
            backgroundColor: isClosed ? FIELD_COLORS.orange : FIELD_COLORS.teal,
          }}
        />
      </View>
      <View className="ml-2 min-w-0 flex-1">
        <Text className="text-[9px] tracking-[1.6px]" style={{ color: isClosed ? FIELD_COLORS.orange : FIELD_COLORS.muted, fontFamily: monoFont }}>
          CLOSED SEASON
        </Text>
        <Text numberOfLines={1} className="mt-0.5 text-[15px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
          {title}
        </Text>
        <Text numberOfLines={1} className="mt-0.5 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
          {detail}
        </Text>
      </View>
      <Text className="mr-2 text-[13px]" style={{ color: isClosed ? FIELD_COLORS.orange : FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}>
        {days === 0 ? "D-DAY" : `D-${days}`}
      </Text>
      <FontAwesome name="angle-right" size={18} color={FIELD_COLORS.muted} />
    </TouchableOpacity>
  );
};
