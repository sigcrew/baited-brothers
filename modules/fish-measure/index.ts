import { requireOptionalNativeModule } from "expo-modules-core";

type FishMeasureNative = {
  isSupported(): boolean;
  hasLiDAR(): boolean;
  /** AR 측정 화면을 띄우고, 사용자가 확정한 전장(cm)을 돌려준다. 취소하면 null. */
  measure(): Promise<number | null>;
};

// iOS 빌드에만 들어 있다. Android·웹·테스트에서는 null이라 AR 버튼을 숨긴다.
const native = requireOptionalNativeModule<FishMeasureNative>("FishMeasure");

export const isArMeasureSupported = () => {
  try {
    return Boolean(native?.isSupported());
  } catch {
    return false;
  }
};

/** LiDAR 기기는 오차가 1cm 안팎이고, 없는 기기는 평면 인식에 기대서 더 크게 틀린다. */
export const arMeasureHasLiDAR = () => {
  try {
    return Boolean(native?.hasLiDAR());
  } catch {
    return false;
  }
};

export const measureFishLength = async (): Promise<number | null> => {
  if (!native) return null;
  const value = await native.measure();
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};
