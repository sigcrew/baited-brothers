import 'react-native-gesture-handler';
// Supabase PKCE가 sha256 챌린지를 쓰도록 crypto.subtle을 먼저 채운다.
import '@/src/lib/webCryptoPolyfill';
import "../global.css";

import FontAwesome from '@expo/vector-icons/FontAwesome';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { AuthProvider } from '@/src/contexts/AuthContext';
import { FieldNoticeProvider } from '@/src/contexts/FieldNoticeContext';
import { AnalyticsLifecycle } from '@/src/components/AnalyticsLifecycle';
import { NotificationLifecycle } from '@/src/components/NotificationLifecycle';
import { PendingCatchLifecycle } from '@/src/components/PendingCatchLifecycle';
import { BlackHanSans_400Regular } from '@expo-google-fonts/black-han-sans';
import { Anton_400Regular } from '@expo-google-fonts/anton';
import { DoHyeon_400Regular } from '@expo-google-fonts/do-hyeon';
import { NotoSansKR_400Regular } from '@expo-google-fonts/noto-sans-kr/400Regular';
import { NotoSansKR_600SemiBold } from '@expo-google-fonts/noto-sans-kr/600SemiBold';
import { NotoSansKR_800ExtraBold } from '@expo-google-fonts/noto-sans-kr/800ExtraBold';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({
  duration: 300,
  fade: true,
});

const RootLayout = () => {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    BlackHanSans: BlackHanSans_400Regular,
    Anton: Anton_400Regular,
    DoHyeon: DoHyeon_400Regular,
    NotoSansKR: NotoSansKR_400Regular,
    NotoSansKR_600SemiBold,
    NotoSansKR_800ExtraBold,
    ...FontAwesome.font,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
};

const RootLayoutNav = () => {
  const colorScheme = useColorScheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <BottomSheetModalProvider>
          <FieldNoticeProvider>
            <AuthProvider>
              {/* 화면이 늘 밝은 배경이라 아이콘을 어둡게 고정한다. 기본값이면 Android 에서 흰 아이콘이 배경에 묻힌다. */}
              <StatusBar style="dark" />
              <AnalyticsLifecycle />
              <NotificationLifecycle />
              <PendingCatchLifecycle />
              <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
                <Stack>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                <Stack.Screen name="google-auth" options={{ headerShown: false }} />
                <Stack.Screen name="reset-password" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="record"
                  options={{ presentation: 'fullScreenModal', headerShown: false }}
                />
                <Stack.Screen name="trips/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="fishes/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="regulations" options={{ headerShown: false }} />
                <Stack.Screen name="year-stats" options={{ headerShown: false }} />
                <Stack.Screen name="shop" options={{ headerShown: false }} />
                <Stack.Screen name="friends" options={{ headerShown: false }} />
                <Stack.Screen name="duels/index" options={{ headerShown: false }} />
                <Stack.Screen name="duels/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="duels/scan" options={{ headerShown: false }} />
                <Stack.Screen
                  name="settings/feedback"
                  options={{ headerShown: false }}
                />
                <Stack.Screen name="settings/photo-contributions" options={{ headerShown: false }} />
                <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
                </Stack>
              </ThemeProvider>
            </AuthProvider>
          </FieldNoticeProvider>
        </BottomSheetModalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

export default RootLayout;
