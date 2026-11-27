import FontAwesome from "@expo/vector-icons/FontAwesome";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";

import { useBaitWallet } from "@/src/hooks/useBaitWallet";
import { arrangeShelf, usableThemeIds } from "@/src/lib/bait";
import { DEFAULT_CARD_THEME_ID, getCardTheme, isCardThemeId, type CardThemeId } from "@/src/theme/cardThemes";
import { FIELD_COLORS, bodyExtraBoldFont, monoFont } from "@/src/theme/fieldJournal";

const STORAGE_KEY = "share-card-theme";

/** 마지막으로 고른 공유 카드 테마. 가진 테마가 아니면 기본으로 돌아간다. */
export const useSelectedCardTheme = () => {
  const { wallet } = useBaitWallet();
  const [stored, setStored] = useState<CardThemeId>(DEFAULT_CARD_THEME_ID);

  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (isCardThemeId(value)) setStored(value);
    });
  }, []);

  const select = useCallback((id: CardThemeId) => {
    setStored(id);
    void AsyncStorage.setItem(STORAGE_KEY, id);
  }, []);

  const usable = usableThemeIds(wallet);
  const themeId: CardThemeId = usable.includes(stored) ? stored : DEFAULT_CARD_THEME_ID;
  return { themeId, select };
};

/** 공유 창의 테마 줄. 가진 테마는 바로 고르고, 잠긴 테마는 가격을 보여 주고 상점으로 보낸다. */
export const CardThemePicker = ({
  value,
  onChange,
  disabled = false,
  onOpenShop,
}: {
  value: CardThemeId;
  onChange: (id: CardThemeId) => void;
  disabled?: boolean;
  /** 상점으로 가기 전에 공유 창을 닫는 등 할 일 */
  onOpenShop?: () => void;
}) => {
  const router = useRouter();
  const { wallet, offers, isUnavailable } = useBaitWallet();
  // 서버 상점이 아직 없으면(마이그레이션 전) 기본 테마만 있는 셈이라 줄을 숨긴다.
  if (isUnavailable || offers.length === 0) return null;
  const shelf = arrangeShelf(offers, wallet).filter((item) => isCardThemeId(item.offer.id));

  const openShop = () => {
    onOpenShop?.();
    router.push("/shop");
  };

  return (
    <View style={{ width: "100%", marginBottom: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
        <Text style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont, fontSize: 14 }}>카드 테마</Text>
        <TouchableOpacity accessibilityRole="button" onPress={openShop} style={{ marginLeft: "auto", flexDirection: "row", alignItems: "center" }}>
          <Text style={{ color: FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont, fontSize: 12 }}>상점</Text>
          <FontAwesome name="long-arrow-right" size={12} color={FIELD_COLORS.teal} style={{ marginLeft: 4 }} />
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {shelf.map(({ offer, state }) => {
          const id = offer.id as CardThemeId;
          const theme = getCardTheme(id);
          const owned = state === "owned";
          const selected = owned && value === id;
          return (
            <TouchableOpacity
              key={id}
              accessibilityRole="button"
              accessibilityLabel={owned ? `${offer.name} 테마` : `${offer.name} 테마, 미끼 ${offer.price}개, 상점에서 사기`}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => (owned ? onChange(id) : openShop())}
              style={{
                width: 84,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? FIELD_COLORS.ink : FIELD_COLORS.rule,
                backgroundColor: "#FFFFFF",
                padding: 6,
                opacity: owned ? 1 : 0.78,
              }}
            >
              {/* 테마 견본: 종이 바탕 위에 잉크 테두리와 포인트 색 */}
              <View style={{ height: 40, backgroundColor: theme.paper, borderWidth: 2, borderColor: theme.ink, padding: 3 }}>
                <View style={{ flex: 1, backgroundColor: theme.photo ? theme.photoBackdrop : theme.paper, borderWidth: 1, borderColor: theme.rule, alignItems: "flex-end", justifyContent: "flex-end", padding: 2 }}>
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: theme.accent }} />
                </View>
                {!owned ? (
                  <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.45)" }}>
                    <FontAwesome name="lock" size={14} color={FIELD_COLORS.ink} />
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={1} style={{ marginTop: 5, color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont, fontSize: 11 }}>
                {offer.name}
              </Text>
              <Text style={{ marginTop: 1, color: owned ? FIELD_COLORS.teal : FIELD_COLORS.muted, fontFamily: monoFont, fontSize: 9 }}>
                {owned ? (selected ? "IN USE" : "OWNED") : state === "upcoming" ? "SOON" : `${offer.price} BAIT`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};
