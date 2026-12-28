import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Stack, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBarCover } from "@/components/design/StatusBarCover";

import { ArchiveRule } from "@/components/design/ArchiveRule";
import { YearStatsShareCard } from "@/components/share/YearStatsShareCard";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { useBaitRules, useBaitWallet } from "@/src/hooks/useBaitWallet";
import { useFishingTrips } from "@/src/hooks/useFishingTrips";
import { useUserCatches } from "@/src/hooks/useUserCatches";
import {
  buildEarningGuide,
  earningCapNote,
  arrangeShelf,
  buyFailureMessage,
  displayBalance,
  formatSaleWindow,
  type CardThemeOffer,
  type ThemeShelfState,
} from "@/src/lib/bait";
import { computeYearStats, kstYearMonth } from "@/src/lib/yearStats";
import { getCardTheme, isCardThemeId, type CardThemeId } from "@/src/theme/cardThemes";
import {
  FIELD_COLORS,
  antonNumberStyle,
  bodyExtraBoldFont,
  bodyFont,
  bodySemiBoldFont,
  displayFont,
  monoFont,
} from "@/src/theme/fieldJournal";

const TIER_LABEL: Record<CardThemeOffer["tier"], string> = {
  default: "BASIC",
  starter: "STARTER",
  standard: "STANDARD",
  premium: "PREMIUM",
  seasonal: "SEASONAL",
  honor: "HONOR",
  legendary: "LEGENDARY",
};

const ThemeSwatch = ({ id, size = 54 }: { id: CardThemeId; size?: number }) => {
  const theme = getCardTheme(id);
  return (
    <View style={{ width: size, height: size * 1.3, backgroundColor: theme.paper, borderWidth: 2, borderColor: theme.ink, padding: 3 }}>
      <View style={{ flex: 1, borderWidth: 1, borderColor: theme.rule, padding: 3 }}>
        <View style={{ flex: 1, backgroundColor: theme.photo ? theme.photoBackdrop : theme.paper, borderWidth: 1, borderColor: theme.ink }} />
        <View style={{ marginTop: 3, height: 3, backgroundColor: theme.ink }} />
        <View style={{ marginTop: 2, width: "50%", height: 3, backgroundColor: theme.accent }} />
      </View>
    </View>
  );
};

const ShelfAction = ({
  state,
  price,
  canAfford,
  busy,
  previewing,
  onBuy,
}: {
  state: ThemeShelfState;
  price: number;
  canAfford: boolean;
  busy: boolean;
  previewing: boolean;
  onBuy: () => void;
}) => {
  if (state === "owned") {
    return (
      <View className="flex-row items-center">
        <FontAwesome name="check" size={12} color={FIELD_COLORS.teal} />
        <Text className="ml-1.5 text-[12px]" style={{ color: FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}>
          보유
        </Text>
      </View>
    );
  }
  if (state === "upcoming") {
    return (
      <Text className="text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyExtraBoldFont }}>
        곧 판매
      </Text>
    );
  }
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`미끼 ${price}개로 사기`}
      disabled={busy}
      onPress={onBuy}
      className="flex-row items-center px-3 py-2"
      style={{
        backgroundColor: canAfford ? (previewing ? FIELD_COLORS.orange : FIELD_COLORS.teal) : FIELD_COLORS.paper,
        borderWidth: canAfford ? 0 : 1,
        borderColor: FIELD_COLORS.rule,
        opacity: busy ? 0.6 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={canAfford ? "#FFFFFF" : FIELD_COLORS.ink} />
      ) : (
        <Text style={{ color: canAfford ? "#FFFFFF" : FIELD_COLORS.muted, ...antonNumberStyle(15) }}>{price}</Text>
      )}
      <Text className="ml-1 text-[11px]" style={{ color: canAfford ? "#FFFFFF" : FIELD_COLORS.muted, fontFamily: bodyExtraBoldFont }}>
        미끼
      </Text>
    </TouchableOpacity>
  );
};

const ShopScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { alert, confirm, toast } = useFieldNotice();
  const { wallet, offers, isLoading, isUnavailable, refresh, buyTheme } = useBaitWallet();
  const baitRules = useBaitRules();
  const { catches } = useUserCatches();
  const { trips } = useFishingTrips();
  const [previewId, setPreviewId] = useState<CardThemeId>("dawn");
  const [buyingId, setBuyingId] = useState<string | null>(null);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const balance = displayBalance(wallet);
  const shelf = useMemo(() => arrangeShelf(offers, wallet).filter((item) => isCardThemeId(item.offer.id)), [offers, wallet]);
  // 미리보기는 내 올해 기록으로 그린다.
  const stats = useMemo(() => computeYearStats(catches, trips, kstYearMonth(Date.now()).year), [catches, trips]);
  const previewWidth = Math.min(windowWidth - 120, 260);
  const previewOffer = shelf.find((item) => item.offer.id === previewId)?.offer ?? null;

  const buy = async (offer: CardThemeOffer) => {
    if (balance < offer.price) {
      await alert({
        eyebrow: "BAIT SHOP",
        title: `미끼가 ${offer.price - balance}개 모자라요`,
        message: `${offer.name} 테마는 미끼 ${offer.price}개예요. 조과를 기록하고 출조를 마치면 미끼가 모여요. 모으는 방법은 아래 안내를 보세요.`,
      });
      return;
    }
    const ok = await confirm({
      eyebrow: "BAIT SHOP",
      title: `${offer.name} 테마를 살까요?`,
      message: `미끼 ${offer.price}개를 써요. 사고 나면 남는 미끼는 ${balance - offer.price}개예요.`,
      confirmLabel: "사기",
      cancelLabel: "취소",
    });
    if (!ok) return;
    setBuyingId(offer.id);
    const result = await buyTheme(offer.id);
    setBuyingId(null);
    if (result.ok) {
      toast(`${offer.name} 테마를 얻었어요. 공유 창에서 골라 보세요.`);
      return;
    }
    await alert({
      eyebrow: "BAIT SHOP · ERROR",
      title: "살 수 없어요",
      message: buyFailureMessage(result.reason, offer.price, result.balance),
    });
  };

  return (
    <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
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
              BAIT SHOP
            </Text>
          </View>
          <View className="mt-4">
            <ArchiveRule ticks />
          </View>
          <Text className="mt-6 text-[40px] leading-[48px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
            미끼 상점
          </Text>
          <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-[14px] leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
            바다에서 모은 미끼로 공유 카드를 꾸며 보세요.
          </Text>
        </View>

        {/* 잔액 */}
        <View className="mx-5 mt-5 flex-row items-center border px-4 py-4" style={{ borderColor: FIELD_COLORS.ink, backgroundColor: FIELD_COLORS.cream }}>
          <View className="flex-1">
            <Text className="text-[10px] tracking-[1.6px]" style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}>
              MY BAIT
            </Text>
            <View className="flex-row items-end">
              {isLoading && !isUnavailable ? (
                <ActivityIndicator className="mt-3 self-start" color={FIELD_COLORS.ink} />
              ) : (
                <Text style={{ color: FIELD_COLORS.orange, ...antonNumberStyle(48) }}>{isUnavailable ? "-" : balance}</Text>
              )}
              <Text className="mb-3 ml-1.5 text-[16px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
                미끼
              </Text>
            </View>
          </View>
          <Text lineBreakStrategyIOS="hangul-word" className="w-[150px] text-right text-[12px] leading-[18px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
            {isUnavailable ? "상점을 준비하고 있어요." : "조과·출조를 기록하면\n자동으로 쌓여요."}
          </Text>
        </View>

        {isUnavailable ? null : (
          <>
            {/* 미리보기 */}
            <View className="mt-6 items-center px-5">
              <View className="mb-3 w-full flex-row items-end justify-between">
                <Text className="text-[22px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
                  {previewOffer?.name ?? "새벽 바다"}
                </Text>
                <Text className="text-[10px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
                  PREVIEW · MY {stats.year}
                </Text>
              </View>
              <View style={{ shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
                <YearStatsShareCard stats={stats} width={previewWidth} themeId={previewId} />
              </View>
              {previewOffer?.description ? (
                <Text lineBreakStrategyIOS="hangul-word" className="mt-3 text-center text-[13px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                  {previewOffer.description}
                </Text>
              ) : null}
            </View>

            {/* 테마 목록 */}
            <View className="mt-6 bg-white px-5 pb-2 pt-5">
              <View className="mb-1 flex-row items-end justify-between">
                <Text className="text-[22px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
                  카드 테마
                </Text>
                <Text className="text-[10px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
                  {shelf.length} THEMES
                </Text>
              </View>
              {shelf.map(({ offer, state }) => {
                const id = offer.id as CardThemeId;
                const previewing = previewId === id;
                const saleWindow = formatSaleWindow(offer);
                return (
                  <TouchableOpacity
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={`${offer.name} 미리보기`}
                    accessibilityState={{ selected: previewing }}
                    activeOpacity={0.85}
                    onPress={() => setPreviewId(id)}
                    className="flex-row items-center border-b py-3.5"
                    style={{ borderColor: FIELD_COLORS.rule }}
                  >
                    <View style={{ borderWidth: 2, borderColor: previewing ? FIELD_COLORS.orange : "transparent", padding: 2 }}>
                      <ThemeSwatch id={id} size={44} />
                    </View>
                    <View className="ml-3.5 min-w-0 flex-1">
                      <Text className="text-[9px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
                        {TIER_LABEL[offer.tier]}
                      </Text>
                      <Text numberOfLines={1} className="mt-0.5 text-[17px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                        {offer.name}
                      </Text>
                      <Text numberOfLines={1} className="mt-0.5 text-[12px]" style={{ color: saleWindow ? FIELD_COLORS.orange : FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
                        {saleWindow ?? offer.description}
                      </Text>
                    </View>
                    <ShelfAction
                      state={state}
                      price={offer.price}
                      canAfford={balance >= offer.price}
                      busy={buyingId === offer.id}
                      previewing={previewing}
                      onBuy={() => {
                        setPreviewId(id);
                        void buy(offer);
                      }}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* 모으는 방법 */}
        <View className="mt-3 bg-white px-5 pb-4 pt-5">
          <View className="mb-2 flex-row items-end justify-between">
            <Text className="text-[22px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
              미끼 모으는 법
            </Text>
            <Text className="text-[10px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
              HOW TO EARN
            </Text>
          </View>
          {buildEarningGuide(baitRules).map((row) => (
            <View key={row.label} className="flex-row items-center border-b py-3" style={{ borderColor: FIELD_COLORS.rule }}>
              <View className="min-w-0 flex-1">
                <Text className="text-[14px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
                  {row.label}
                </Text>
                <Text lineBreakStrategyIOS="hangul-word" className="mt-0.5 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                  {row.note}
                </Text>
              </View>
              <Text style={{ color: FIELD_COLORS.orange, ...antonNumberStyle(20) }}>{row.amount}</Text>
            </View>
          ))}
          <Text lineBreakStrategyIOS="hangul-word" className="mt-3 text-[12px] leading-5" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
            {earningCapNote(baitRules)}
          </Text>
        </View>
      </ScrollView>
      <StatusBarCover />
    </View>
  );
};

export default ShopScreen;
