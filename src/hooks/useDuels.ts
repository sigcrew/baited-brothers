import * as Location from "expo-location";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/src/contexts/AuthContext";
import {
  normalizeDuelCode,
  parseDuelDetail,
  parseDuelList,
  parseDuelResult,
  type DuelActionResult,
  type DuelDetail,
  type DuelSummary,
} from "@/src/lib/duels";
import { createSharedResource } from "@/src/lib/sharedResource";
import { supabase } from "@/src/lib/supabase";
import type { Database } from "@/src/types/database";

// 상대가 참가·인정·확정하면 서버에서 바뀌므로 짧게 캐시한다.
export const duelListResource = createSharedResource<DuelSummary[]>({
  name: "duel-list",
  staleAfterMs: 15_000,
  load: async () => {
    const { data, error } = await supabase.rpc("list_my_duels");
    if (error) throw error;
    return parseDuelList(data);
  },
});

const EMPTY: DuelSummary[] = [];
type DuelRpc = "open_duel" | "join_duel" | "cancel_duel" | "confirm_duel" | "review_duel_catch";
const failed = (reason = "unknown"): DuelActionResult => ({ ok: false, reason, id: null, name: null });

export type DuelPosition = { lat: number; lng: number; accuracyM: number | null; mocked: boolean | null };

/**
 * 대결을 열거나 참가할 때 쓰는 현재 위치. 정확도를 높여 한 번 잡는다.
 * mocked 는 Android 에서만 온다(iOS 는 null). 서버가 true 면 거절한다.
 */
export const getDuelPosition = async (): Promise<DuelPosition | { error: string }> => {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await Location.requestForegroundPermissionsAsync();
    }
    if (!permission.granted) return { error: "location_denied" };
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracyM: position.coords.accuracy ?? null,
      mocked: typeof position.mocked === "boolean" ? position.mocked : null,
    };
  } catch {
    return { error: "location_unavailable" };
  }
};

export const useDuels = () => {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const state = duelListResource.useSharedResource(userId, EMPTY);

  const refresh = useCallback(async () => {
    if (userId) await duelListResource.refetch(userId);
  }, [userId]);

  const call = useCallback(
    async <F extends DuelRpc>(fn: F, args: Database["public"]["Functions"][F]["Args"]): Promise<DuelActionResult> => {
      const { data, error } = await supabase.rpc(fn, args);
      if (error) return failed();
      await refresh();
      return parseDuelResult(data);
    },
    [refresh],
  );

  const openDuel = useCallback(
    async (options: { minutes: number; radiusM: number; targetFishId: string | null }): Promise<DuelActionResult> => {
      const position = await getDuelPosition();
      if ("error" in position) return failed(position.error);
      return call("open_duel", {
        p_lat: position.lat,
        p_lng: position.lng,
        p_accuracy_m: position.accuracyM,
        p_mocked: position.mocked,
        p_minutes: options.minutes,
        p_radius_m: options.radiusM,
        p_target_fish_id: options.targetFishId,
      });
    },
    [call],
  );

  const joinDuel = useCallback(
    async (code: string): Promise<DuelActionResult> => {
      const position = await getDuelPosition();
      if ("error" in position) return failed(position.error);
      return call("join_duel", {
        p_code: normalizeDuelCode(code),
        p_lat: position.lat,
        p_lng: position.lng,
        p_accuracy_m: position.accuracyM,
        p_mocked: position.mocked,
      });
    },
    [call],
  );

  const cancelDuel = useCallback((id: string) => call("cancel_duel", { p_duel: id }), [call]);
  const confirmDuel = useCallback((id: string) => call("confirm_duel", { p_duel: id }), [call]);
  const reviewCatch = useCallback(
    (id: string, catchId: string, accept: boolean) =>
      call("review_duel_catch", { p_duel: id, p_catch: catchId, p_accept: accept }),
    [call],
  );

  return useMemo(
    () => ({
      duels: state.data,
      isLoading: state.isLoading,
      // 서버에 대결 기능이 아직 없을 때(마이그레이션 전) 화면이 "준비 중"으로 보이게 한다.
      isUnavailable: Boolean(userId) && Boolean(state.error),
      refresh,
      openDuel,
      joinDuel,
      cancelDuel,
      confirmDuel,
      reviewCatch,
    }),
    [cancelDuel, confirmDuel, joinDuel, openDuel, refresh, reviewCatch, state, userId],
  );
};

/** 대결 하나. 진행 중에는 30초마다 다시 읽어 상대 점수를 따라간다. */
export const useDuel = (id: string | null) => {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [detail, setDetail] = useState<DuelDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    if (!userId || !id) return;
    const { data, error } = await supabase.rpc("get_duel", { p_duel: id });
    setIsLoading(false);
    if (error) return;
    const parsed = parseDuelDetail(data);
    setMissing(parsed == null);
    setDetail(parsed);
  }, [id, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const phase = detail?.phase;
  useEffect(() => {
    if (phase !== "live" && phase !== "open" && phase !== "tallying") return;
    const timer = setInterval(() => void load(), phase === "open" ? 5_000 : 30_000);
    return () => clearInterval(timer);
  }, [load, phase]);

  return { detail, isLoading, missing, reload: load };
};
