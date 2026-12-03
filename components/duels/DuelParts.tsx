import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ArchiveRule } from "@/components/design/ArchiveRule";
import { FIELD_COLORS, bodyExtraBoldFont, bodyFont, displayFont, monoFont } from "@/src/theme/fieldJournal";

/** 대결 화면들의 머리. 친구 화면과 같은 모양. 영문 스탬프는 모노 글꼴 그대로 둔다. */
export const DuelScreenHeader = ({
  stamp,
  title,
  description,
  fallbackHref,
}: {
  stamp: string;
  title: string;
  description?: string;
  fallbackHref: "/friends" | "/duels";
}) => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View className="bg-white px-5 pb-5" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center justify-between">
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace(fallbackHref))}
          accessibilityRole="button"
          accessibilityLabel="뒤로 가기"
          className="h-11 w-11 items-center justify-center border"
          style={{ borderColor: FIELD_COLORS.rule }}
        >
          <FontAwesome name="long-arrow-left" size={21} color={FIELD_COLORS.ink} />
        </TouchableOpacity>
        <Text className="text-[10px] tracking-[1.5px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
          {stamp}
        </Text>
      </View>
      <View className="mt-4">
        <ArchiveRule ticks />
      </View>
      <Text className="mt-6 text-[40px] leading-[48px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
        {title}
      </Text>
      {description ? (
        <Text className="mt-2 text-[14px] leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
          {description}
        </Text>
      ) : null}
    </View>
  );
};

/**
 * 상태바(시계) 자리를 가리는 흰 띠. 화면이 위로 스크롤될 때 내용이 시계 뒤로 비쳐 보이지 않게
 * ScrollView 바깥, 화면 맨 위에 고정한다. 대결·친구 화면이 같이 쓴다.
 */
export const StatusBarCover = ({ color = "#FFFFFF" }: { color?: string }) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top, backgroundColor: color, zIndex: 10 }}
    />
  );
};

export const DuelSectionHeader = ({ title, label }: { title: string; label: string }) => (
  <View className="mb-1 flex-row items-end justify-between">
    <Text className="text-[22px]" style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}>
      {title}
    </Text>
    <Text className="text-[10px] tracking-[1.4px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>
      {label}
    </Text>
  </View>
);

export const DuelSection = ({ children }: { children: ReactNode }) => (
  <View className="mt-3 bg-white px-5 pb-5 pt-5">{children}</View>
);

export const DuelChip = ({
  label,
  detail,
  selected,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ selected }}
    onPress={onPress}
    className="mb-2 mr-2 border px-3.5 py-2.5"
    style={{
      borderColor: selected ? FIELD_COLORS.teal : FIELD_COLORS.rule,
      backgroundColor: selected ? FIELD_COLORS.teal : "#FFFFFF",
    }}
  >
    <Text className="text-[14px]" style={{ color: selected ? "#FFFFFF" : FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
      {label}
    </Text>
    {detail ? (
      <Text className="mt-0.5 text-[11px]" style={{ color: selected ? "#E6F4F1" : FIELD_COLORS.muted, fontFamily: bodyFont }}>
        {detail}
      </Text>
    ) : null}
  </TouchableOpacity>
);

export const DuelButton = ({
  label,
  onPress,
  disabled,
  variant = "primary",
  icon,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "outline";
  icon?: React.ComponentProps<typeof FontAwesome>["name"];
  accessibilityLabel?: string;
}) => {
  const primary = variant === "primary";
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      className="mt-3 flex-row items-center justify-center border py-3.5"
      style={{
        borderColor: primary ? (disabled ? FIELD_COLORS.locked : FIELD_COLORS.teal) : FIELD_COLORS.ink,
        backgroundColor: primary ? (disabled ? FIELD_COLORS.locked : FIELD_COLORS.teal) : "transparent",
      }}
    >
      {icon ? <FontAwesome name={icon} size={15} color={primary ? "#FFFFFF" : FIELD_COLORS.ink} /> : null}
      <Text
        className={`${icon ? "ml-2 " : ""}text-[15px]`}
        style={{ color: primary ? "#FFFFFF" : FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};
