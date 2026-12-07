import AppModal from "@/components/common/AppModal";
import Button from "@/components/common/Button";
import { router, Tabs } from "expo-router";
import { useTheme } from "@/constants/theme";
import { getNotifications } from "@/services/notification.service";
import type { RootState } from "@/store";
import type { NotificationItem } from "@/types/notification";
import { useQuery } from "@tanstack/react-query";
import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useSelector } from "react-redux";

export default function CitizenLayout() {
  const theme = useTheme();
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth?.isAuthenticated ?? false,
  );
  const [authModalVisible, setAuthModalVisible] = useState(false);

  const { data: serverNotifications = [] } = useQuery<NotificationItem[]>({
    queryKey: ["notifications", "home"],
    queryFn: async () => {
      const res = await getNotifications(0, 20);
      return res.data?.content || [];
    },
    enabled: isAuthenticated,
    staleTime: 1000 * 30,
  });

  const unreadNotificationCount = useMemo(() => {
    if (!isAuthenticated) return 0;
    return serverNotifications.filter((n) => !n.isRead).length;
  }, [isAuthenticated, serverNotifications]);

  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.outline,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.outline + "30",
            borderTopWidth: 1,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            headerShown: false,
            title: "Home",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "home" : "home-outline"}
                size={size ?? 24} // Dùng size mặc định của hệ thống Tab truyền xuống
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="map"
          options={{
            headerShown: false,
            title: "Map",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "map" : "map-outline"}
                size={size ?? 24} // Dùng size mặc định của hệ thống Tab truyền xuống
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="notifications"
          listeners={{
            tabPress: (e) => {
              if (!isAuthenticated) {
                e.preventDefault();
                setAuthModalVisible(true);
              }
            },
          }}
          options={{
            headerShown: false,
            title: "Thông báo",
            tabBarIcon: ({ color, size, focused }) => (
              <View className="relative items-center justify-center">
                <Ionicons
                  name={focused ? "notifications" : "notifications-outline"}
                  size={size ?? 24}
                  color={color}
                />
                {unreadNotificationCount > 0 && (
                  <View
                    style={{ backgroundColor: theme.colors.danger }}
                    className="absolute -right-2 -top-1 min-w-[18px] h-[18px] items-center justify-center rounded-full px-1 border border-white"
                  >
                    <Text className="text-[10px] font-bold text-white leading-tight">
                      {unreadNotificationCount > 99
                        ? "99+"
                        : unreadNotificationCount}
                    </Text>
                  </View>
                )}
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="setting"
          options={{
            headerShown: false,
            title: "Setting",
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? "settings" : "settings-outline"}
                size={size ?? 24} // Dùng size mặc định của hệ thống Tab truyền xuống
                color={color}
              />
            ),
          }}
        />
      </Tabs>

      <AppModal
        visible={authModalVisible}
        title="Yêu cầu đăng nhập"
        description="Vui lòng đăng nhập tài khoản để xem và nhận các thông báo cứu hộ khẩn cấp của bạn."
        onClose={() => setAuthModalVisible(false)}
      >
        <Button
          title="Để sau"
          variant="outline"
          onPress={() => setAuthModalVisible(false)}
          className="flex-1"
        />
        <Button
          title="Đăng nhập"
          variant="primary"
          onPress={() => {
            setAuthModalVisible(false);
            router.push("/(auth)/login");
          }}
          className="flex-1"
        />
      </AppModal>
    </>
  );
}
