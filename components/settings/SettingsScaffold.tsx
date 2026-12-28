import type { ReactNode } from "react";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FieldScreenHeader } from "@/components/design/FieldScreenHeader";
import { StatusBarCover } from "@/components/design/StatusBarCover";
import {
  FIELD_COLORS,
  bodyFont,
  bodySemiBoldFont,
} from "@/src/theme/fieldJournal";

export const SettingsScaffold = ({
  title,
  eyebrow,
  description,
  children,
}: {
  title: string;
  eyebrow: string;
  description?: string;
  children: ReactNode;
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
      <ScrollView
        className="flex-1"
        style={{ backgroundColor: FIELD_COLORS.foam }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 36 }}
      >
        <Stack.Screen options={{ headerShown: false }} />
        <FieldScreenHeader stamp={eyebrow} title={title} description={description} />
        {/* 좌우 여백은 머리와 같은 px-5. */}
        <View className="px-5">{children}</View>
      </ScrollView>
      <StatusBarCover />
    </View>
  );
};

export const SettingsLinkRow = ({
  icon,
  label,
  value,
  color = FIELD_COLORS.ink,
  onPress,
}: {
  icon: React.ComponentProps<typeof FontAwesome>["name"];
  label: string;
  value?: string;
  color?: string;
  onPress: () => void;
}) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    className="flex-row items-center border-b py-5"
    style={{ borderColor: FIELD_COLORS.rule }}
  >
    <View className="h-8 w-10 items-center justify-center">
      <FontAwesome name={icon} size={21} color={color} />
    </View>
    <View className="min-w-0 flex-1 px-2">
      <Text
        className="text-base"
        style={{ color, fontFamily: bodySemiBoldFont }}
      >
        {label}
      </Text>
      {value ? (
        <Text lineBreakStrategyIOS="hangul-word"
          className="mt-1 text-xs"
          style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}
        >
          {value}
        </Text>
      ) : null}
    </View>
    <FontAwesome name="long-arrow-right" size={20} color={color} />
  </TouchableOpacity>
);
