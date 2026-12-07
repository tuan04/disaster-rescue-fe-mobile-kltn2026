import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import FormInput from "@/components/common/FormInput";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import { Spacing, useAppTheme } from "@/constants/theme";
import {
  useMyProfileQuery,
  useUpdateMyProfileMutation,
} from "@/hooks/queries/useUserQueries";
import type { RootState } from "@/store";
import type { Sex, UserRole } from "@/types/auth";
import type { AvatarFile } from "@/types/user";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSelector } from "react-redux";

const SEX_OPTIONS: {
  value: Sex;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: "MALE", label: "Nam", icon: "male-outline" },
  { value: "FEMALE", label: "Nữ", icon: "female-outline" },
  { value: "OTHER", label: "Khác", icon: "transgender-outline" },
];

const getRoleMeta = (role?: UserRole | string) => {
  switch (role) {
    case "CITIZEN":
      return {
        label: "Người dân",
        variant: "primary" as const,
        color: "#0284c7",
      };
    case "RESCUER":
      return {
        label: "Cứu hộ viên",
        variant: "warning" as const,
        color: "#d97706",
      };
    case "LEADER":
      return {
        label: "Đội trưởng cứu hộ",
        variant: "danger" as const,
        color: "#dc2626",
      };
    case "ADMIN":
      return {
        label: "Quản trị viên",
        variant: "secondary" as const,
        color: "#7c3aed",
      };
    default:
      return {
        label: role || "Chưa rõ",
        variant: "neutral" as const,
        color: "#64748b",
      };
  }
};

const formatDateToIso = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDateToDisplay = (dateStr?: string | null): string => {
  if (!dateStr) return "Chưa cập nhật";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
};

type ProfileFormValues = {
  fullName: string;
};

type FixedInfoItem = {
  key: string;
  icon?: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  locked?: boolean;
  valueClassName?: string;
  labelClassName?: string;
};

export default function ProfileScreen() {
  const theme = useAppTheme();
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);

  // Hook lấy profile chỉ khi đã đăng nhập
  const {
    data: profile,
    isLoading: isProfileLoading,
  } = useMyProfileQuery(isAuthenticated);

  // Form states (Editable fields)
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    defaultValues: { fullName: "" },
  });
  const [sex, setSex] = useState<Sex>("MALE");
  const [birthDate, setBirthDate] = useState<string>("");
  const [avatarFile, setAvatarFile] = useState<AvatarFile | null>(null);
  const [avatarPreviewUri, setAvatarPreviewUri] = useState<string | null>(null);

  // Date picker state
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerValue, setDatePickerValue] = useState<Date>(
    new Date(2000, 0, 1),
  );

  // Chuyển hướng về login nếu chưa đăng nhập
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/(auth)/login");
    }
  }, [isAuthenticated]);

  // Đồng bộ form state khi profile được tải về
  useEffect(() => {
    if (profile) {
      setValue("fullName", profile.fullName || "");
      setSex((profile.sex as Sex) || "MALE");
      setBirthDate(profile.birthDate || "");
      if (profile.birthDate) {
        const parsed = new Date(profile.birthDate);
        if (!isNaN(parsed.getTime())) {
          setDatePickerValue(parsed);
        }
      }
      setAvatarPreviewUri(profile.avatarUrl || null);
      setAvatarFile(null);
      clearErrors("fullName");
    }
  }, [profile, setValue, clearErrors]);

  // Mutation cập nhật thông tin cá nhân
  const updateMutation = useUpdateMyProfileMutation(() => {
    router.back();
  });

  // Chọn ảnh từ thư viện thiết bị
  const handlePickFromLibrary = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Quyền truy cập ảnh",
          "Vui lòng cấp quyền truy cập thư viện ảnh để cập nhật ảnh đại diện.",
          [{ text: "Đã hiểu" }],
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
        allowsEditing: true,
        aspect: [1, 1],
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setAvatarFile({
          uri: asset.uri,
          name: asset.fileName || `avatar_${Date.now()}.jpg`,
          type: asset.mimeType || "image/jpeg",
          size: asset.fileSize,
        });
        setAvatarPreviewUri(asset.uri);
      }
    } catch (err) {
      console.error("Lỗi chọn ảnh thư viện:", err);
      Alert.alert("Lỗi", "Không thể chọn ảnh từ thư viện.");
    }
  };

  // Lưu thông tin
  const handleSave = handleSubmit(({ fullName }) => {
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setError("fullName", { message: "Họ và tên không được để trống" });
      return;
    }
    if (trimmedName.length > 100) {
      setError("fullName", {
        message: "Họ và tên không được vượt quá 100 ký tự",
      });
      return;
    }

    updateMutation.mutate({
      fullName: trimmedName,
      sex,
      birthDate: birthDate || undefined,
      avatar: avatarFile || undefined,
    });
  });

  const roleMeta = getRoleMeta(profile?.role);
  const volunteer = profile?.volunteerProfile;

  const fixedInfoItems: FixedInfoItem[] = [
    {
      key: "phone",
      icon: "call-outline",
      label: "Số điện thoại đăng nhập",
      value: profile?.phone || "Chưa có",
      locked: true,
      valueClassName: "font-mono text-xs font-bold text-slate-800 dark:text-slate-200",
    },
    {
      key: "role",
      icon: "shield-outline",
      label: "Vai trò hệ thống",
      value: roleMeta.label,
      locked: true,
      valueClassName: "text-xs font-semibold text-slate-800 dark:text-slate-200",
    },
    ...(volunteer?.cccdNumber
      ? [
          {
            key: "cccd",
            icon: "id-card-outline" as const,
            label: "Số CCCD / CMND",
            value: volunteer.cccdNumber,
            locked: true,
            valueClassName:
              "font-mono text-xs font-medium text-slate-800 dark:text-slate-200",
          },
        ]
      : []),
    ...(volunteer?.teamName
      ? [
          {
            key: "team",
            icon: "people-outline" as const,
            label: "Đội cứu hộ",
            value: volunteer.teamName,
            locked: true,
            valueClassName:
              "text-xs font-semibold text-sky-700 dark:text-sky-300",
          },
        ]
      : []),
    ...(volunteer?.currentRoleInTeam
      ? [
          {
            key: "teamRole",
            icon: "ribbon-outline" as const,
            label: "Vai trò trong đội",
            value:
              volunteer.currentRoleInTeam === "LEADER"
                ? "Đội trưởng"
                : "Thành viên",
            valueClassName:
              "text-xs font-medium text-slate-700 dark:text-slate-300",
          },
        ]
      : []),
    {
      key: "accountId",
      label: "Mã tài khoản",
      value: profile?.id || "---",
      labelClassName: "text-[11px] text-slate-400",
      valueClassName: "font-mono text-[10px] text-slate-400",
    },
  ];

  return (
    <ScreenContainer
      scrollable={true}
      keyboardAware={true}
      noPaddingHorizontal
      style={{ paddingTop: 0 }}
      header={
        <Header
          title="Thông tin cá nhân"
          subtitle="Xem & chỉnh sửa thông tin tài khoản"
          showBackButton={true}
          onBackPress={() => router.back()}
        />
      }
    >
      {isProfileLoading ? (
        <View className="flex-1 items-center justify-center py-20">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text className="mt-3 text-xs text-slate-500">
            Đang tải thông tin cá nhân...
          </Text>
        </View>
      ) : (
        <View style={{ gap: 5 }}>
          {/* Avatar & Badges Section */}
          <Section className="items-center py-4">
            <View className="relative">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handlePickFromLibrary}
                className="w-24 h-24 rounded-full overflow-hidden border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 items-center justify-center"
              >
                {avatarPreviewUri ? (
                  <Image
                    source={{ uri: avatarPreviewUri }}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="cover"
                    transition={200}
                  />
                ) : (
                  <Ionicons
                    name="person"
                    size={48}
                    color={theme.colors.primary}
                  />
                )}
              </TouchableOpacity>

              {/* Edit Camera Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handlePickFromLibrary}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full items-center justify-center border-2 border-white dark:border-slate-900"
                style={{ backgroundColor: theme.colors.primary }}
              >
                <Ionicons name="camera" size={15} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <Text className="text-xs text-slate-400 dark:text-slate-500 mt-2">
              Chạm vào ảnh để chọn từ thư viện
            </Text>

            {/* Role Badge */}
            <View className="flex-row items-center gap-1.5 mt-2">
              <Badge
                label={roleMeta.label}
                variant={roleMeta.variant}
                size="sm"
                icon="shield-checkmark"
              />
              {volunteer?.verifiedStatus && (
                <Badge
                  label={
                    volunteer.verifiedStatus === "VERIFIED"
                      ? "Đã xác thực"
                      : volunteer.verifiedStatus === "PENDING"
                        ? "Chờ xác thực"
                        : "Chưa duyệt"
                  }
                  variant={
                    volunteer.verifiedStatus === "VERIFIED"
                      ? "success"
                      : volunteer.verifiedStatus === "PENDING"
                        ? "warning"
                        : "danger"
                  }
                  size="sm"
                />
              )}
            </View>
          </Section>

          {/* PHẦN 1: THÔNG TIN CÓ THỂ CHỈNH SỬA */}
          <Section title="Thông tin có thể chỉnh sửa">
            {/* 1. Họ và tên */}
            <FormInput
              control={control}
              name="fullName"
              label="Họ và tên *"
              icon="account-outline"
              placeholder="Nhập họ và tên đầy đủ"
              maxLength={100}
              showCharCount
              wrapperClassName="mb-4"
              error={errors.fullName?.message}
            />

            {/* 2. Giới tính */}
            <View className="mb-4">
              <Text className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Giới tính <Text className="text-rose-500">*</Text>
              </Text>
              <View className="flex-row gap-2">
                {SEX_OPTIONS.map((opt) => {
                  const isSelected = sex === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      activeOpacity={0.7}
                      onPress={() => setSex(opt.value)}
                      className={`flex-1 flex-row items-center justify-center py-2.5 px-3 rounded-xl border transition-colors ${
                        isSelected
                          ? "border-primary bg-primary/10 dark:bg-primary/20"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                      }`}
                      style={
                        isSelected
                          ? { borderColor: theme.colors.primary }
                          : undefined
                      }
                    >
                      <Ionicons
                        name={opt.icon}
                        size={16}
                        color={
                          isSelected
                            ? theme.colors.primary
                            : theme.colors.textMuted
                        }
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        className={`text-xs font-semibold ${
                          isSelected
                            ? "text-primary dark:text-primary"
                            : "text-slate-600 dark:text-slate-400"
                        }`}
                        style={
                          isSelected
                            ? { color: theme.colors.primary }
                            : undefined
                        }
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 3. Ngày sinh */}
            <View className="mb-1">
              <Text className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Ngày sinh
              </Text>
              <Pressable
                onPress={() => setShowDatePicker(true)}
                className="flex-row items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-3"
              >
                <View className="flex-row items-center gap-2.5">
                  <Ionicons
                    name="calendar-outline"
                    size={18}
                    color={theme.colors.textMuted}
                  />
                  <Text
                    className={`text-sm ${
                      birthDate
                        ? "font-medium text-slate-800 dark:text-slate-100"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {formatDateToDisplay(birthDate)}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={theme.colors.textMuted}
                />
              </Pressable>

              {showDatePicker && (
                <DateTimePicker
                  value={datePickerValue}
                  mode="date"
                  maximumDate={new Date()}
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={(_, selectedDate) => {
                    if (Platform.OS === "android") setShowDatePicker(false);
                    if (selectedDate) {
                      setDatePickerValue(selectedDate);
                      setBirthDate(formatDateToIso(selectedDate));
                    }
                  }}
                />
              )}
            </View>
          </Section>

          {/* PHẦN 2: THÔNG TIN ĐỊNH DANH CỐ ĐỊNH (KHÔNG ĐƯỢC PHÉP CHỈNH SỬA) */}
          <Section
            title="Thông tin định danh cố định"
            headerRight={
              <Text className="text-[11px] text-slate-400 italic">
                Không thể chỉnh sửa
              </Text>
            }
          >
            <View className="gap-2">
              {fixedInfoItems.map((item, idx) => {
                const isLast = idx === fixedInfoItems.length - 1;
                return (
                  <View
                    key={item.key}
                    className={`flex-row items-center justify-between py-2.5 ${
                      isLast
                        ? ""
                        : "border-b border-slate-100 dark:border-slate-800/60"
                    }`}
                  >
                    <View className="flex-row items-center gap-2.5">
                      {item.icon ? (
                        <Ionicons name={item.icon} size={16} color="#64748b" />
                      ) : null}
                      <Text
                        className={
                          item.labelClassName ||
                          "text-xs text-slate-500 dark:text-slate-400"
                        }
                      >
                        {item.label}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1.5">
                      <Text className={item.valueClassName}>{item.value}</Text>
                      {item.locked ? (
                        <Ionicons name="lock-closed" size={12} color="#94a3b8" />
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </Section>

          {/* ACTION BUTTONS */}
          <View
            style={{ paddingHorizontal: Spacing.screenHorizontal }}
            className="flex-row gap-3 pt-2"
          >
            <Button
              title="Quay lại"
              variant="outline"
              disabled={updateMutation.isPending}
              onPress={() => router.back()}
              className="flex-1"
            />
            <Button
              title={updateMutation.isPending ? "Đang lưu..." : "LƯU THAY ĐỔI"}
              variant="primary"
              loading={updateMutation.isPending}
              disabled={updateMutation.isPending}
              onPress={handleSave}
              className="flex-[2]"
            />
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}
