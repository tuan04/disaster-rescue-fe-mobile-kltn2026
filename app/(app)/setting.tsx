import Button from "@/components/common/Button";
import ScreenContainer from "@/components/common/ScreenContainer";
import ChangePasswordModal from "@/components/settings/ChangePasswordModal";
import SettingItem from "@/components/settings/SettingItem";
import SettingSection from "@/components/settings/SettingSection";
import UpgradeRescuerModal from "@/components/settings/UpgradeRescuerModal";
import UserProfileModal from "@/components/settings/UserProfileModal";
import { ColorTokens, useTheme } from "@/constants/theme";
import { clearTokens, getAccessToken, getRefreshToken } from "@/helpers/secureStore";
import { useMyProfileQuery } from "@/hooks/queries/useUserQueries";
import { logoutAccount } from "@/services/auth.service";
import type { RootState } from "@/store";
import { logout } from "@/store/authSlice";
import { setTheme } from "@/store/themeSlice";
import { Ionicons } from "@expo/vector-icons";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Alert,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";

export default function Setting() {
  const theme = useTheme();
  const dispatch = useDispatch();

  const user = useSelector((state: RootState) => state.auth.user);
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );

  // Fetch profile via React Query nếu đã đăng nhập
  const { data: profile } = useMyProfileQuery(isAuthenticated);

  // State userRole (lấy theo profile / user đăng nhập hoặc mặc định "CITIZEN")
  const userRole = user?.role || "CITIZEN";

  // State giao diện sáng / tối từ Redux
  const isDark = useSelector((state: RootState) => state.theme?.isDark ?? false);
  const themeMode = useSelector((state: RootState) => state.theme?.themeMode ?? "system");

  // State quản lý thông báo và các modal
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const upgradeSheetRef = useRef<BottomSheetModal>(null);
  const profileSheetRef = useRef<BottomSheetModal>(null);
  const changePasswordSheetRef = useRef<BottomSheetModal>(null);

  const handleToggleTheme = (val: boolean) => {
    dispatch(setTheme(val ? "dark" : "light"));
  };

  const handleLogout = async () => {
    try {
      const refreshToken = (await getRefreshToken()) || "";
      const accessToken = (await getAccessToken()) || "";

      if (!refreshToken || !accessToken) {
        Alert.alert("Lỗi", "Không có thông tin đăng nhập");
        return;
      }

      setIsLoggingOut(true);
      const response = await logoutAccount(accessToken, refreshToken);

      if (response.success) {
        await clearTokens();
        dispatch(logout());
        router.replace("/");
      }
    } catch (error) {
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleOpenProfileModal = () => {
    if (!isAuthenticated) {
      Alert.alert(
        "Yêu cầu đăng nhập",
        "Vui lòng đăng nhập để xem và chỉnh sửa thông tin cá nhân.",
        [
          { text: "Hủy", style: "cancel" },
          { text: "Đăng nhập", onPress: () => router.push("/(auth)/login") },
        ],
      );
      return;
    }
    profileSheetRef.current?.present();
  };

  const handleOpenUpgradeModal = () => {
    if (!isAuthenticated) {
      Alert.alert(
        "Yêu cầu đăng nhập",
        "Vui lòng đăng nhập để nâng cấp tài khoản cứu hộ.",
        [
          { text: "Hủy", style: "cancel" },
          { text: "Đăng nhập", onPress: () => router.push("/(auth)/login") },
        ],
      );
      return;
    }
    upgradeSheetRef.current?.present();
  };

  const handleOpenChangePasswordModal = () => {
    if (!isAuthenticated) {
      Alert.alert(
        "Yêu cầu đăng nhập",
        "Vui lòng đăng nhập để thực hiện đổi mật khẩu.",
        [
          { text: "Hủy", style: "cancel" },
          { text: "Đăng nhập", onPress: () => router.push("/(auth)/login") },
        ],
      );
      return;
    }
    changePasswordSheetRef.current?.present();
  };

  return (
    <ScreenContainer scrollable={true} className="flex-1">
      {/* Header Title */}
      <View className="mb-5 pt-2">
        <Text className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          Cài đặt
        </Text>
        <Text className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Quản lý tài khoản và tùy chọn ứng dụng cứu hộ
        </Text>
      </View>

      {/* Guest Card (khi chưa đăng nhập) - Cung cấp tùy chọn Đăng nhập, Đăng ký */}
      {!isAuthenticated && (
        <View className="mb-5 p-4 bg-surface rounded-2xl border border-slate-100 dark:border-slate-800">
          <View className="flex-row items-center mb-3">
            <View
              className="w-12 h-12 rounded-full items-center justify-center mr-3.5"
              style={{
                backgroundColor: `${theme.colors.primary || ColorTokens.light.primary}18`,
              }}
            >
              <Ionicons
                name="person-outline"
                size={24}
                color={theme.colors.primary || ColorTokens.light.primary}
              />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-slate-800 dark:text-slate-100">
                Khách chưa đăng nhập
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Đăng nhập để xem hồ sơ và sử dụng đầy đủ tính năng
              </Text>
            </View>
          </View>
          <View className="flex-row gap-2.5">
            <Button
              title="ĐĂNG NHẬP"
              variant="primary"
              size="sm"
              onPress={() => router.push("/(auth)/login")}
              className="flex-1"
            />
            <Button
              title="ĐĂNG KÝ"
              variant="outline"
              size="sm"
              onPress={() => router.push("/(auth)/register")}
              className="flex-1"
            />
          </View>
        </View>
      )}

      {/* User Info Card (nếu đã đăng nhập) - Chạm vào để mở Profile Modal */}
      {isAuthenticated && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleOpenProfileModal}
          className="mb-5 p-4 bg-surface rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex-row items-center"
        >
          <View
            className="w-12 h-12 rounded-full items-center justify-center mr-3.5 overflow-hidden"
            style={{
              backgroundColor: `${theme.colors.primary || ColorTokens.light.primary}18`,
            }}
          >
            {profile?.avatarUrl ? (
              <Image
                source={{ uri: profile.avatarUrl }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
                transition={200}
              />
            ) : (
              <Ionicons
                name="person"
                size={24}
                color={theme.colors.primary || ColorTokens.light.primary}
              />
            )}
          </View>
          <View className="flex-1">
            <Text className="text-base font-bold text-slate-800 dark:text-slate-100">
              {profile?.fullName || user?.fullName || "Người dùng"}
            </Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {profile?.phone || user?.phone || "Chưa cập nhật số điện thoại"}
            </Text>
            <View className="flex-row items-center mt-1.5">
              <View
                className={`px-2 py-0.5 rounded-full ${userRole === "CITIZEN"
                  ? "bg-sky-100 dark:bg-sky-950"
                  : "bg-amber-100 dark:bg-amber-950"
                  }`}
              >
                <Text
                  className={`text-[11px] font-bold ${userRole === "CITIZEN"
                    ? "text-sky-700 dark:text-sky-300"
                    : "text-amber-700 dark:text-amber-300"
                    }`}
                >
                  {userRole === "CITIZEN" ? "Người dân" : "Đội cứu hộ"}
                </Text>
              </View>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={theme.colors.textMuted}
          />
        </TouchableOpacity>
      )}

      {/* SECTION 1: TÀI KHOẢN (Chỉ hiển thị khi đã đăng nhập - Ẩn với khách) */}
      {isAuthenticated && (
        <SettingSection title="Tài khoản">
          <SettingItem
            iconName="person-outline"
            iconColor="#3b82f6"
            title="Profile"
            subtitle="Xem & chỉnh sửa thông tin cá nhân"
            type="link"
            onPress={handleOpenProfileModal}
          />

          {/* Trạng thái nâng cấp cứu hộ — chỉ dành cho CITIZEN */}
          {userRole === "CITIZEN" && (() => {
            const verifiedStatus = profile?.volunteerProfile?.verifiedStatus;

            if (verifiedStatus === "PENDING") {
              return (
                <View className="mx-0 my-1 flex-row items-start rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-4 py-3">
                  <View className="w-9 h-9 rounded-full bg-amber-100 dark:bg-amber-900/60 items-center justify-center mr-3 mt-0.5">
                    <Ionicons name="hourglass-outline" size={20} color="#d97706" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-amber-800 dark:text-amber-200">
                      Đang chờ duyệt hồ sơ cứu hộ
                    </Text>
                    <Text className="text-xs text-amber-600 dark:text-amber-400 mt-0.5 leading-4">
                      Ban quản trị đang xem xét hồ sơ của bạn. Vui lòng chờ trong vòng 1–3 ngày làm việc.
                    </Text>
                  </View>
                </View>
              );
            }

            if (verifiedStatus === "REJECTED") {
              return (
                <View>
                  <View className="mx-0 mb-1 flex-row items-start rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-4 py-3">
                    <View className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-900/60 items-center justify-center mr-3 mt-0.5">
                      <Ionicons name="close-circle-outline" size={20} color="#dc2626" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-red-700 dark:text-red-300">
                        Hồ sơ cứu hộ bị từ chối
                      </Text>
                      <Text className="text-xs text-red-500 dark:text-red-400 mt-0.5 leading-4">
                        Hồ sơ của bạn không được duyệt. Vui lòng gửi lại với ảnh CCCD rõ nét hơn.
                      </Text>
                    </View>
                  </View>
                  <SettingItem
                    iconName="shield-checkmark-outline"
                    iconColor="#f59e0b"
                    title="Gửi lại hồ sơ Cứu hộ"
                    subtitle="Cập nhật và gửi lại hồ sơ nâng cấp tài khoản"
                    type="link"
                    onPress={handleOpenUpgradeModal}
                  />
                </View>
              );
            }

            return (
              <SettingItem
                iconName="shield-checkmark-outline"
                iconColor="#f59e0b"
                title="Nâng cấp tài khoản Cứu hộ"
                subtitle="Đăng ký tham gia lực lượng hỗ trợ cứu nạn"
                type="link"
                onPress={handleOpenUpgradeModal}
              />
            );
          })()}

          <SettingItem
            iconName="lock-closed-outline"
            iconColor="#6366f1"
            title="Đổi mật khẩu"
            subtitle="Cập nhật mật khẩu đăng nhập tài khoản"
            type="link"
            isLast={true}
            onPress={handleOpenChangePasswordModal}
          />
        </SettingSection>
      )}

      {/* SECTION 2: CÀI ĐẶT ỨNG DỤNG */}
      <SettingSection title="Cài đặt ứng dụng">
        <SettingItem
          iconName="notifications-outline"
          iconColor="#8b5cf6"
          title="Thông báo"
          subtitle="Cảnh báo thiên tai & trạng thái cứu trợ"
          type="switch"
          value={notificationsEnabled}
          onPress={(val) => setNotificationsEnabled(Boolean(val))}
        />
        <SettingItem
          iconName={isDark ? "moon" : "sunny-outline"}
          iconColor="#0ea5e9"
          title="Giao diện tối (Dark Mode)"
          subtitle={
            themeMode === "system"
              ? `Theo hệ thống (Đang ${isDark ? "Tối" : "Sáng"})`
              : isDark
                ? "Đang bật chế độ tối"
                : "Đang bật chế độ sáng"
          }
          type="switch"
          value={isDark}
          isLast={true}
          onPress={(val) => handleToggleTheme(Boolean(val))}
        />
      </SettingSection>

      {/* SECTION 3: HỖ TRỢ & THÔNG TIN */}
      <SettingSection title="Hỗ trợ & Thông tin">
        <SettingItem
          iconName="chatbubble-ellipses-outline"
          iconColor="#10b981"
          title="Góp ý / Báo lỗi"
          type="link"
          onPress={() => {
            Alert.alert("Góp ý / Báo lỗi", "Cảm ơn bạn đã đóng góp phản hồi!");
          }}
        />
        <SettingItem
          iconName="document-text-outline"
          iconColor="#64748b"
          title="Điều khoản"
          type="link"
          onPress={() => {
            Alert.alert(
              "Điều khoản",
              "Điều khoản sử dụng và chính sách bảo mật của Hệ thống Cứu hộ.",
            );
          }}
        />
        <SettingItem
          iconName="information-circle-outline"
          iconColor="#94a3b8"
          title="Phiên bản"
          type="info"
          value="v1.0.0"
          isLast={true}
        />
      </SettingSection>

      {/* NÚT RỜI Ở CUỐI MÀN HÌNH (Chỉ hiển thị cho người dùng đã đăng nhập - Ẩn với khách) */}
      {isAuthenticated && (
        <View className="mt-4 mb-6">
          {/* Nút Đăng xuất to, nằm giữa */}
          <Button
            onPress={handleLogout}
            title="ĐĂNG XUẤT"
            variant="danger"
            loading={isLoggingOut}
            className="w-full"
          />

          {/* Nút Xóa tài khoản: chữ nhỏ, màu xám, nằm dưới cùng */}
          <TouchableOpacity
            activeOpacity={0.6}
            className="items-center justify-center py-4 mt-2"
          >
            <Text className="text-xs font-medium text-slate-400 dark:text-slate-500 underline">
              XÓA TÀI KHOẢN
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Upgrade Rescuer BottomSheetModal — chỉ mount khi đã đăng nhập */}
      {isAuthenticated && <UpgradeRescuerModal ref={upgradeSheetRef} />}

      {/* User Profile BottomSheetModal — chỉ mount khi đã đăng nhập */}
      {isAuthenticated && <UserProfileModal ref={profileSheetRef} />}

      {/* Change Password BottomSheetModal — chỉ mount khi đã đăng nhập */}
      {isAuthenticated && <ChangePasswordModal ref={changePasswordSheetRef} />}
    </ScreenContainer>
  );
}
