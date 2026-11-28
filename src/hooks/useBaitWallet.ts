import { useCallback, useMemo } from "react";

import { useAuth } from "@/src/contexts/AuthContext";
import {
  DEFAULT_BAIT_RULES,
  EMPTY_WALLET,
  parseBaitRules,
  parseBuyResult,
  parseWallet,
  type BaitRules,
  type BaitWallet,
  type BuyResult,
  type CardThemeOffer,
} from "@/src/lib/bait";
import { createSharedResource } from "@/src/lib/sharedResource";
import { supabase } from "@/src/lib/supabase";

const EMPTY_OFFERS: CardThemeOffer[] = [];

// 지갑은 조과를 올릴 때마다 서버에서 바뀌므로 짧게 캐시한다.
export const baitWalletResource = createSharedResource<BaitWallet>({
  name: "bait-wallet",
  staleAfterMs: 10_000,
  load: async () => {
    const { data, error } = await supabase.rpc("get_bait_wallet");
    if (error) throw error;
    return parseWallet(data);
  },
});

// 테마 목록과 가격은 서버 표에서 온다(앱 업데이트 없이 가격·판매 기간을 바꿀 수 있게).
export const cardThemeOffersResource = createSharedResource<CardThemeOffer[]>({
  name: "card-theme-offers",
  staleAfterMs: 30 * 60 * 1_000,
  load: async () => {
    const { data, error } = await supabase
      .from("card_themes")
      .select("id, name, description, tier, price, sale_starts_at, sale_ends_at, sort_order")
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return (data ?? []) as CardThemeOffer[];
  },
});

// 지급 규칙(안내 문구용). 실제 지급은 서버가 하고, 앱은 같은 표를 읽어 보여 주기만 한다.
export const baitRulesResource = createSharedResource<BaitRules>({
  name: "bait-rules",
  staleAfterMs: 30 * 60 * 1_000,
  load: async () => {
    const { data, error } = await supabase.from("bait_rules").select("key, value");
    if (error) throw error;
    return parseBaitRules(data);
  },
});

/** 상점 안내에 쓸 지급 규칙. 서버에서 못 읽으면 앱에 든 기본값을 쓴다. */
export const useBaitRules = (): BaitRules =>
  baitRulesResource.useSharedResource("all", DEFAULT_BAIT_RULES).data;

export const useBaitWallet = () => {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const key = userId ?? "guest";
  const walletState = baitWalletResource.useSharedResource(userId ? key : null, EMPTY_WALLET);
  const offersState = cardThemeOffersResource.useSharedResource("all", EMPTY_OFFERS);

  const refresh = useCallback(() => {
    if (userId) void baitWalletResource.refetch(key);
  }, [key, userId]);

  const buyTheme = useCallback(
    async (themeId: string): Promise<BuyResult> => {
      const { data, error } = await supabase.rpc("buy_card_theme", { p_theme_id: themeId });
      if (error) return { ok: false, reason: "unknown" };
      const result = parseBuyResult(data);
      if (userId) await baitWalletResource.refetch(key);
      return result;
    },
    [key, userId],
  );

  /** 공유를 마친 뒤 하루 한 번 미끼를 받는다. 실패해도 공유에는 영향이 없다. */
  const claimShareBait = useCallback(async () => {
    if (!userId) return 0;
    const { data, error } = await supabase.rpc("claim_share_bait");
    if (error) return 0;
    if (typeof data === "number" && data > 0) void baitWalletResource.refetch(key);
    return typeof data === "number" ? data : 0;
  }, [key, userId]);

  return useMemo(
    () => ({
      wallet: walletState.data,
      offers: offersState.data,
      isLoading: walletState.isLoading || offersState.isLoading,
      // 서버에 상점이 아직 없을 때(마이그레이션 전) 화면이 "준비 중"으로 보이게 한다.
      isUnavailable: Boolean(offersState.error) || (Boolean(userId) && Boolean(walletState.error)),
      refresh,
      buyTheme,
      claimShareBait,
    }),
    [buyTheme, claimShareBait, offersState, refresh, userId, walletState],
  );
};
