import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useState } from "react";
import {
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getField60Illustration } from "@/src/data/field60Illustrations";
import type { Fish } from "@/src/hooks/useFishes";
import {
  getVerificationLabel,
  type CatchVerificationStatus,
} from "@/src/lib/catchRewards";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
  displayFont,
  monoFont,
} from "@/src/theme/fieldJournal";

type CatchCompletionViewProps = {
  fish: Fish | null;
  customSpeciesName?: string | null;
  isFirstDiscovery: boolean;
  isDevelopmentTest: boolean;
  isFileUpload: boolean;
  discoveredCount: number;
  verificationStatus: CatchVerificationStatus;
  verificationReason: string | null;
  sizeCm?: number;
  /** 방금 저장한 사진. 있으면 도감 그림 대신 이 사진을 크게 보여 준다. */
  photoUri?: string | null;
  onViewRecord: () => void;
  onViewEncyclopedia: () => void;
  onShare: () => void;
  onRecordAnother?: () => void;
  onGoHome: () => void;
  /** 출조 중에 기록했을 때 돌아갈 출조. 있으면 주 CTA가 출조로 바뀐다. */
  tripName?: string | null;
  onViewTrip?: () => void;
};

export type CompletionAction = {
  key: "trip" | "encyclopedia" | "record" | "share" | "another" | "home";
  label: string;
  variant: "primary" | "secondary" | "text";
};

/**
 * 완료 화면의 버튼 구성. 주 CTA는 하나다: 출조 중이면 그 출조로 돌아가고, 아니면
 * 새 어종은 도감, 기존 어종은 카드로 간다. 홈은 출조로 돌아갈 수 있을 때는 숨긴다.
 */
export const resolveCompletionActions = ({
  isFirstDiscovery,
  hasFish,
  tripName,
  canReturnToTrip,
  canRecordAnother,
}: {
  isFirstDiscovery: boolean;
  hasFish: boolean;
  tripName?: string | null;
  canReturnToTrip: boolean;
  canRecordAnother: boolean;
}): CompletionAction[] => {
  const detail: CompletionAction =
    isFirstDiscovery && hasFish
      ? { key: "encyclopedia", label: "도감 보기", variant: "text" }
      : { key: "record", label: "카드 보기", variant: "text" };
  const share: CompletionAction = { key: "share", label: "공유 카드 만들기", variant: "secondary" };

  if (canReturnToTrip) {
    const name = tripName?.trim();
    return [
      { key: "trip", label: name ? `${name} 출조로 돌아가기` : "출조 기록으로 돌아가기", variant: "primary" },
      share,
      ...(canRecordAnother ? [{ key: "another", label: "한 마리 더 기록하기", variant: "text" } as CompletionAction] : []),
      detail,
    ];
  }
  return [
    { ...detail, variant: "primary" },
    share,
    ...(canRecordAnother ? [{ key: "another", label: "한 마리 더 기록하기", variant: "text" } as CompletionAction] : []),
    { key: "home", label: "홈으로", variant: "text" },
  ];
};

const reasonMessage = (reason: string | null) => {
  switch (reason) {
    case "outside_service_area":
      return "대한민국 서비스 범위 밖에서 촬영된 사진입니다.";
    case "outside_coastal_zone":
      return "해안·근해 인증 범위 밖에서 촬영된 사진입니다.";
    case "location_accuracy_low":
      return "촬영 당시 위치 정확도가 인증 기준을 충족하지 못했습니다.";
    case "location_timestamp_stale":
      return "촬영 시점과 위치 측정 시점을 함께 확인하지 못했습니다.";
    case "location_mocked":
      return "가짜 위치 앱이 켜진 상태에서 잡은 위치라 현장 인증을 하지 않았습니다.";
    case "duplicate_image":
      return "이미 인증에 사용된 사진과 동일한 사진입니다.";
    case "capture_timestamp_invalid":
      return "사진 촬영 시각을 확인하지 못했습니다.";
    case "location_unavailable":
      return "사진에 촬영 위치 또는 시각 정보가 없습니다.";
    case "species_outside_catalog":
      return "도감 60종 밖 어종으로 일반 조과 카드에만 보관했습니다.";
    default:
      return "인증 조건을 확인하지 못해 일반 기록으로 보관했습니다.";
  }
};

const RAY_ANGLES = Array.from({ length: 16 }, (_, index) => index * 22.5);

const CompletionRule = ({ ticks = false }: { ticks?: boolean }) => (
  <View className="relative h-3 flex-row items-center">
    <View
      className="h-px flex-1"
      style={{ backgroundColor: FIELD_COLORS.rule }}
    />
    {ticks ? (
      <View className="absolute inset-x-0 top-1 flex-row justify-around">
        {Array.from({ length: 9 }, (_, index) => (
          <View
            key={index}
            className="w-px"
            style={{
              height: index === 4 ? 8 : 5,
              backgroundColor: FIELD_COLORS.rule,
            }}
          />
        ))}
      </View>
    ) : null}
  </View>
);

const DiscoveryRays = () => (
  <View pointerEvents="none" className="absolute inset-0">
    {RAY_ANGLES.map((angle, index) => (
      <View
        key={angle}
        className="absolute left-1/2 top-1/2 w-px"
        style={{
          height: index % 2 === 0 ? 34 : 22,
          marginLeft: -0.5,
          marginTop: -17,
          backgroundColor: FIELD_COLORS.teal,
          opacity: index % 2 === 0 ? 0.72 : 0.44,
          transform: [
            { rotate: `${angle}deg` },
            { translateY: -106 },
          ],
        }}
      />
    ))}
  </View>
);

const CompletionButton = ({
  label,
  variant,
  onPress,
}: {
  label: string;
  variant: "primary" | "secondary" | "text";
  onPress: () => void;
}) => {
  const primary = variant === "primary";
  const secondary = variant === "secondary";

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`items-center justify-center ${
        variant === "text" ? "mt-1 py-2" : "mt-2 min-h-12 border px-5 py-3"
      }`}
      style={{
        backgroundColor: primary ? FIELD_COLORS.teal : "transparent",
        borderColor: secondary ? FIELD_COLORS.teal : "transparent",
      }}
    >
      <Text
        className={variant === "text" ? "text-base" : "text-lg"}
        style={{
          color: primary ? "#fff" : FIELD_COLORS.teal,
          fontFamily: bodyExtraBoldFont,
          textDecorationLine: variant === "text" ? "underline" : "none",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

export const CatchCompletionView = ({
  fish,
  customSpeciesName,
  isFirstDiscovery,
  isDevelopmentTest,
  isFileUpload,
  discoveredCount,
  verificationStatus,
  verificationReason,
  sizeCm,
  photoUri,
  onViewRecord,
  onViewEncyclopedia,
  onShare,
  onRecordAnother,
  onGoHome,
  tripName,
  onViewTrip,
}: CatchCompletionViewProps) => {
  const actions = resolveCompletionActions({
    isFirstDiscovery,
    hasFish: Boolean(fish),
    tripName,
    canReturnToTrip: Boolean(onViewTrip),
    canRecordAnother: Boolean(onRecordAnother),
  });
  const actionHandlers: Record<CompletionAction["key"], (() => void) | undefined> = {
    trip: onViewTrip,
    encyclopedia: onViewEncyclopedia,
    record: onViewRecord,
    share: onShare,
    another: onRecordAnother,
    home: onGoHome,
  };
  const insets = useSafeAreaInsets();
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = Boolean(photoUri) && !photoFailed;
  const illustration = fish
    ? getField60Illustration(fish.catalog_sort_order, "color")
    : null;
  const displayName = fish?.name_ko ?? fish?.name ?? customSpeciesName ?? "어종 미확인";
  const scientificName = fish
    ? fish.name.split(/\s+/).slice(0, 2).join(" ")
    : "OUTSIDE FIELD 60";
  const discoveredCountLabel = String(discoveredCount).padStart(2, "0");
  const verificationLabel = getVerificationLabel(verificationStatus);
  const isGeneralRecord =
    verificationStatus === "general_record" ||
    verificationStatus === "unverified";
  const isMetadataVerified = verificationStatus === "metadata_verified";
  const isPending = verificationStatus === "pending";

  return (
    <View
      className="flex-1"
      style={{ flex: 1, backgroundColor: FIELD_COLORS.foam }}
    >
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 480,
          alignSelf: "center",
          backgroundColor: FIELD_COLORS.foam,
        }}
        contentContainerStyle={{
          flexGrow: 1,
          backgroundColor: FIELD_COLORS.foam,
          paddingTop: insets.top + 14,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 20,
        }}
      >
        <View className="items-center">
          <View
            className="h-12 w-12 items-center justify-center rounded-full border-[3px]"
            style={{ borderColor: FIELD_COLORS.teal }}
          >
            <FontAwesome name="check" size={22} color={FIELD_COLORS.teal} />
          </View>
          <Text
            className="mt-3 text-center text-[34px] leading-[41px]"
            style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}
          >
            {isFirstDiscovery ? "새로운 어종 발견!" : "조과 기록 완료"}
          </Text>
        </View>

        <View className="mt-3">
          <CompletionRule ticks />
        </View>

        <View
          className={`relative mt-1 items-center justify-center overflow-hidden border ${
            isFirstDiscovery ? "h-[238px]" : "h-[190px]"
          }`}
          style={{
            borderColor: FIELD_COLORS.rule,
            backgroundColor: FIELD_COLORS.tealWash,
          }}
        >
          {showPhoto ? (
            <>
              <Image
                source={{ uri: photoUri as string }}
                resizeMode="cover"
                style={{ width: "100%", height: "100%" }}
                onError={() => setPhotoFailed(true)}
                accessibilityLabel={`방금 기록한 ${displayName} 사진`}
              />
              {illustration ? (
                <View
                  className="absolute bottom-2 left-2 h-[46px] w-[72px] items-center justify-center border bg-white"
                  style={{ borderColor: FIELD_COLORS.rule }}
                >
                  <Image
                    source={illustration}
                    resizeMode="contain"
                    style={{ width: "92%", height: "92%" }}
                    accessible={false}
                  />
                </View>
              ) : null}
            </>
          ) : null}
          {!showPhoto && isFirstDiscovery ? <DiscoveryRays /> : null}
          {showPhoto ? null : illustration ? (
            <Image
              source={illustration}
              resizeMode="contain"
              style={{
                width: isFirstDiscovery ? "115%" : "125%",
                height: isFirstDiscovery ? "115%" : "125%",
              }}
              accessibilityLabel={`${displayName} 컬러 일러스트`}
            />
          ) : (
            <FontAwesome name="image" size={42} color={FIELD_COLORS.muted} />
          )}
        </View>

        <View className="items-center px-3 pt-4">
          <Text
            className="text-center text-[36px] leading-[42px]"
            style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}
          >
            {displayName}
          </Text>
          <Text
            className="mt-2 text-center text-[10px] uppercase tracking-[1.4px]"
            style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}
          >
            {scientificName}
          </Text>
        </View>

        <View
          className="mt-4 border-l-4 bg-white px-4 py-3"
          style={{
            // 일반 기록은 경고가 아니라 설명이므로 주황 대신 중립색을 쓴다.
            borderLeftColor: isGeneralRecord
              ? FIELD_COLORS.muted
              : FIELD_COLORS.teal,
          }}
        >
          <Text
            style={{
              color: FIELD_COLORS.ink,
              fontFamily: bodyExtraBoldFont,
            }}
          >
            {verificationLabel}
          </Text>
          <Text lineBreakStrategyIOS="hangul-word"
            className="mt-1 text-xs leading-5"
            style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}
          >
            {isMetadataVerified
              ? "사진의 촬영 위치가 연안으로 확인되었습니다. 도감·배지·개인 최대어에는 반영되며 랭킹에서는 제외됩니다."
              : isPending
                ? "서버에서 사진 위치와 중복 여부를 확인하고 있습니다."
                : isGeneralRecord
                  ? fish
                    ? `${reasonMessage(verificationReason)} 도감과 배지에는 반영되고 랭킹에서만 빠집니다.`
                    : reasonMessage(verificationReason)
                  : "촬영 당시 위치가 연안으로 확인되어 모든 인증 지표에 반영됩니다."}
          </Text>
        </View>

        {isFirstDiscovery ? (
          <View className="mt-4">
            <View className="flex-row items-center">
              <View
                className="h-px flex-1"
                style={{ backgroundColor: FIELD_COLORS.rule }}
              />
              <Text
                className="mx-4 text-[22px]"
                style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}
              >
                도감{" "}
                <Text style={{ color: FIELD_COLORS.orange }}>
                  {discoveredCountLabel}
                </Text>{" "}
                / 60
              </Text>
              <View
                className="h-px flex-1"
                style={{ backgroundColor: FIELD_COLORS.rule }}
              />
            </View>
            <Text lineBreakStrategyIOS="hangul-word"
              className="mt-3 text-center text-sm leading-6"
              style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}
            >
              처음 발견한 어종이 도감에 기록되었습니다.
            </Text>
          </View>
        ) : (
          <View className="mt-4 border-y" style={{ borderColor: FIELD_COLORS.rule }}>
            {sizeCm ? (
              <View
                className="flex-row items-center border-b px-4 py-3"
                style={{ borderColor: FIELD_COLORS.rule }}
              >
                <FontAwesome
                  name="arrows-h"
                  size={20}
                  color={FIELD_COLORS.teal}
                />
                <Text
                  className="ml-5 text-[26px]"
                  style={{
                    color: FIELD_COLORS.ink,
                    fontFamily: bodyExtraBoldFont,
                  }}
                >
                  {sizeCm} cm
                </Text>
              </View>
            ) : null}
            <View className="flex-row items-center px-4 py-3">
              <FontAwesome
                name={
                  isDevelopmentTest
                    ? "flask"
                    : isFileUpload
                      ? "upload"
                      : "camera"
                }
                size={21}
                color={FIELD_COLORS.orange}
              />
              <Text lineBreakStrategyIOS="hangul-word"
                className="ml-5 flex-1 text-sm leading-6"
                style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}
              >
                {isDevelopmentTest
                  ? "개발용 판별 결과가 확정되었습니다."
                  : isFileUpload
                    ? "사진 보관함에서 선택한 사진이 기록되었습니다."
                    : "사진과 위치 정보가 기록되었습니다."}
              </Text>
            </View>
          </View>
        )}

        {isDevelopmentTest ? (
          <Text lineBreakStrategyIOS="hangul-word"
            className="mt-3 text-center text-xs leading-5"
            style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}
          >
            개발용 테스트 결과이며 실제 조과와 도감에는 저장되지 않습니다.
          </Text>
        ) : null}

        <View className="mt-auto pt-5">
          <CompletionRule />
          {actions.map((action) => (
            <CompletionButton
              key={action.key}
              label={action.label}
              variant={action.variant}
              onPress={actionHandlers[action.key] ?? onGoHome}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
};
