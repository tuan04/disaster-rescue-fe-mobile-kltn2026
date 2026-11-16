import BottomSheetInput from "@/components/common/BottomSheetInput";
import Button from "@/components/common/Button";
import { useAppTheme } from "@/constants/theme";
import { useChangePasswordMutation } from "@/hooks/queries/useUserQueries";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, {
  forwardRef,
  useCallback,
  useMemo,
  useState,
} from "react";
import {
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";


export interface ChangePasswordModalProps {
  onDismiss?: () => void;
  onSuccess?: () => void;
  snapPoints?: (string | number)[];
}

export const ChangePasswordModal = forwardRef<
  BottomSheetModal,
  ChangePasswordModalProps
>(({ onDismiss, onSuccess, snapPoints: customSnapPoints }, ref) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();

  const snapPoints = useMemo(
    () => customSnapPoints || ["75%"],
    [customSnapPoints],
  );

  // Form states
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  // Field errors
  const [errors, setErrors] = useState<{
    oldPassword?: string;
    newPassword?: string;
    confirmNewPassword?: string;
  }>({});

  const resetForm = useCallback(() => {
    setOldPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setErrors({});
  }, []);

  const handleClose = useCallback(() => {
    if (ref && "current" in ref && ref.current) {
      ref.current.dismiss();
    }
    resetForm();
    onDismiss?.();
  }, [ref, resetForm, onDismiss]);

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

  const mutation = useChangePasswordMutation(() => {
    handleClose();
    onSuccess?.();
  });

  const validateForm = (): boolean => {
    const newErrors: {
      oldPassword?: string;
      newPassword?: string;
      confirmNewPassword?: string;
    } = {};

    if (!oldPassword) {
      newErrors.oldPassword = "Mật khẩu cũ không được để trống";
    }

    if (!newPassword) {
      newErrors.newPassword = "Mật khẩu mới không được để trống";
    } else if (newPassword.length < 8 || newPassword.length > 50) {
      newErrors.newPassword = "Mật khẩu mới phải từ 8 đến 50 ký tự";
    } else if (newPassword === oldPassword) {
      newErrors.newPassword = "Mật khẩu mới phải khác mật khẩu hiện tại";
    }

    if (!confirmNewPassword) {
      newErrors.confirmNewPassword = "Xác nhận mật khẩu mới không được để trống";
    } else if (confirmNewPassword !== newPassword) {
      newErrors.confirmNewPassword = "Xác nhận mật khẩu mới không khớp";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validateForm()) return;

    mutation.mutate({
      oldPassword,
      newPassword,
      confirmNewPassword,
    });
  };

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      snapPoints={snapPoints}
      backdropComponent={renderBackdrop}
      enablePanDownToClose={!mutation.isPending}
      handleIndicatorStyle={{ backgroundColor: theme.colors.border }}
      backgroundStyle={{ backgroundColor: theme.colors.surface }}
    >
      <View className="flex-1">
        {/* Header Modal */}
        <View className="flex-row items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800">
          <View className="flex-row items-center gap-2">
            <Ionicons
              name="lock-closed"
              size={20}
              color={theme.colors.primary}
            />
            <Text className="text-base font-bold text-slate-800 dark:text-slate-100">
              Đổi mật khẩu
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleClose}
            disabled={mutation.isPending}
            hitSlop={8}
            className="p-1"
          >
            <Ionicons name="close" size={22} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        <BottomSheetScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: insets.bottom + 24,
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Information / Helper Note */}
          <View className="flex-row items-start gap-2.5 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 mb-5">
            <Ionicons
              name="information-circle-outline"
              size={18}
              color="#2563eb"
              style={{ marginTop: 1 }}
            />
            <Text className="flex-1 text-xs leading-4 text-blue-800 dark:text-blue-300">
              Mật khẩu mới phải có độ dài từ 8 đến 50 ký tự và phải khác mật khẩu hiện tại của bạn.
            </Text>
          </View>

          {/* 1. Mật khẩu hiện tại */}
          <View className="mb-4">
            <BottomSheetInput
              label="Mật khẩu hiện tại"
              required
              value={oldPassword}
              onChangeText={(val) => {
                setOldPassword(val);
                if (errors.oldPassword) {
                  setErrors((prev) => ({ ...prev, oldPassword: undefined }));
                }
              }}
              placeholder="Nhập mật khẩu hiện tại"
              secureTextEntry
              icon="key-outline"
              error={errors.oldPassword}
            />
          </View>

          {/* 2. Mật khẩu mới */}
          <View className="mb-4">
            <BottomSheetInput
              label="Mật khẩu mới"
              required
              value={newPassword}
              onChangeText={(val) => {
                setNewPassword(val);
                if (errors.newPassword) {
                  setErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
              }}
              placeholder="Tối thiểu 8 ký tự"
              secureTextEntry
              icon="lock-closed-outline"
              error={errors.newPassword}
            />
          </View>

          {/* 3. Xác nhận mật khẩu mới */}
          <View className="mb-6">
            <BottomSheetInput
              label="Xác nhận mật khẩu mới"
              required
              value={confirmNewPassword}
              onChangeText={(val) => {
                setConfirmNewPassword(val);
                if (errors.confirmNewPassword) {
                  setErrors((prev) => ({ ...prev, confirmNewPassword: undefined }));
                }
              }}
              placeholder="Nhập lại mật khẩu mới"
              secureTextEntry
              icon="shield-checkmark-outline"
              error={errors.confirmNewPassword}
            />
          </View>

          {/* ACTION BUTTONS */}
          <View className="flex-row gap-3 pt-2">
            <Button
              title="Hủy"
              variant="outline"
              disabled={mutation.isPending}
              onPress={handleClose}
              className="flex-1"
            />
            <Button
              title={mutation.isPending ? "Đang xử lý..." : "ĐỔI MẬT KHẨU"}
              variant="primary"
              loading={mutation.isPending}
              disabled={mutation.isPending}
              onPress={handleSubmit}
              className="flex-[2]"
            />
          </View>
        </BottomSheetScrollView>
      </View>
    </BottomSheetModal>
  );
});

export default ChangePasswordModal;

