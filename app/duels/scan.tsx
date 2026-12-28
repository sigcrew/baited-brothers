import FontAwesome from "@expo/vector-icons/FontAwesome";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Stack, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DuelButton } from "@/components/duels/DuelParts";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { useDuels } from "@/src/hooks/useDuels";
import { duelFailureMessage, parseDuelCodeFromScan } from "@/src/lib/duels";
import { FIELD_COLORS, bodyExtraBoldFont, bodyFont, monoFont } from "@/src/theme/fieldJournal";

/** 친구 폰의 대결 QR을 찍어 바로 참가한다. */
const DuelScanScreen = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { alert } = useFieldNotice();
  const { joinDuel } = useDuels();
  const [permission, requestPermission] = useCameraPermissions();
  const [joining, setJoining] = useState(false);
  const handled = useRef(false);

  const onScanned = async (data: string) => {
    if (handled.current) return;
    const code = parseDuelCodeFromScan(data);
    if (!code) return; // 대결 QR이 아니면 계속 찾는다.
    handled.current = true;
    setJoining(true);
    const result = await joinDuel(code);
    setJoining(false);
    if (result.ok && result.id) {
      router.replace({ pathname: "/duels/[id]", params: { id: result.id } });
      return;
    }
    await alert({
      eyebrow: "DUEL",
      title: "참가하지 못했어요",
      message: result.ok ? duelFailureMessage("unknown") : duelFailureMessage(result.reason, result.name),
    });
    if (!result.ok && result.reason === "busy" && result.id) {
      router.replace({ pathname: "/duels/[id]", params: { id: result.id } });
      return;
    }
    handled.current = false;
  };

  return (
    <View className="flex-1 bg-black">
      <Stack.Screen options={{ headerShown: false }} />
      {permission?.granted ? (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={joining ? undefined : ({ data }) => void onScanned(data)}
        />
      ) : (
        <View className="flex-1 items-center justify-center px-8">
          <Text lineBreakStrategyIOS="hangul-word" className="text-center text-[15px] leading-6 text-white" style={{ fontFamily: bodyFont }}>
            친구 폰의 대결 QR을 찍으려면 카메라 권한이 필요해요.
          </Text>
          <View className="mt-2 w-full">
            <DuelButton label="카메라 허용" onPress={() => void requestPermission()} />
          </View>
        </View>
      )}

      <View className="absolute left-0 right-0 flex-row items-center justify-between px-5" style={{ top: insets.top + 12 }}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/duels"))}
          accessibilityRole="button"
          accessibilityLabel="닫기"
          className="h-11 w-11 items-center justify-center border border-white"
        >
          <FontAwesome name="close" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <Text className="text-[10px] tracking-[1.5px] text-white" style={{ fontFamily: monoFont }}>
          SCAN DUEL QR
        </Text>
      </View>

      <View className="absolute left-0 right-0 items-center px-8" style={{ bottom: insets.bottom + 32 }}>
        {joining ? (
          <View className="flex-row items-center px-4 py-3" style={{ backgroundColor: FIELD_COLORS.teal }}>
            <ActivityIndicator color="#FFFFFF" />
            <Text className="ml-2 text-[14px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>
              위치를 확인하고 참가하는 중…
            </Text>
          </View>
        ) : (
          <Text lineBreakStrategyIOS="hangul-word" className="text-center text-[14px] leading-6 text-white" style={{ fontFamily: bodyFont }}>
            친구가 연 대결 화면의 QR을 비춰 주세요.
          </Text>
        )}
      </View>
    </View>
  );
};

export default DuelScanScreen;
