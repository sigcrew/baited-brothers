import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

import { useAuth } from "@/src/contexts/AuthContext";
import { trackAnalyticsEvent } from "@/src/lib/analytics";

const NEW_VISIT_AFTER_MS = 30 * 60 * 1000;

export const AnalyticsLifecycle = () => {
  const { session, isLoading } = useAuth();
  const lastTrackedAt = useRef(0);

  const isSignedIn = Boolean(session?.user.id);

  // 로그인하지 않은 방문도 센다. 세션 복원이 끝나기 전에 보내면 로그인한 사용자가
  // 게스트로 기록되므로, 복원이 끝난 뒤에만 보낸다.
  const trackVisit = useCallback(() => {
    if (isLoading) return;
    const now = Date.now();
    if (now - lastTrackedAt.current < NEW_VISIT_AFTER_MS) return;
    lastTrackedAt.current = now;
    void trackAnalyticsEvent("app_opened", { signed_in: isSignedIn });
  }, [isLoading, isSignedIn]);

  useEffect(() => {
    trackVisit();
  }, [trackVisit]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") trackVisit();
    });
    return () => subscription.remove();
  }, [trackVisit]);

  return null;
};
