import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useMemo, useState } from "react";
import { FlatList, RefreshControl, Text, TouchableOpacity, View } from "react-native";
import { BadgeDetailModal } from "@/components/badges/BadgeDetailModal";
import { FieldBadgeAsset } from "@/components/badges/FieldBadgeAsset";
import { BADGE_CATALOG, isBadgeUnlocked, type BadgeUnlockContext } from "@/src/data/badges";
import { buildBadgeRows, type BadgeCell } from "@/src/lib/badgeSections";
import { FIELD_COLORS, monoFont } from "@/src/theme/fieldJournal";

type Props = { insetsBottom: number; unlockContext: BadgeUnlockContext; isRefreshing?: boolean; onRefresh?: () => void };

export const BadgesPanel = ({ insetsBottom, unlockContext, isRefreshing = false, onRefresh }: Props) => {
  const [selectedBadgeIndex, setSelectedBadgeIndex] = useState<number | null>(null);
  const unlockedCount = BADGE_CATALOG.filter((badge) => isBadgeUnlocked(badge.id, unlockContext)).length;
  const selectedBadge = selectedBadgeIndex === null ? null : BADGE_CATALOG[selectedBadgeIndex];

  // 획득한 배지를 위 구역에, 잠긴 배지를 아래 구역에 둔다. 구역 안에서는 MRK 번호순.
  const rows = useMemo(
    () => buildBadgeRows(BADGE_CATALOG, (badge) => isBadgeUnlocked(badge.id, unlockContext)),
    [unlockContext],
  );

  const renderCell = (cell: BadgeCell<(typeof BADGE_CATALOG)[number]>, isRight: boolean) => {
    const { badge: item, index } = cell;
    const unlocked = isBadgeUnlocked(item.id, unlockContext);
    return <TouchableOpacity
      key={item.id}
      // 잠긴 배지도 열어 획득 조건을 볼 수 있게 한다(스크린리더 사용자도 조건을 알 수 있다).
      accessibilityRole="button"
      accessibilityLabel={unlocked ? `${item.title} 배지 상세 보기` : `${item.title} 배지, 잠김. 획득 조건 보기`}
      accessibilityState={{ selected: unlocked }}
      activeOpacity={0.72}
      onPress={() => setSelectedBadgeIndex(index)}
      className={`flex-1 px-3 py-6 ${isRight ? "border-l" : ""}`}
      style={{ borderColor: FIELD_COLORS.rule }}
    >
      <View className="mx-auto h-[148px] w-[148px] items-center justify-center"><FieldBadgeAsset badgeId={item.id} unlocked={unlocked} label={item.title} /></View>
      <View className="mt-2 flex-row items-center"><Text className="text-[17px] font-black" style={{ color: unlocked ? FIELD_COLORS.ink : FIELD_COLORS.muted }}>{item.title}</Text>{unlocked ? null : <FontAwesome name="lock" size={13} color={FIELD_COLORS.muted} style={{ marginLeft: 8 }} />}</View>
      <Text lineBreakStrategyIOS="hangul-word" className="mt-1 min-h-[36px] text-xs leading-5" style={{ color: FIELD_COLORS.muted }}>{unlocked ? item.description : "아직 잠겨 있어요"}</Text>
      <Text className="mt-3 text-[10px]" style={{ color: FIELD_COLORS.faint, fontFamily: monoFont }}>MRK-{String(index + 1).padStart(3, "0")}</Text>
    </TouchableOpacity>;
  };

  return <View className="flex-1">
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      contentContainerClassName="px-5"
      contentContainerStyle={{ paddingBottom: insetsBottom + 28 }}
      refreshControl={onRefresh ? <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={FIELD_COLORS.teal} /> : undefined}
      ListHeaderComponent={<View className="pt-5"><Text className="text-lg font-black" style={{ color: FIELD_COLORS.ink }}>획득한 배지 <Text style={{ color: FIELD_COLORS.teal }}>{unlockedCount} / {BADGE_CATALOG.length}</Text></Text></View>}
      renderItem={({ item: row }) => {
        if (row.type === "header") {
          const earned = row.kind === "earned";
          return <View
            accessibilityRole="header"
            accessibilityLabel={`${earned ? "획득한 배지" : "잠긴 배지"} ${row.count}개`}
            className={`flex-row items-center justify-between border-b pb-5 ${row.order === 1 ? "pt-5" : "pt-10"}`}
            style={{ borderColor: FIELD_COLORS.rule }}
          >
            <Text className="text-[12px] tracking-[1.6px]" style={{ color: FIELD_COLORS.ink, fontFamily: monoFont }}>FIELD MARKS {String(row.order).padStart(2, "0")}</Text>
            <Text className="text-[13px] font-black" style={{ color: earned ? FIELD_COLORS.teal : FIELD_COLORS.muted }}>{earned ? "획득" : "잠김"} {row.count}</Text>
          </View>;
        }
        return <View className="flex-row border-b" style={{ borderColor: FIELD_COLORS.rule }}>
          {renderCell(row.cells[0], false)}
          {row.cells[1] ? renderCell(row.cells[1], true) : <View className="flex-1 border-l" style={{ borderColor: FIELD_COLORS.rule }} />}
        </View>;
      }}
    />
    {selectedBadge && selectedBadgeIndex !== null ? <BadgeDetailModal
      badge={selectedBadge}
      badgeNumber={selectedBadgeIndex + 1}
      context={unlockContext}
      unlocked={isBadgeUnlocked(selectedBadge.id, unlockContext)}
      visible
      onClose={() => setSelectedBadgeIndex(null)}
    /> : null}
  </View>;
};
