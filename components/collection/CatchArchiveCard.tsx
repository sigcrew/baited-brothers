import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useState } from "react";
import {
  Image,
  type ImageSourcePropType,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { getField60Illustration } from "@/src/data/field60Illustrations";
import { getShareCardNumber } from "@/src/lib/shareCard";
import type { UserCatch } from "@/src/hooks/useUserCatches";
import { getVerificationLabel } from "@/src/lib/catchRewards";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
  displayFont,
  monoFont,
} from "@/src/theme/fieldJournal";

type CatchArchiveCardProps = {
  item: UserCatch;
  variant: "compact" | "detail";
  /** 조과에 자기 장소 이름이 없을 때 보여 줄 이름(연결된 출조의 장소). */
  fallbackLocationName?: string;
  onLocationPress?: () => void;
  onMorePress?: () => void;
};

// 공유 조과 카드와 같은 종이·잉크·청록을 쓴다.
const CARD_COLORS = {
  paper: FIELD_COLORS.cream,
  ink: FIELD_COLORS.ink,
  teal: FIELD_COLORS.teal,
  orange: FIELD_COLORS.orange,
  wash: FIELD_COLORS.photo,
} as const;

const PAPER_TEXTURE = require("@/assets/images/design/catch-card-paper-texture.png");
const CATCH_STAMP_ASSETS = {
  general: require("@/assets/images/design/catch-stamps/catch-stamp-general.png"),
  verified: require("@/assets/images/design/catch-stamps/catch-stamp-verified.png"),
  corrected: require("@/assets/images/design/catch-stamps/catch-stamp-corrected.png"),
  pending: require("@/assets/images/design/catch-stamps/catch-stamp-pending.png"),
} satisfies Record<
  "general" | "verified" | "corrected" | "pending",
  ImageSourcePropType
>;

const formatCaughtAt = (iso: string) =>
  new Date(iso)
    .toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
    .replace(/\. /g, ".")
    .replace(/\.$/, "");

// 공유 카드와 같은 번호를 보여 준다(예전에는 해시 범위가 달라 같은 조과가 두 번호를 가졌다).
const getCardNumber = (id: string) => getShareCardNumber(id);

const getNormalizedMemo = (memo: string | null) => {
  const normalized = memo?.replace(/\s+/g, " ").trim();
  return normalized || null;
};

const PaperTexture = () => (
  <Image
    source={PAPER_TEXTURE}
    resizeMode="repeat"
    accessibilityIgnoresInvertColors
    style={{
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      width: "100%",
      height: "100%",
      opacity: 0.72,
    }}
  />
);

const VerificationMark = ({
  label,
  compact,
  corrected,
  general,
}: {
  label: string;
  compact: boolean;
  corrected: boolean;
  general: boolean;
}) => {
  const markLabel = corrected ? "사용자 정정" : label;
  const pending = label === "인증 확인 중";
  const size = compact ? 34 : 64;
  const source = corrected
    ? CATCH_STAMP_ASSETS.corrected
    : pending
      ? CATCH_STAMP_ASSETS.pending
      : general
        ? CATCH_STAMP_ASSETS.general
        : CATCH_STAMP_ASSETS.verified;

  return (
    <Image
      source={source}
      resizeMode="contain"
      accessibilityLabel={markLabel}
      accessibilityIgnoresInvertColors
      style={{
        width: size,
        height: size,
        transform: [{ rotate: corrected ? "-6deg" : "-7deg" }],
      }}
    />
  );
};

const RulerScale = ({
  sizeCm,
  compact,
}: {
  sizeCm: number | null;
  compact: boolean;
}) => {
  const maxCm = sizeCm == null ? 50 : Math.max(10, Math.ceil(sizeCm / 10) * 10);
  const ticks = Array.from({ length: maxCm + 1 }, (_, value) => value);
  const markerPercent =
    sizeCm == null ? null : Math.min(100, Math.max(0, (sizeCm / maxCm) * 100));

  return (
    <View
      style={{
        height: compact ? 31 : 48,
        borderBottomWidth: 1,
        borderColor: CARD_COLORS.teal,
      }}
    >
      <View style={{ height: compact ? 17 : 28, position: "relative" }}>
        {ticks.map((value) => {
          const major = value % 10 === 0;
          const middle = !major && value % 5 === 0;
          return (
            <View
              key={value}
              style={{
                position: "absolute",
                bottom: 0,
                left: `${(value / maxCm) * 100}%`,
                width: 1,
                height: compact
                  ? major
                    ? 10
                    : middle
                      ? 7
                      : 4
                  : major
                    ? 18
                    : middle
                      ? 13
                      : 8,
                backgroundColor: CARD_COLORS.ink,
                opacity: major ? 0.9 : 0.62,
              }}
            />
          );
        })}
        {markerPercent != null ? (
          <View
            accessibilityLabel={`입력 크기 ${sizeCm}센티미터`}
            style={{
              position: "absolute",
              bottom: 0,
              left: `${markerPercent}%`,
              width: compact ? 2 : 3,
              height: compact ? 15 : 25,
              marginLeft: compact ? -1 : -1.5,
              backgroundColor: CARD_COLORS.orange,
            }}
          />
        ) : null}
      </View>
      <View className="flex-row justify-between px-px">
        {Array.from({ length: maxCm / 10 + 1 }, (_, index) => index * 10).map(
          (value) => (
            <Text
              key={value}
              style={{
                color: CARD_COLORS.ink,
                fontFamily: monoFont,
                fontSize: compact ? 6 : 9,
                lineHeight: compact ? 10 : 14,
              }}
            >
              {value}
            </Text>
          ),
        )}
      </View>
    </View>
  );
};

const CardPhoto = ({
  item,
  illustration,
  compact,
}: {
  item: UserCatch;
  illustration: ImageSourcePropType | null;
  compact: boolean;
}) => {
  const [photoFailed, setPhotoFailed] = useState(false);
  const photoUrl = compact
    ? item.thumbnail_url ?? item.image_url
    : item.image_url ?? item.thumbnail_url;
  const showPhoto = Boolean(photoUrl) && !photoFailed;

  return (
    <View
      style={{
        aspectRatio: compact ? 1.22 : 1.38,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: CARD_COLORS.ink,
        backgroundColor: CARD_COLORS.wash,
      }}
    >
      {showPhoto ? (
        <Image
          source={{ uri: photoUrl! }}
          resizeMode="cover"
          onError={() => setPhotoFailed(true)}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            width: "100%",
            height: "100%",
          }}
          accessibilityLabel={`${item.fish?.name_ko ?? item.fish?.name ?? item.custom_species_name ?? "물고기"} 조과 사진`}
        />
      ) : illustration ? (
        <Image
          source={illustration}
          resizeMode="contain"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            width: "100%",
            height: "100%",
          }}
          accessibilityLabel={`${item.fish?.name_ko ?? item.fish?.name ?? item.custom_species_name ?? "물고기"} 컬러 일러스트`}
        />
      ) : (
        <View className="absolute inset-0 items-center justify-center">
          <FontAwesome name="image" size={compact ? 22 : 38} color={FIELD_COLORS.muted} />
        </View>
      )}
    </View>
  );
};

export const CatchArchiveCard = ({
  item,
  variant,
  fallbackLocationName,
  onLocationPress,
  onMorePress,
}: CatchArchiveCardProps) => {
  const compact = variant === "compact";
  const title =
    item.fish?.name_ko ??
    item.fish?.name ??
    item.custom_species_name ??
    "어종 미확인";
  const scientificName = (item.fish?.name ?? "OUTSIDE FIELD 60")
    .split(/\s+/)
    .slice(0, 2)
    .join(" ")
    .toUpperCase();
  const sizeCm = item.size_cm == null ? null : Number(item.size_cm);
  const illustration = getField60Illustration(
    item.fish?.catalog_sort_order ?? null,
    "color",
  );
  const memoExcerpt = getNormalizedMemo(item.memo);
  const location =
    item.location_name?.trim() || fallbackLocationName?.trim() || "위치 미기록";
  const date = formatCaughtAt(item.caught_at);
  const cardNumber = getCardNumber(item.id);
  const verificationLabel = getVerificationLabel(item.verification_status);
  const isGeneralRecord =
    item.verification_status === "general_record" ||
    item.verification_status === "unverified";
  const titleLength = Array.from(title.replace(/\s+/g, "")).length;
  const compactTitleFontSize = titleLength >= 4 ? 17 : titleLength === 3 ? 23 : 27;
  // 펼친 카드 이름 칸은 도장 자리 두 개를 빼면 약 210pt. 한글 한 자가 글자 크기만큼 차지한다.
  const detailTitleFontSize = Math.min(52, Math.floor(205 / Math.max(titleLength, 1)));
  const headerMetaLineHeight = compact ? 10 : 18;
  const stampSlotWidth = compact ? 36 : 68;

  return (
    <View
      style={{
        width: "100%",
        backgroundColor: CARD_COLORS.paper,
        borderWidth: compact ? 2 : 3,
        borderColor: CARD_COLORS.ink,
        padding: compact ? 4 : 7,
        overflow: "hidden",
      }}
    >
      <PaperTexture />
      <View
        style={{
          borderWidth: 1,
          borderColor: CARD_COLORS.teal,
          padding: compact ? 6 : 12,
        }}
      >
        <View
          className="flex-row items-center justify-between"
          style={{
            minHeight: compact ? 24 : 38,
            borderBottomWidth: 1,
            borderColor: CARD_COLORS.teal,
            marginBottom: compact ? 6 : 10,
          }}
        >
          {/* Android는 letterSpacing이 있는 텍스트의 폭을 실제보다 좁게 재서 "FIELD CAT…"으로
              자르거나 두 줄로 꺾는다. 줄바꿈 없는 공백으로 한 단어로 묶고 오른쪽에 여유를 준다. */}
          <Text
            style={{
              flexShrink: 0,
              paddingRight: compact ? 2 : 6,
              color: CARD_COLORS.ink,
              fontFamily: monoFont,
              fontSize: compact ? 7 : 15,
              lineHeight: compact ? 11 : 20,
              letterSpacing: compact ? 0.8 : 2.4,
              includeFontPadding: false,
            }}
          >
            {"FIELD\u00A0CATCH"}
          </Text>
          <View
            className="flex-row items-center"
            style={{ height: headerMetaLineHeight }}
          >
            <Text
              style={{
                color: CARD_COLORS.ink,
                fontFamily: monoFont,
                fontSize: compact ? 6 : 12,
                lineHeight: headerMetaLineHeight,
                letterSpacing: compact ? 0.4 : 1.2,
                includeFontPadding: false,
              }}
            >
              {cardNumber}
            </Text>
            {!compact && onMorePress ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="조과 카드 더보기"
                onPress={(event) => {
                  event.stopPropagation();
                  onMorePress();
                }}
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 6 }}
                className="items-center justify-center"
                style={{
                  height: headerMetaLineHeight,
                  minWidth: headerMetaLineHeight,
                  marginLeft: 4,
                }}
              >
                <FontAwesome
                  name="ellipsis-h"
                  size={14}
                  color={CARD_COLORS.teal}
                  style={
                    Platform.OS === "android" ? { marginTop: 1 } : undefined
                  }
                />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <CardPhoto item={item} illustration={illustration} compact={compact} />
        <RulerScale sizeCm={sizeCm} compact={compact} />

        {compact ? (
          <>
            <View
              className="mt-[7px] flex-row items-center"
              style={{ minHeight: 36 }}
            >
              <View style={{ width: stampSlotWidth }} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  flex: 1,
                  color: CARD_COLORS.ink,
                  fontFamily: displayFont,
                  fontSize: compactTitleFontSize,
                  lineHeight: 34,
                  textAlign: "center",
                }}
              >
                {title}
              </Text>
              <View
                style={{
                  width: stampSlotWidth,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <VerificationMark
                  label={verificationLabel}
                  compact
                  corrected={Boolean(item.species_corrected_at)}
                  general={isGeneralRecord}
                />
              </View>
            </View>
            <Text
              numberOfLines={1}
              style={{
                color: CARD_COLORS.teal,
                fontFamily: monoFont,
                fontSize: 6,
                lineHeight: 10,
                letterSpacing: 0.45,
                textAlign: "center",
              }}
            >
              {scientificName}
            </Text>
            <View
              className="mt-2 flex-row items-end justify-between border-t pt-2"
              style={{ borderColor: CARD_COLORS.teal }}
            >
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  color: CARD_COLORS.ink,
                  fontFamily: monoFont,
                  fontSize: 7,
                  lineHeight: 11,
                }}
              >
                {date}
              </Text>
              <Text
                style={{
                  color:
                    sizeCm == null ? FIELD_COLORS.muted : CARD_COLORS.orange,
                  fontFamily: bodyExtraBoldFont,
                  fontSize: sizeCm == null ? 7 : 15,
                  lineHeight: 18,
                }}
              >
                {sizeCm == null ? "SIZE N/R" : `${sizeCm} cm`}
              </Text>
            </View>
          </>
        ) : (
          <>
            <View
              className="items-center py-4"
              style={{
                borderBottomWidth: 1,
                borderColor: CARD_COLORS.teal,
              }}
            >
              <View className="w-full flex-row items-center">
                <View style={{ width: stampSlotWidth }} />
                <View className="flex-1 items-center">
                  <Text
                    // iOS 자동 축소(adjustsFontSizeToFit)가 이 자리에서 글자를 점처럼 줄여 버려서
                    // 작은 카드처럼 이름 길이로 크기를 정한다.
                    numberOfLines={1}
                    style={{
                      width: "100%",
                      color: CARD_COLORS.ink,
                      fontFamily: displayFont,
                      fontSize: detailTitleFontSize,
                      lineHeight: 62,
                      textAlign: "center",
                    }}
                  >
                    {title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={{
                      color: CARD_COLORS.ink,
                      fontFamily: monoFont,
                      fontSize: 12,
                      lineHeight: 18,
                      letterSpacing: 1.2,
                      textAlign: "center",
                    }}
                  >
                    {scientificName}
                  </Text>
                </View>
                <View
                  style={{
                    width: stampSlotWidth,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <VerificationMark
                    label={verificationLabel}
                    compact={false}
                    corrected={Boolean(item.species_corrected_at)}
                    general={isGeneralRecord}
                  />
                </View>
              </View>
            </View>

            <View style={{ position: "relative" }}>
              <View
                className="flex-row"
                style={{
                  minHeight: 114,
                  borderBottomWidth: 1,
                  borderColor: CARD_COLORS.teal,
                }}
              >
                <View className="w-[36%] items-center justify-center">
                  {illustration ? (
                    <Image
                      source={illustration}
                      resizeMode="contain"
                      style={{ width: "90%", height: 96 }}
                      accessibilityLabel={`${title} 컬러 일러스트`}
                    />
                  ) : (
                    <FontAwesome
                      name="image"
                      size={34}
                      color={FIELD_COLORS.muted}
                    />
                  )}
                </View>
                <View className="flex-1 items-center justify-center px-3">
                  <Text
                    style={{
                      color:
                        sizeCm == null ? FIELD_COLORS.muted : CARD_COLORS.ink,
                      fontFamily: bodyExtraBoldFont,
                      fontSize: sizeCm == null ? 17 : 41,
                      lineHeight: sizeCm == null ? 24 : 52,
                      textAlign: "center",
                    }}
                  >
                    {sizeCm == null ? "SIZE NOT RECORDED" : `${sizeCm} cm`}
                  </Text>
                </View>
              </View>

              <View
                className="flex-row items-center"
                style={{
                  minHeight: 46,
                  borderBottomWidth: 1,
                  borderColor: CARD_COLORS.teal,
                }}
              >
                <View className="w-[36%] flex-row items-center px-3">
                  <FontAwesome
                    name="calendar"
                    size={15}
                    color={CARD_COLORS.teal}
                  />
                  <Text
                    style={{
                      marginLeft: 9,
                      color: CARD_COLORS.ink,
                      fontFamily: monoFont,
                      fontSize: 11,
                    }}
                  >
                    {date}
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole={onLocationPress ? "button" : undefined}
                  accessibilityLabel={onLocationPress ? `${location} 지도에서 보기` : undefined}
                  disabled={!onLocationPress}
                  onPress={onLocationPress}
                  className="flex-1 flex-row items-center px-3"
                >
                  <FontAwesome
                    name="map-marker"
                    size={18}
                    color={CARD_COLORS.teal}
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      marginLeft: 9,
                      flex: 1,
                      color: CARD_COLORS.ink,
                      fontFamily: bodyExtraBoldFont,
                      fontSize: 13,
                    }}
                  >
                    {location}
                  </Text>
                  {onLocationPress ? (
                    <FontAwesome name="long-arrow-right" size={13} color={CARD_COLORS.orange} />
                  ) : null}
                </TouchableOpacity>
              </View>

              <View
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: "36%",
                  width: 1,
                  backgroundColor: CARD_COLORS.teal,
                }}
              />
            </View>

            {memoExcerpt ? (
              <View className="flex-row items-start px-3 py-3">
                <Text
                  style={{
                    width: 42,
                    color: CARD_COLORS.orange,
                    fontFamily: monoFont,
                    fontSize: 10,
                    letterSpacing: 0.8,
                  }}
                >
                  NOTE
                </Text>
                <Text lineBreakStrategyIOS="hangul-word"
                  numberOfLines={2}
                  style={{
                    flex: 1,
                    color: CARD_COLORS.ink,
                    fontFamily: bodyFont,
                    fontSize: 12,
                    lineHeight: 19,
                  }}
                >
                  {memoExcerpt}
                </Text>
              </View>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
};
