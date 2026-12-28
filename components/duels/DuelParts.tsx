import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FieldScreenHeader } from "@/components/design/FieldScreenHeader";
import { FIELD_COLORS, bodyExtraBoldFont, bodyFont, displayFont, monoFont } from "@/src/theme/fieldJournal";

/** 대결 화면들의 머리. 다른 스택 화면과 같은 FieldScreenHeader를 쓴다. */
export const DuelScreenHeader = (props: {
  stamp: string;
  title: string;
  description?: string;
  fallbackHref: "/friends" | "/duels";
}) => <FieldScreenHeader {...props} />;

/** 대결·친구 화면이 예전 경로로 계속 가져다 쓴다. */
export { StatusBarCover } from "@/components/design/StatusBarCover";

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
      <Text lineBreakStrategyIOS="hangul-word" className="mt-0.5 text-[11px]" style={{ color: selected ? "#E6F4F1" : FIELD_COLORS.muted, fontFamily: bodyFont }}>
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
