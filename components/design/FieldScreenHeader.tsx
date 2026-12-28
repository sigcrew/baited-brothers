import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useRouter, type Href } from "expo-router";
import { Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ArchiveRule } from "@/components/design/ArchiveRule";
import { FIELD_COLORS, bodyFont, displayFont, monoFont } from "@/src/theme/fieldJournal";

/**
 * 스택 화면의 머리: 네모 뒤로 버튼, 오른쪽 영문 스탬프, 눈금자, 큰 제목, 설명.
 * 영문 스탬프는 모노 글꼴 그대로 둔다.
 */
export const FieldScreenHeader = ({
  stamp,
  title,
  description,
  fallbackHref = "/(tabs)/profile",
}: {
  stamp: string;
  title: string;
  description?: string;
  /** 돌아갈 화면이 없을 때(딥링크로 바로 열렸을 때) 갈 곳. */
  fallbackHref?: Href;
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
        <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-[14px] leading-6" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
          {description}
        </Text>
      ) : null}
    </View>
  );
};
