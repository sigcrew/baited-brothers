import Constants from "expo-constants";
import { Platform } from "react-native";

import { supabase } from "@/src/lib/supabase";
import type { Json, TablesInsert } from "@/src/types/database";
import {
  getAnalyticsGuestId,
  isAnalyticsDeviceExcluded,
  markAnalyticsDeviceExcluded,
} from "@/src/lib/analyticsGuest";
import {
  isGuestAnalyticsEvent,
  sanitizeAnalyticsProperties,
  type AnalyticsEventName,
  type AnalyticsProperties,
} from "@/src/lib/analyticsPolicy";
const sessionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
const analyticsExclusionCache = new Map<string, boolean>();

const isAnalyticsExcluded = async (userId: string) => {
  const cached = analyticsExclusionCache.get(userId);
  if (cached != null) return cached;

  const { data, error } = await supabase
    .from("user_profiles")
    .select("analytics_excluded")
    .eq("id", userId)
    .maybeSingle();

  // Delivery remains best-effort while a migration is rolling out or the
  // profile row is temporarily unavailable. The database insert policy is the
  // final enforcement layer for excluded accounts.
  if (error) return false;

  const excluded = data?.analytics_excluded === true;
  analyticsExclusionCache.set(userId, excluded);
  // 운영·검수 계정을 쓴 기기는 로그아웃한 뒤의 게스트 기록도 통계에서 뺀다.
  if (excluded) void markAnalyticsDeviceExcluded();
  return excluded;
};

/**
 * 이용 기록을 한 건 남긴다. 로그인한 사용자는 계정에, 로그인 전 사용자는 설치마다
 * 만든 무작위 guest_id에 묶인다. 게스트는 로그인 없이 볼 수 있는 화면의 이벤트만
 * 남기며, 그 밖의 이벤트는 보내지 않는다.
 */
export const trackAnalyticsEvent = async (
  eventName: AnalyticsEventName,
  properties: AnalyticsProperties = {},
) => {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const userId = session?.user.id ?? null;

    if (userId) {
      if (await isAnalyticsExcluded(userId)) return false;
    } else {
      // 개발 빌드의 게스트 기록은 실제 유입과 섞이면 구분할 방법이 없다.
      if (__DEV__ || !isGuestAnalyticsEvent(eventName)) return false;
      if (await isAnalyticsDeviceExcluded()) return false;
    }

    const guestId = await getAnalyticsGuestId();
    if (!userId && !guestId) return false;

    const payload: TablesInsert<"analytics_events"> = {
      user_id: userId,
      guest_id: guestId,
      session_id: sessionId,
      event_name: eventName,
      properties: sanitizeAnalyticsProperties(properties) as Json,
      app_version: Constants.expoConfig?.version ?? "unknown",
      build_number:
        Constants.expoConfig?.ios?.buildNumber ??
        Constants.expoConfig?.android?.versionCode?.toString() ??
        null,
      platform: Platform.OS,
    };

    const { error } = await supabase.from("analytics_events").insert(payload);
    if (error) throw error;
    return true;
  } catch (error) {
    if (__DEV__) {
      console.warn("[analytics] event delivery failed", eventName, error);
    }
    return false;
  }
};
