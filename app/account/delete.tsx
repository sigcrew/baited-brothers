import { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FieldScreenHeader } from "@/components/design/FieldScreenHeader";
import { StatusBarCover } from "@/components/design/StatusBarCover";
import { useAuth } from "@/src/contexts/AuthContext";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
} from "@/src/theme/fieldJournal";

export default function DeleteAccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { deleteAccount } = useAuth();
  const [confirmation, setConfirmation] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const { alert } = useFieldNotice();
  const canDelete = confirmation.trim() === "계정 삭제";
  const handleDelete = async () => {
    if (!canDelete || isDeleting) return;
    setIsDeleting(true);
    const { appleRevocation, error } = await deleteAccount();
    setIsDeleting(false);
    if (error) {
      await alert({ eyebrow: "ACCOUNT · DELETE ERROR", title: "탈퇴하지 못했습니다", message: "잠시 후 다시 시도해 주세요." });
      return;
    }
    if (appleRevocation === "manual_action_required") {
      await alert({
        eyebrow: "ACCOUNT · APPLE CONNECTION",
        title: "Apple 연결도 해제해 주세요",
        message: "계정 데이터는 삭제되었습니다. iPhone 설정의 Apple 계정 → Apple로 로그인에서 낚시당한 녀석들을 선택해 연결을 직접 해제해 주세요.",
      });
      router.replace("/(auth)/login");
      return;
    }
    router.replace("/(auth)/login");
  };

  return (
    <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
    <ScrollView
      showsVerticalScrollIndicator={false}
      className="flex-1"
      style={{ backgroundColor: FIELD_COLORS.foam }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <FieldScreenHeader stamp="ACCOUNT · DELETE" title="계정 탈퇴" fallbackHref="/settings" />
      <View className="px-5">
      <Text lineBreakStrategyIOS="hangul-word"
        className="mt-5 text-sm leading-6"
        style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}
      >
        탈퇴하면 출조, 조과, 도감 해금 기록과 업로드한 사진이 삭제되며 복구할 수
        없습니다.
      </Text>
      <Text
        className="mt-8 text-sm"
        style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}
      >
        계속하려면 ‘계정 삭제’를 입력하세요.
      </Text>
      <TextInput
        accessibilityLabel="계정 삭제 확인 문구 입력"
        accessibilityHint="계속하려면 '계정 삭제'라고 입력합니다"
        value={confirmation}
        onChangeText={setConfirmation}
        editable={!isDeleting}
        autoCapitalize="none"
        className="mt-3 border bg-white px-4 py-4"
        style={{ borderColor: FIELD_COLORS.rule, color: FIELD_COLORS.ink }}
        placeholder="계정 삭제"
      />
      <TouchableOpacity
        disabled={!canDelete || isDeleting}
        onPress={handleDelete}
        className="mt-5 items-center py-4"
        style={{
          backgroundColor: canDelete ? FIELD_COLORS.red : FIELD_COLORS.locked,
        }}
      >
        {isDeleting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text className="text-white" style={{ fontFamily: bodyExtraBoldFont }}>
            모든 데이터 삭제 후 탈퇴
          </Text>
        )}
      </TouchableOpacity>
      </View>
    </ScrollView>
    <StatusBarCover />
    </View>
  );
}
