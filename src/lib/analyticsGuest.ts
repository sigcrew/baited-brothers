import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

/**
 * 설치마다 한 번 만드는 무작위 식별자. 로그인 전 이용 기록을 묶고, 같은 설치에서
 * 가입했는지를 잇는 데만 쓴다. 기기 고유값이 아니며 앱을 지우면 사라진다.
 */
export const ANALYTICS_GUEST_ID_KEY = "analytics-guest-id";
/** 운영·검수 계정으로 로그인한 적이 있는 기기. 로그아웃 뒤의 게스트 기록도 남기지 않는다. */
export const ANALYTICS_DEVICE_EXCLUDED_KEY = "analytics-device-excluded";

const GUEST_ID_PATTERN = /^[0-9a-f-]{16,64}$/;

let cachedGuestId: string | null = null;

export const getAnalyticsGuestId = async (): Promise<string | null> => {
  if (cachedGuestId) return cachedGuestId;
  try {
    const stored = await AsyncStorage.getItem(ANALYTICS_GUEST_ID_KEY);
    if (stored && GUEST_ID_PATTERN.test(stored)) {
      cachedGuestId = stored;
      return stored;
    }
    const created = Crypto.randomUUID().toLowerCase();
    await AsyncStorage.setItem(ANALYTICS_GUEST_ID_KEY, created);
    cachedGuestId = created;
    return created;
  } catch {
    // 저장소를 못 쓰면 실행마다 다른 값이 되어 방문 수가 부풀려진다. 차라리 안 남긴다.
    return null;
  }
};

export const isAnalyticsDeviceExcluded = async () => {
  try {
    return (await AsyncStorage.getItem(ANALYTICS_DEVICE_EXCLUDED_KEY)) === "1";
  } catch {
    return false;
  }
};

export const markAnalyticsDeviceExcluded = async () => {
  try {
    await AsyncStorage.setItem(ANALYTICS_DEVICE_EXCLUDED_KEY, "1");
  } catch {
    // 표시를 못 남겨도 계정 단위 제외는 서버 정책이 계속 지킨다.
  }
};

/** 테스트 전용: 메모리에 잡아 둔 값을 비운다. */
export const resetAnalyticsGuestCacheForTests = () => {
  cachedGuestId = null;
};
