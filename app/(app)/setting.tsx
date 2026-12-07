import AppImage from "@/components/common/AppImage";
import AppModal from "@/components/common/AppModal";
import Button from "@/components/common/Button";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import ChangePasswordModal from "@/components/settings/ChangePasswordModal";
import SettingItem from "@/components/settings/SettingItem";
import UpgradeRescuerModal from "@/components/settings/UpgradeRescuerModal";
import { ColorTokens, Spacing, useTheme } from "@/constants/theme";
import { clearActiveMission } from "@/database";
import { clearTokens, getAccessToken, getRefreshToken } from "@/helpers/secureStore";
import { assignmentQueryKeys, teamQueryKeys } from "@/hooks/queries";
import { sosQueryKeys } from "@/hooks/queries/useSOSQueries";
import { useMyProfileQuery } from "@/hooks/queries/useUserQueries";
import { logoutAccount } from "@/services/auth.service";
import { handleAuthLogoutSOSCleanup } from "@/services/sos-sync.service";
import type { RootState } from "@/store";
import { logout } from "@/store/authSlice";
import { setTheme } from "@/store/themeSlice";
import { Ionicons } from "@expo/vector-icons";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";

export default function Setting() {
  const theme = useTheme();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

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
  const [dialogConfig, setDialogConfig] = useState<{
    title: string;
    description: string;
    confirmText?: string;
    confirmVariant?: "primary" | "danger";
    onConfirm?: () => void;
  } | null>(null);
  const upgradeSheetRef = useRef<BottomSheetModal>(null);
  const changePasswordSheetRef = useRef<BottomSheetModal>(null);

  const handleToggleTheme = (val: boolean) => {
    dispatch(setTheme(val ? "dark" : "light"));
  };

  const handleLogout = async () => {
    try {
      const refreshToken = (await getRefreshToken()) || "";
      const accessToken = (await getAccessToken()) || "";

      if (!refreshToken || !accessToken) {
        setDialogConfig({
          title: "Lỗi",
          description: "Không có thông tin đăng nhập.",
        });
        return;
      }

      setIsLoggingOut(true);
      const response = await logoutAccount(accessToken, refreshToken);

      if (response.success) {
        await clearTokens();
        await handleAuthLogoutSOSCleanup();
        await clearActiveMission().catch(() => {});
        queryClient.setQueryData(assignmentQueryKeys.localActive, null);
        queryClient.removeQueries({ queryKey: teamQueryKeys.myActiveTeam });
        queryClient.invalidateQueries({ queryKey: sosQueryKeys.all });
        queryClient.invalidateQueries({ queryKey: sosQueryKeys.activeSynced });
        dispatch(logout());
        router.replace("/");
      }
    } catch {
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleOpenProfile = () => {
    if (!isAuthenticated) {
      setDialogConfig({
        title: "Yêu cầu đăng nhập",
        description: "Vui lòng đăng nhập để xem và chỉnh sửa thông tin cá nhân.",
        confirmText: "Đăng nhập",
        confirmVariant: "primary",
        onConfirm: () => router.push("/(auth)/login"),
      });
      return;
    }
    router.push("/(pages)/profile");
  };

  const handleOpenUpgradeModal = () => {
    if (!isAuthenticated) {
      setDialogConfig({
        title: "Yêu cầu đăng nhập",
        description: "Vui lòng đăng nhập để nâng cấp tài khoản cứu hộ.",
        confirmText: "Đăng nhập",
        confirmVariant: "primary",
        onConfirm: () => router.push("/(auth)/login"),
      });
      return;
    }
    upgradeSheetRef.current?.present();
  };

  const handleOpenChangePasswordModal = () => {
    if (!isAuthenticated) {
      setDialogConfig({
        title: "Yêu cầu đăng nhập",
        description: "Vui lòng đăng nhập để thực hiện đổi mật khẩu.",
        confirmText: "Đăng nhập",
        confirmVariant: "primary",
        onConfirm: () => router.push("/(auth)/login"),
      });
      return;
    }
    changePasswordSheetRef.current?.present();
  };

  const handleRequestDeleteAccount = () => {
    setDialogConfig({
      title: "Xóa tài khoản",
      description:
        "Để đảm bảo an toàn dữ liệu cứu hộ, yêu cầu xóa vĩnh viễn tài khoản cần được xác minh qua bộ phận hỗ trợ. Bạn có muốn gửi yêu cầu qua mục Góp ý / Báo lỗi không?",
      confirmText: "Gửi yêu cầu",
      confirmVariant: "danger",
      onConfirm: () => router.push("/(pages)/feedback"),
    });
  };

  return (
    <ScreenContainer
      scrollable={true}
      noPaddingHorizontal
      style={{ paddingTop: 0, gap: 5 }}
      className="flex-1"
      header={<Header title="Cài đặt hệ thống" showBackButton={false} style={{ minHeight: 56 }} />}
    >
      {/* Guest Card (khi chưa đăng nhập) - Cung cấp tùy chọn Đăng nhập, Đăng ký */}
      {!isAuthenticated && (
        <Section>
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
        </Section>
      )}

      {isAuthenticated && (
        <Section>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleOpenProfile}
            className="flex-row items-center"
          >
            <AppImage
              variant="avatar"
              source={profile?.avatarUrl}
              width={48}
              height={48}
              className="mr-3.5"
            />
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
        </Section>
      )}

      {/* SECTION 1: TÀI KHOẢN (Chỉ hiển thị khi đã đăng nhập - Ẩn với khách) */}
      {isAuthenticated && (
        <Section
          title="Tài khoản"
          className="px-0 pb-1 pt-3"
          headerClassName="px-3 mb-1"
        >
          <SettingItem
            iconName="person-outline"
            iconColor="#3b82f6"
            title="Profile"
            subtitle="Xem & chỉnh sửa thông tin cá nhân"
            type="link"
            onPress={handleOpenProfile}
          />

          {/* Trạng thái nâng cấp cứu hộ — chỉ dành cho CITIZEN */}
          {userRole === "CITIZEN" && (() => {
            const verifiedStatus = profile?.volunteerProfile?.verifiedStatus;

            if (verifiedStatus === "PENDING") {
              return (
                <View className="mx-3 my-1 flex-row items-start rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-4 py-3">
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
                  <View className="mx-3 mb-1 flex-row items-start rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-4 py-3">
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
        </Section>
      )}

      {/* SECTION 2: CÀI ĐẶT ỨNG DỤNG */}
      <Section
        title="Cài đặt ứng dụng"
        className="px-0 pb-1 pt-3"
        headerClassName="px-3 mb-1"
      >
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
      </Section>

      {/* SECTION 3: HỖ TRỢ & THÔNG TIN */}
      <Section
        title="Hỗ trợ & Thông tin"
        className="px-0 pb-1 pt-3"
        headerClassName="px-3 mb-1"
      >
        <SettingItem
          iconName="call-outline"
          iconColor="#dc2626"
          title="Số điện thoại khẩn cấp"
          type="link"
          onPress={() => router.push("/(pages)/emergency-contacts")}
        />
        <SettingItem
          iconName="book-outline"
          iconColor="#2563eb"
          title="Hướng dẫn & Kỹ năng"
          type="link"
          onPress={() => router.push("/(pages)/guide")}
        />
        <SettingItem
          iconName="chatbubble-ellipses-outline"
          iconColor="#10b981"
          title="Góp ý / Báo lỗi"
          type="link"
          onPress={() => router.push("/(pages)/feedback")}
        />
        <SettingItem
          iconName="document-text-outline"
          iconColor="#64748b"
          title="Điều khoản"
          type="link"
          onPress={() => router.push("/(pages)/terms")}
        />
        <SettingItem
          iconName="information-circle-outline"
          iconColor="#94a3b8"
          title="Phiên bản"
          type="info"
          value="v1.0.0"
          isLast={true}
        />
      </Section>

      {/* NÚT RỜI Ở CUỐI MÀN HÌNH (Chỉ hiển thị cho người dùng đã đăng nhập - Ẩn với khách) */}
      {isAuthenticated && (
        <View
          style={{ paddingHorizontal: Spacing.screenHorizontal }}
          className="mt-3"
        >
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
            onPress={handleRequestDeleteAccount}
            className="items-center justify-center pt-4 mt-2"
          >
            <Text className="text-xs font-medium text-slate-400 dark:text-slate-500 underline">
              XÓA TÀI KHOẢN
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Upgrade Rescuer BottomSheetModal — chỉ mount khi đã đăng nhập */}
      {isAuthenticated && <UpgradeRescuerModal ref={upgradeSheetRef} />}

      {/* Change Password BottomSheetModal — chỉ mount khi đã đăng nhập */}
      {isAuthenticated && <ChangePasswordModal ref={changePasswordSheetRef} />}

      <AppModal
        visible={dialogConfig !== null}
        title={dialogConfig?.title || ""}
        description={dialogConfig?.description}
        onClose={() => setDialogConfig(null)}
      >
        <Button
          title={dialogConfig?.onConfirm ? "Hủy" : "Đóng"}
          variant="outline"
          onPress={() => setDialogConfig(null)}
          className="flex-1"
        />
        {dialogConfig?.onConfirm && (
          <Button
            title={dialogConfig.confirmText || "Xác nhận"}
            variant={dialogConfig.confirmVariant || "primary"}
            onPress={() => {
              const action = dialogConfig.onConfirm;
              setDialogConfig(null);
              action?.();
            }}
            className="flex-1"
          />
        )}
      </AppModal>
    </ScreenContainer>
  );
}
