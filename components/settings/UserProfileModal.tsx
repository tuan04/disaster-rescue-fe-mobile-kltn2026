import Badge from "@/components/common/Badge";
import BottomSheetInput from "@/components/common/BottomSheetInput";
import Button from "@/components/common/Button";
import { ColorTokens, useAppTheme } from "@/constants/theme";
import { useMyProfileQuery, useUpdateMyProfileMutation } from "@/hooks/queries/useUserQueries";
import type { RootState } from "@/store";
import type { Sex, UserRole } from "@/types/auth";
import type { AvatarFile, UserProfileResponse } from "@/types/user";
import { Ionicons } from "@expo/vector-icons";
import {
    BottomSheetBackdrop,
    BottomSheetBackdropProps,
    BottomSheetModal,
    BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    Pressable,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";

export interface UserProfileModalProps {
    onDismiss?: () => void;
    onSuccess?: () => void;
    snapPoints?: (string | number)[];
}

const SEX_OPTIONS: { value: Sex; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { value: "MALE", label: "Nam", icon: "male-outline" },
    { value: "FEMALE", label: "Nữ", icon: "female-outline" },
    { value: "OTHER", label: "Khác", icon: "transgender-outline" },
];

const getRoleMeta = (role?: UserRole | string) => {
    switch (role) {
        case "CITIZEN":
            return { label: "Người dân", variant: "primary" as const, color: "#0284c7" };
        case "RESCUER":
            return { label: "Cứu hộ viên", variant: "warning" as const, color: "#d97706" };
        case "LEADER":
            return { label: "Đội trưởng cứu hộ", variant: "danger" as const, color: "#dc2626" };
        case "ADMIN":
            return { label: "Quản trị viên", variant: "secondary" as const, color: "#7c3aed" };
        default:
            return { label: role || "Chưa rõ", variant: "neutral" as const, color: "#64748b" };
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

export const UserProfileModal = React.forwardRef<
    BottomSheetModal,
    UserProfileModalProps
>(({ onDismiss, onSuccess, snapPoints: customSnapPoints }, ref) => {
    const theme = useAppTheme();
    const insets = useSafeAreaInsets();
    const isAuthenticated = useSelector((state: RootState) => state.auth?.isAuthenticated);

    const snapPoints = useMemo(
        () => customSnapPoints || ["92%"],
        [customSnapPoints],
    );

    // Lấy thông tin người dùng từ React Query — chỉ khi đã đăng nhập
    const {
        data: profile,
        isLoading: isProfileLoading,
        refetch: refetchProfile,
    } = useMyProfileQuery(isAuthenticated);

    // Form states (Editable fields)
    const [fullName, setFullName] = useState("");
    const [sex, setSex] = useState<Sex>("MALE");
    const [birthDate, setBirthDate] = useState<string>("");
    const [avatarFile, setAvatarFile] = useState<AvatarFile | null>(null);
    const [avatarPreviewUri, setAvatarPreviewUri] = useState<string | null>(null);

    // Date picker state
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [datePickerValue, setDatePickerValue] = useState<Date>(new Date(2000, 0, 1));

    // Validation error state
    const [fullNameError, setFullNameError] = useState<string | null>(null);

    // Sync state khi profile thay đổi
    useEffect(() => {
        if (profile) {
            setFullName(profile.fullName || "");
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
            setFullNameError(null);
        }
    }, [profile]);

    const handleClose = useCallback(() => {
        if (ref && "current" in ref && ref.current) {
            ref.current.dismiss();
        }
        setAvatarFile(null);
        setFullNameError(null);
        onDismiss?.();
    }, [ref, onDismiss]);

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

    // Mutation cập nhật hồ sơ cá nhân
    const updateMutation = useUpdateMyProfileMutation(() => {
        handleClose();
        onSuccess?.();
    });

    // Chọn ảnh trực tiếp từ thư viện
    const handlePickFromLibrary = async () => {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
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

    // Xử lý lưu thông tin
    const handleSave = () => {
        const trimmedName = fullName.trim();
        if (!trimmedName) {
            setFullNameError("Họ và tên không được để trống");
            return;
        }
        if (trimmedName.length > 100) {
            setFullNameError("Họ và tên không được vượt quá 100 ký tự");
            return;
        }

        setFullNameError(null);

        updateMutation.mutate({
            fullName: trimmedName,
            sex,
            birthDate: birthDate || undefined,
            avatar: avatarFile || undefined,
        });
    };

    const roleMeta = getRoleMeta(profile?.role);
    const volunteer = profile?.volunteerProfile;

    return (
        <BottomSheetModal
            ref={ref}
            index={0}
            snapPoints={snapPoints}
            backdropComponent={renderBackdrop}
            enablePanDownToClose={!updateMutation.isPending}
            handleIndicatorStyle={{ backgroundColor: theme.colors.border }}
            backgroundStyle={{ backgroundColor: theme.colors.surface }}
        >
            <View className="flex-1">
                {/* Header Modal */}
                <View className="flex-row items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800">
                    <View className="flex-row items-center gap-2">
                        <Ionicons
                            name="person-circle-outline"
                            size={22}
                            color={theme.colors.primary}
                        />
                        <Text className="text-base font-bold text-slate-800 dark:text-slate-100">
                            Thông tin cá nhân
                        </Text>
                    </View>
                    <TouchableOpacity
                        onPress={handleClose}
                        disabled={updateMutation.isPending}
                        hitSlop={8}
                        className="p-1"
                    >
                        <Ionicons name="close" size={22} color={theme.colors.textMuted} />
                    </TouchableOpacity>
                </View>

                {isProfileLoading ? (
                    <View className="flex-1 items-center justify-center py-20">
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                        <Text className="mt-3 text-xs text-slate-500">
                            Đang tải thông tin cá nhân...
                        </Text>
                    </View>
                ) : (
                    <BottomSheetScrollView
                        contentContainerStyle={{
                            paddingHorizontal: 20,
                            paddingTop: 16,
                            paddingBottom: insets.bottom + 24,
                        }}
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Avatar & Badges Section */}
                        <View className="items-center mb-6">
                            <View className="relative">
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={handlePickFromLibrary}
                                    className="w-24 h-24 rounded-full overflow-hidden border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 items-center justify-center "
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
                                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full items-center justify-center border-2 border-white dark:border-slate-900 "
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
                        </View>

                        {/* PHẦN 1: THÔNG TIN CÓ THỂ CHỈNH SỬA */}
                        <View className="mb-5">
                            <View className="flex-row items-center gap-1.5 mb-3">
                                <Ionicons
                                    name="create-outline"
                                    size={16}
                                    color={theme.colors.primary}
                                />
                                <Text className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Thông tin có thể chỉnh sửa
                                </Text>
                            </View>

                            {/* 1. Họ và tên */}
                            <View className="mb-3.5">
                                <BottomSheetInput
                                    label="Họ và tên"
                                    required
                                    value={fullName}
                                    onChangeText={(val) => {
                                        setFullName(val);
                                        if (fullNameError) setFullNameError(null);
                                    }}
                                    placeholder="Nhập họ và tên đầy đủ"
                                    icon="person-outline"
                                    error={fullNameError}
                                    maxLength={100}
                                />
                            </View>

                            {/* 2. Giới tính */}
                            <View className="mb-3.5">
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
                                                className={`flex-1 flex-row items-center justify-center py-2.5 px-3 rounded-xl border transition-colors ${isSelected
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
                                                    className={`text-xs font-semibold ${isSelected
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
                            <View className="mb-2">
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
                                            className={`text-sm ${birthDate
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
                        </View>

                        {/* PHẦN 2: THÔNG TIN ĐỊNH DANH CỐ ĐỊNH (KHÔNG ĐƯỢC PHÉP CHỈNH SỬA) */}
                        <View className="mb-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
                            <View className="flex-row items-center justify-between mb-3 border-b border-slate-200/60 dark:border-slate-800 pb-2">
                                <View className="flex-row items-center gap-1.5">
                                    <Ionicons name="lock-closed" size={14} color="#64748b" />
                                    <Text className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                                        Thông tin định danh cố định
                                    </Text>
                                </View>
                                <Text className="text-[11px] text-slate-400 italic">
                                    Không thể chỉnh sửa
                                </Text>
                            </View>

                            {/* Số điện thoại (Khóa) */}
                            <View className="flex-row items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800/60">
                                <View className="flex-row items-center gap-2">
                                    <Ionicons name="call-outline" size={16} color="#64748b" />
                                    <Text className="text-xs text-slate-500 dark:text-slate-400">
                                        Số điện thoại đăng nhập
                                    </Text>
                                </View>
                                <View className="flex-row items-center gap-1.5">
                                    <Text className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                                        {profile?.phone || "Chưa có"}
                                    </Text>
                                    <Ionicons name="lock-closed" size={12} color="#94a3b8" />
                                </View>
                            </View>

                            {/* Vai trò trong hệ thống (Khóa) */}
                            <View className="flex-row items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800/60">
                                <View className="flex-row items-center gap-2">
                                    <Ionicons name="shield-outline" size={16} color="#64748b" />
                                    <Text className="text-xs text-slate-500 dark:text-slate-400">
                                        Vai trò hệ thống
                                    </Text>
                                </View>
                                <View className="flex-row items-center gap-1.5">
                                    <Text className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                        {roleMeta.label}
                                    </Text>
                                    <Ionicons name="lock-closed" size={12} color="#94a3b8" />
                                </View>
                            </View>

                            {/* Hồ sơ Đội cứu hộ (nếu có) */}
                            {volunteer && (
                                <>
                                    {volunteer.cccdNumber && (
                                        <View className="flex-row items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800/60">
                                            <View className="flex-row items-center gap-2">
                                                <Ionicons name="id-card-outline" size={16} color="#64748b" />
                                                <Text className="text-xs text-slate-500 dark:text-slate-400">
                                                    Số CCCD / CMND
                                                </Text>
                                            </View>
                                            <View className="flex-row items-center gap-1.5">
                                                <Text className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200">
                                                    {volunteer.cccdNumber}
                                                </Text>
                                                <Ionicons name="lock-closed" size={12} color="#94a3b8" />
                                            </View>
                                        </View>
                                    )}

                                    {volunteer.teamName && (
                                        <View className="flex-row items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800/60">
                                            <View className="flex-row items-center gap-2">
                                                <Ionicons name="people-outline" size={16} color="#64748b" />
                                                <Text className="text-xs text-slate-500 dark:text-slate-400">
                                                    Đội cứu hộ
                                                </Text>
                                            </View>
                                            <View className="flex-row items-center gap-1.5">
                                                <Text className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                                                    {volunteer.teamName}
                                                </Text>
                                                <Ionicons name="lock-closed" size={12} color="#94a3b8" />
                                            </View>
                                        </View>
                                    )}

                                    {volunteer.currentRoleInTeam && (
                                        <View className="flex-row items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800/60">
                                            <View className="flex-row items-center gap-2">
                                                <Ionicons name="ribbon-outline" size={16} color="#64748b" />
                                                <Text className="text-xs text-slate-500 dark:text-slate-400">
                                                    Vai trò trong đội
                                                </Text>
                                            </View>
                                            <Text className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                                {volunteer.currentRoleInTeam === "LEADER"
                                                    ? "Đội trưởng"
                                                    : "Thành viên"}
                                            </Text>
                                        </View>
                                    )}
                                </>
                            )}

                            {/* ID Tài khoản */}
                            <View className="flex-row items-center justify-between pt-2">
                                <Text className="text-[11px] text-slate-400">Mã tài khoản</Text>
                                <Text className="font-mono text-[10px] text-slate-400">
                                    {profile?.id || "---"}
                                </Text>
                            </View>
                        </View>

                        {/* ACTION BUTTONS */}
                        <View className="flex-row gap-3 pt-2">
                            <Button
                                title="Đóng"
                                variant="outline"
                                disabled={updateMutation.isPending}
                                onPress={handleClose}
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
                    </BottomSheetScrollView>
                )}
            </View>
        </BottomSheetModal>
    );
});

export default UserProfileModal;

