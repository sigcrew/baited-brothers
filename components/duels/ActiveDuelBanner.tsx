import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text, TouchableOpacity } from "react-native";

import { useDuels } from "@/src/hooks/useDuels";
import { duelBannerLine, pickBannerDuel } from "@/src/lib/duels";
import { FIELD_COLORS, bodyExtraBoldFont } from "@/src/theme/fieldJournal";

/** 홈 위쪽 띠: "대결 중 · 2시간 13분 남음 · 3 : 2". 진행 중·대기·확정 필요한 대결이 없으면 그리지 않는다. */
export const ActiveDuelBanner = () => {
  const router = useRouter();
  const { duels, isUnavailable } = useDuels();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const duel = isUnavailable ? null : pickBannerDuel(duels);
  if (!duel) return null;
  const line = duelBannerLine(duel, now);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${line}. 대결 화면 열기`}
      onPress={() => router.push({ pathname: "/duels/[id]", params: { id: duel.id } })}
      className="mx-4 mt-3 flex-row items-center px-4 py-3.5"
      style={{ backgroundColor: FIELD_COLORS.ink }}
    >
      <FontAwesome name="flag" size={15} color="#FFFFFF" />
      <Text numberOfLines={1} className="ml-3 flex-1 text-[14px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>
        {line}
      </Text>
      <FontAwesome name="angle-right" size={18} color="#FFFFFF" />
    </TouchableOpacity>
  );
};
