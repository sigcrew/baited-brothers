import { useCallback, useMemo } from "react";

import { useAuth } from "@/src/contexts/AuthContext";
import {
  EMPTY_FRIEND_OVERVIEW,
  normalizeFriendCode,
  parseFriendOverview,
  parseFriendResult,
  type FriendActionResult,
  type FriendOverview,
} from "@/src/lib/friends";
import { createSharedResource } from "@/src/lib/sharedResource";
import { supabase } from "@/src/lib/supabase";

// 상대가 요청·수락하면 서버에서 바뀌므로 짧게 캐시한다.
export const friendOverviewResource = createSharedResource<FriendOverview>({
  name: "friend-overview",
  staleAfterMs: 15_000,
  load: async () => {
    const { data, error } = await supabase.rpc("get_friend_overview");
    if (error) throw error;
    return parseFriendOverview(data);
  },
});

const FAILED: FriendActionResult = { ok: false, reason: "unknown", name: null };

export const useFriends = () => {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const state = friendOverviewResource.useSharedResource(userId, EMPTY_FRIEND_OVERVIEW);

  const refresh = useCallback(async () => {
    if (userId) await friendOverviewResource.refetch(userId);
  }, [userId]);

  const requestFriend = useCallback(
    async (code: string): Promise<FriendActionResult> => {
      const { data, error } = await supabase.rpc("request_friend", { p_code: normalizeFriendCode(code) });
      if (error) return FAILED;
      await refresh();
      return parseFriendResult(data);
    },
    [refresh],
  );

  const respond = useCallback(
    async (friendId: string, accept: boolean): Promise<FriendActionResult> => {
      const { data, error } = await supabase.rpc("respond_friend_request", { p_user: friendId, p_accept: accept });
      if (error) return FAILED;
      await refresh();
      return parseFriendResult(data);
    },
    [refresh],
  );

  /** 친구 끊기·보낸 요청 취소·차단 풀기(block=false), 차단(block=true). */
  const remove = useCallback(
    async (friendId: string, block = false): Promise<FriendActionResult> => {
      const { data, error } = await supabase.rpc("remove_friend", { p_user: friendId, p_block: block });
      if (error) return FAILED;
      await refresh();
      return parseFriendResult(data);
    },
    [refresh],
  );

  return useMemo(
    () => ({
      overview: state.data,
      isLoading: state.isLoading,
      // 서버에 친구 기능이 아직 없을 때(마이그레이션 전) 화면이 "준비 중"으로 보이게 한다.
      isUnavailable: Boolean(userId) && Boolean(state.error),
      refresh,
      requestFriend,
      respond,
      remove,
    }),
    [refresh, remove, requestFriend, respond, state, userId],
  );
};
