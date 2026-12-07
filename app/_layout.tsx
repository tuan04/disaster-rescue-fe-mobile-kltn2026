import { customToastConfig } from "@/components/common/CustomToast";
import FloatingMissionPiP from "@/components/map/FloatingMissionPiP";
import FloatingRescueChatBubble from "@/components/map/FloatingRescueChatBubble";
import { ColorTokens } from "@/constants/theme";
import { RescueChatBubbleProvider } from "@/contexts/RescueChatBubbleContext";
import { ActiveMissionProvider } from "@/hooks/useActiveMission";
import { clearTokens, getAccessToken } from "@/helpers/secureStore";
import { useForegroundLocationWatcher } from "@/hooks/useForegroundLocationWatcher";
import { useMySOSStatusWatcher } from "@/hooks/useMySOSStatusWatcher";
import { useNotificationSocket } from "@/hooks/useNotificationSocket";
import { useTeamLocationTracking } from "@/hooks/useTeamLocationTracking";
import { getCurrentUser } from "@/services/auth.service";
import { initSOSAutoSync } from "@/services/sos-sync.service";
import { getMyProfile } from "@/services/user.service";
import type { AppDispatch, RootState } from "@/store";
import { store } from "@/store";
import { login, logout, setProfile } from "@/store/authSlice";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { Stack, useRouter, useSegments } from "expo-router";
import { vars } from "nativewind";
import { useEffect } from "react";

import { View, Appearance } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { Provider, useDispatch, useSelector } from "react-redux";
import { getStoredTheme } from "@/helpers/themeStorage";
import { setTheme, syncSystemTheme } from "@/store/themeSlice";
import "../global.css";

const queryClient = new QueryClient();

const LIGHT_THEME_VARS = vars({
  "--primary": ColorTokens.light.primary,
  "--secondary": ColorTokens.light.secondary,
  "--background": ColorTokens.light.background,
  "--surface": ColorTokens.light.surface,
  "--border": ColorTokens.light.border,
  "--danger": ColorTokens.light.danger,
  "--success": ColorTokens.light.success,
  "--warning": ColorTokens.light.warning,
  "--text": ColorTokens.light.text,
  "--text-muted": ColorTokens.light.textMuted,
});

const DARK_THEME_VARS = vars({
  "--primary": ColorTokens.dark.primary,
  "--secondary": ColorTokens.dark.secondary,
  "--background": ColorTokens.dark.background,
  "--surface": ColorTokens.dark.surface,
  "--border": ColorTokens.dark.border,
  "--danger": ColorTokens.dark.danger,
  "--success": ColorTokens.dark.success,
  "--warning": ColorTokens.dark.warning,
  "--text": ColorTokens.dark.text,
  "--text-muted": ColorTokens.dark.textMuted,
});

export default function RootLayout() {
  return (
    <GestureHandlerRootView className="flex-1">
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          <Provider store={store}>
            <ActiveMissionProvider>
              <RescueChatBubbleProvider>
                <RootNavigator />
              </RescueChatBubbleProvider>
            </ActiveMissionProvider>
          </Provider>
        </QueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const isDark = useSelector((state: RootState) => state.theme?.isDark ?? false);
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const segments = useSegments();
  const user = useSelector((state: RootState) => state.auth?.user);
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth?.isAuthenticated,
  );

  // Khởi tạo và khôi phục lựa chọn giao diện sáng/tối từ storage
  useEffect(() => {
    const bootstrapTheme = async () => {
      const savedTheme = await getStoredTheme();
      if (savedTheme) {
        dispatch(setTheme(savedTheme));
      }
    };
    bootstrapTheme();
  }, [dispatch]);

  // Lắng nghe thay đổi theme từ hệ điều hành nếu người dùng để theo hệ thống
  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme: newScheme }) => {
      if (newScheme === "dark" || newScheme === "light") {
        dispatch(syncSystemTheme(newScheme));
      }
    });
    return () => sub.remove();
  }, [dispatch]);

  // Kích hoạt duy nhất 1 Foreground Location Watcher toàn cục
  useForegroundLocationWatcher();
  // kích hoạt theo dõi vị trí khi user có role LEADER
  useTeamLocationTracking();
  // Kích hoạt WebSocket STOMP lắng nghe thông báo thời gian thực từ notification-service
  useNotificationSocket();
  // Lắng nghe cập nhật trạng thái các ca cứu hộ của người dùng
  useMySOSStatusWatcher();

  // Tự động đồng bộ các yêu cầu SOS ngoại tuyến khi có kết nối mạng
  useEffect(() => {
    const cleanup = initSOSAutoSync();
    return () => {
      cleanup();
    };
  }, []);

  useEffect(() => {
    const bootstrapAuth = async () => {
      try {
        if (user || isAuthenticated) {
          return;
        }
        const token = await getAccessToken();
        if (!token) {
          dispatch(logout());
          return;
        }

        const response = await getCurrentUser(token);
        if (response.success && response.data) {
          let userData = response.data;

          try {
            const profileRes = await getMyProfile();
            if (profileRes.success && profileRes.data) {
              dispatch(setProfile(profileRes.data));
              // Đồng bộ teamId từ volunteerProfile vào user nếu user chưa có
              if (!userData.teamId && profileRes.data.volunteerProfile?.teamId) {
                userData = {
                  ...userData,
                  teamId: profileRes.data.volunteerProfile.teamId,
                };
              }
            }
          } catch (profileError) {
            console.warn("Could not fetch full profile on bootstrap:", profileError);
          }

          dispatch(login(userData));
          return;
        }

        await clearTokens();
        dispatch(logout());
      } catch {
        await clearTokens();
        dispatch(logout());
      }
    };

    bootstrapAuth();
  }, [dispatch, isAuthenticated, user]);

  useEffect(() => {
    const firstSegment = segments[0];
    const inAuthScreen = firstSegment === "(auth)";

    if (isAuthenticated && inAuthScreen) {
      router.replace("/(app)");
      return;
    }
  }, [isAuthenticated, router, segments]);

  return (
    <SafeAreaProvider>
      <View
        style={[{ flex: 1 }, isDark ? DARK_THEME_VARS : LIGHT_THEME_VARS]}
        className="flex-1 bg-background"
      >
        <BottomSheetModalProvider>
          <StatusBar
            style={isDark ? "light" : "dark"}
          />

          <View className="flex-1 bg-background">
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(app)" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(pages)" />
            </Stack>
          </View>

          <FloatingMissionPiP />
          <FloatingRescueChatBubble />

          <Toast config={customToastConfig} />
        </BottomSheetModalProvider>
      </View>
    </SafeAreaProvider>
  );
}
