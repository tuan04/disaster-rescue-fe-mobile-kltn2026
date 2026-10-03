import Button from "@/components/common/Button";
import { useAppTheme } from "@/constants/theme";
import { upgradeToRescuer } from "@/services/user.service";
import type { RootState } from "@/store";
import type { RescuerCccdFile } from "@/types/user";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import * as ImagePicker from "expo-image-picker";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";

export interface UpgradeRescuerModalProps {
  onDismiss?: () => void;
  onSuccess?: () => void;
  snapPoints?: (string | number)[];
}

export const UpgradeRescuerModal = React.forwardRef<
  BottomSheetModal,
  UpgradeRescuerModalProps
>(({ onDismiss, onSuccess, snapPoints: customSnapPoints }, ref) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const user = useSelector((state: RootState) => state.auth.user);
  const userId = user?.id;

  const [selectedImage, setSelectedImage] = useState<RescuerCccdFile | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const snapPoints = useMemo(
    () => customSnapPoints || ["85%"],
    [customSnapPoints],
  );

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    if (ref && "current" in ref && ref.current) {
      ref.current.dismiss();
    }
    setSelectedImage(null);
    setErrorMessage(null);
  }, [isSubmitting, ref]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
      />
    ),
    [],
  );

  // Chỉ cho phép chụp ảnh trực tiếp qua máy ảnh (không chọn từ thư viện)
  const handleTakePhoto = async () => {
    if (isSubmitting) return;
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Quyền máy ảnh",
          "Vui lòng cấp quyền truy cập máy ảnh để chụp ảnh Căn cước công dân trực tiếp.",
          [{ text: "Đã hiểu" }],
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        allowsEditing: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setSelectedImage({
          uri: asset.uri,
          name: asset.fileName || `cccd_${Date.now()}.jpg`,
          type: asset.mimeType || "image/jpeg",
          size: asset.fileSize,
        });
        setErrorMessage(null);
      }
    } catch (error) {
      console.error("Camera capture error:", error);
      Alert.alert(
        "Lỗi mở máy ảnh",
        "Không thể khởi động máy ảnh. Vui lòng thử lại.",
      );
    }
  };

  const handleRemoveImage = () => {
    if (isSubmitting) return;
    setSelectedImage(null);
  };

  // Gửi ảnh CCCD lên API: PATCH /api/v1/users/upgrade-rescuer-request/{userId}
  const handleSubmit = async () => {
    if (!userId) {
      Alert.alert(
        "Yêu cầu đăng nhập",
        "Không tìm thấy thông tin tài khoản. Vui lòng đăng nhập lại để tiếp tục.",
      );
      return;
    }

    if (!selectedImage) {
      setErrorMessage("Vui lòng chụp ảnh mặt trước CCCD của bạn.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await upgradeToRescuer(userId, {
        uri: selectedImage.uri,
        name: selectedImage.name,
        type: selectedImage.type,
      });

      if (res.success || res.data) {
        handleClose();
        Alert.alert(
          "Gửi yêu cầu thành công!",
          "Ảnh CCCD của bạn đã được tiếp nhận. Hồ sơ cứu hộ của bạn hiện đang chờ phê duyệt bởi Ban quản trị.",
        );
      } else {
        Alert.alert(
          "Không thể gửi yêu cầu",
          res.message || "Đã có lỗi xảy ra trong quá trình nâng cấp tài khoản.",
        );
      }
    } catch (error: any) {
      console.error("Upgrade to rescuer error:", error);
      const serverMsg = error?.data?.message || error?.message;

      let displayMessage =
        "Đã có lỗi xảy ra khi xử lý ảnh CCCD. Vui lòng đảm bảo ảnh chụp rõ nét và thử lại.";

      if (serverMsg) {
        if (
          serverMsg.includes("already an employee") ||
          serverMsg.includes("User is already an employee")
        ) {
          displayMessage =
            "Tài khoản của bạn đã là cứu hộ viên hoặc đã được xác thực trước đó.";
        } else if (serverMsg.includes("User not found")) {
          displayMessage =
            "Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.";
        } else {
          displayMessage = serverMsg;
        }
      }

      setErrorMessage(displayMessage);
      Alert.alert("Gửi yêu cầu thất bại", displayMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={snapPoints}
      backdropComponent={renderBackdrop}
      onDismiss={() => {
        setSelectedImage(null);
        setErrorMessage(null);
        onDismiss?.();
      }}
      backgroundStyle={{
        backgroundColor: theme.colors.surface,
      }}
      handleIndicatorStyle={{
        backgroundColor: theme.colors.outline || "#9CA3AF",
        width: 44,
      }}
      enablePanDownToClose={!isSubmitting}
    >
      <BottomSheetScrollView
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 24) + 16,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between py-3 border-b border-gray-100 dark:border-gray-800">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/70 items-center justify-center mr-3">
              <Ionicons name="shield-checkmark" size={22} color="#f59e0b" />
            </View>
            <View className="flex-1">
              <Text className="text-lg font-bold text-slate-900 dark:text-slate-50">
                Nâng cấp Cứu hộ viên
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Xác thực danh tính bằng Căn cước công dân
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleClose}
            disabled={isSubmitting}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center active:opacity-70"
          >
            <Ionicons
              name="close"
              size={18}
              color={theme.colors.textMuted || "#64748b"}
            />
          </TouchableOpacity>
        </View>
        {/* Khu vực Chụp ảnh CCCD */}
        <View className="mt-5">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ảnh mặt trước CCCD <Text className="text-red-500">*</Text>
            </Text>
            {selectedImage && (
              <View className="flex-row items-center bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 rounded-full">
                <Ionicons name="checkmark-circle" size={13} color="#10b981" />
                <Text className="ml-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  Đã chụp ảnh
                </Text>
              </View>
            )}
          </View>

          {/* Chưa chụp ảnh: Khung dashed border mô phỏng thẻ CCCD với nút Chụp ảnh */}
          {!selectedImage ? (
            <View
              className="rounded-2xl bg-slate-50 dark:bg-slate-800/30 p-5 items-center justify-center"
              style={{
                borderWidth: 1.5,
                borderStyle: "dashed",
                borderColor: theme.colors.outline || "#cbd5e1",
                minHeight: 190,
              }}
            >
              <View className="w-14 h-14 rounded-full bg-amber-100/80 dark:bg-amber-950/60 items-center justify-center mb-3">
                <Ionicons name="camera-outline" size={28} color="#d97706" />
              </View>

              <Text className="text-sm font-semibold text-slate-700 dark:text-slate-200 text-center">
                Chưa có ảnh Căn cước công dân
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1 mb-4 px-4">
                Chụp trực tiếp bằng máy ảnh để đảm bảo tính xác thực
              </Text>

              {/* Nút Chụp ảnh CCCD */}
              <Pressable
                onPress={handleTakePhoto}
                disabled={isSubmitting}
                className="w-full flex-row items-center justify-center rounded-xl bg-amber-500 py-3.5 active:scale-[0.98] active:opacity-90 "
                style={{ gap: 8 }}
              >
                <Ionicons name="camera" size={20} color="#ffffff" />
                <Text className="text-sm font-bold text-white">
                  Chụp ảnh CCCD ngay
                </Text>
              </Pressable>
            </View>
          ) : (
            /* Đã chụp ảnh: Hiển thị Preview + nút Chụp lại/Xóa */
            <View className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900/5 dark:bg-slate-950/40">
              <View className="relative w-full h-[200px] bg-slate-900/90 items-center justify-center">
                <Image
                  source={{ uri: selectedImage.uri }}
                  className="w-full h-full"
                  resizeMode="contain"
                />

                {/* Nút Xóa nhanh góc trên bên phải */}
                <TouchableOpacity
                  onPress={handleRemoveImage}
                  disabled={isSubmitting}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/70 items-center justify-center active:scale-90"
                >
                  <Ionicons name="close" size={16} color="#ffffff" />
                </TouchableOpacity>
              </View>

              {/* Thanh thông tin & nút Chụp lại bên dưới */}
              <View className="p-3 bg-surface dark:bg-slate-800/80 flex-row items-center justify-between border-t border-slate-100 dark:border-slate-700/60">
                <View className="flex-1 mr-2">
                  <Text
                    className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                    numberOfLines={1}
                  >
                    {selectedImage.name || "cccd_camera.jpg"}
                  </Text>
                  {selectedImage.size ? (
                    <Text className="text-[10px] text-slate-400 mt-0.5">
                      {(selectedImage.size / (1024 * 1024)).toFixed(2)} MB
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={handleTakePhoto}
                  disabled={isSubmitting}
                  className="flex-row items-center px-3 py-2 rounded-xl bg-amber-500/10 active:opacity-75"
                  style={{ gap: 5 }}
                >
                  <Ionicons name="camera-outline" size={16} color="#d97706" />
                  <Text className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    Chụp lại
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Thông báo lỗi nếu có */}
          {errorMessage && (
            <View className="flex-row items-start mt-2.5 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60">
              <Ionicons
                name="alert-circle"
                size={16}
                color="#ef4444"
                style={{ marginTop: 1 }}
              />
              <Text className="ml-1.5 text-xs text-red-600 dark:text-red-300 flex-1 leading-4">
                {errorMessage}
              </Text>
            </View>
          )}
        </View>

        {/* Trạng thái đang gửi & quét AI */}
        {isSubmitting && (
          <View className="mt-4 p-3.5 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-900/50 flex-row items-center">
            <ActivityIndicator size="small" color="#2563eb" />
            <View className="ml-3 flex-1">
              <Text className="text-xs font-bold text-blue-900 dark:text-blue-200">
                Đang quét và xử lý CCCD...
              </Text>
            </View>
          </View>
        )}

        {/* Nút hành động */}
        <View className="flex-row gap-3 mt-6">
          <Button
            title="Hủy"
            variant="outline"
            disabled={isSubmitting}
            onPress={handleClose}
            className="flex-1"
          />
          <Button
            title={isSubmitting ? "Đang xử lý..." : "Gửi yêu cầu nâng cấp"}
            variant="primary"
            loading={isSubmitting}
            disabled={!selectedImage || isSubmitting}
            onPress={handleSubmit}
            className="flex-1"
          />
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

UpgradeRescuerModal.displayName = "UpgradeRescuerModal";

export default UpgradeRescuerModal;
