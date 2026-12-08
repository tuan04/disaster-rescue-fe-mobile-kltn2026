import BottomSheetInput from "@/components/common/BottomSheetInput";
import Button from "@/components/common/Button";
import { VEHICLE_ICONS } from "@/constants/rescueTeam";
import { Spacing, useAppTheme } from "@/constants/theme";
import { useUpdateTeamProfileMutation } from "@/hooks/queries/useRescueTeamQueries";
import { ApiError } from "@/services/api";
import {
  COMMON_RESCUE_VEHICLES,
  type TeamResponse,
  type VehicleOption,
} from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import * as ImagePicker from "expo-image-picker";
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

export interface EditTeamBottomSheetProps {
  team: TeamResponse;
  onSuccess?: () => void;
}

interface PickedImageAsset {
  uri: string;
  name?: string;
  type?: string;
}

interface VehicleChipProps {
  vehicle: VehicleOption;
  isSelected: boolean;
  onToggle: (value: string) => void;
  primaryColor: string;
  borderColor: string;
  bgColor: string;
  textMutedColor: string;
}

const VehicleChip = React.memo<VehicleChipProps>(
  ({
    vehicle,
    isSelected,
    onToggle,
    primaryColor,
    borderColor,
    bgColor,
    textMutedColor,
  }) => {
    const iconName = VEHICLE_ICONS[vehicle.value] || "car-outline";
    return (
      <Pressable
        onPress={() => onToggle(vehicle.value)}
        style={{
          borderColor: isSelected ? primaryColor : borderColor,
          backgroundColor: isSelected ? `${primaryColor}14` : bgColor,
        }}
        className="flex-row items-center gap-1.5 rounded-full border px-3 py-2 active:opacity-80"
      >
        <Ionicons
          name={iconName}
          size={14}
          color={isSelected ? primaryColor : textMutedColor}
        />
        <Text
          className={`text-xs ${
            isSelected ? "font-bold text-primary" : "font-medium text-text"
          }`}
        >
          {vehicle.label}
        </Text>
      </Pressable>
    );
  },
);
VehicleChip.displayName = "EditVehicleChip";

export const EditTeamBottomSheet = forwardRef<
  BottomSheetModal,
  EditTeamBottomSheetProps
>(({ team, onSuccess }, ref) => {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const snapPoints = useMemo(() => ["85%"], []);

  const [teamName, setTeamName] = useState(team.teamName || "");
  const [teamNameError, setTeamNameError] = useState<string | undefined>();
  const [selectedVehicles, setSelectedVehicles] = useState<string[]>(
    team.vehicles ?? [],
  );
  const [pickedImage, setPickedImage] = useState<PickedImageAsset | null>(null);

  const updateTeamProfileMutation = useUpdateTeamProfileMutation();

  useEffect(() => {
    setTeamName(team.teamName || "");
    setSelectedVehicles(team.vehicles ?? []);
    setPickedImage(null);
    setTeamNameError(undefined);
  }, [team]);

  const selectedVehicleSet = useMemo(
    () => new Set(selectedVehicles),
    [selectedVehicles],
  );

  const toggleVehicle = useCallback((value: string) => {
    setSelectedVehicles((prev) =>
      prev.includes(value)
        ? prev.filter((item) => item !== value)
        : [...prev, value],
    );
  }, []);

  const handlePickImage = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Toast.show({
        type: "error",
        text1: "Chưa cấp quyền thư viện ảnh",
        text2: "Vui lòng cho phép truy cập thư viện ảnh để chọn ảnh đội.",
      });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      setPickedImage({
        uri: asset.uri,
        name: asset.fileName ?? `team_${Date.now()}.jpg`,
        type: asset.mimeType ?? "image/jpeg",
      });
    }
  }, []);

  const handleDismiss = useCallback(() => {
    if (ref && typeof ref !== "function" && ref.current) {
      ref.current.dismiss();
    }
  }, [ref]);

  const handleSubmit = useCallback(async () => {
    const trimmed = teamName.trim();
    if (!trimmed) {
      setTeamNameError("Vui lòng nhập tên đội cứu hộ");
      return;
    }

    try {
      await updateTeamProfileMutation.mutateAsync({
        teamId: team.id,
        payload: {
          teamName: trimmed,
          vehicles: selectedVehicles,
          image: pickedImage,
        },
      });
      Toast.show({
        type: "success",
        text1: "Cập nhật thành công",
        text2: "Thông tin đội cứu hộ đã được lưu.",
      });
      onSuccess?.();
      handleDismiss();
    } catch (error: unknown) {
      const err = error as ApiError;
      Toast.show({
        type: "error",
        text1: "Cập nhật thất bại",
        text2: err.message || "Không thể cập nhật thông tin đội lúc này.",
      });
    }
  }, [
    teamName,
    team.id,
    selectedVehicles,
    pickedImage,
    updateTeamProfileMutation,
    onSuccess,
    handleDismiss,
  ]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.45}
      />
    ),
    [],
  );

  const previewUri = pickedImage?.uri || team.imageUrl;

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      snapPoints={snapPoints}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backgroundStyle={{
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
      }}
      handleIndicatorStyle={{
        backgroundColor: theme.colors.border,
        width: 44,
      }}
    >
      <BottomSheetScrollView
        contentContainerStyle={{
          paddingHorizontal: Spacing.md,
          paddingBottom: Math.max(insets.bottom, 24) + 16,
          gap: 16,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between pt-1">
          <Text className="text-lg font-bold text-text">
            Chỉnh sửa thông tin đội
          </Text>
          <Pressable
            onPress={handleDismiss}
            className="w-8 h-8 rounded-full items-center justify-center active:opacity-70"
          >
            <Ionicons name="close" size={20} color={theme.colors.textMuted} />
          </Pressable>
        </View>

        {/* Ảnh đại diện đội */}
        <View className="items-center gap-2 py-1">
          <Pressable
            onPress={handlePickImage}
            style={{
              backgroundColor: `${theme.colors.primary}12`,
              borderColor: `${theme.colors.primary}35`,
            }}
            className="w-24 h-24 rounded-full border items-center justify-center overflow-hidden active:opacity-80"
          >
            {previewUri ? (
              <Image
                source={{ uri: previewUri }}
                className="w-full h-full"
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="camera" size={32} color={theme.colors.primary} />
            )}
          </Pressable>
          <Pressable onPress={handlePickImage} className="active:opacity-75">
            <Text className="text-xs font-semibold text-primary">
              {previewUri ? "Thay đổi ảnh đội" : "Chọn ảnh đại diện đội"}
            </Text>
          </Pressable>
        </View>

        {/* Tên đội */}
        <BottomSheetInput
          label="Tên đội cứu hộ"
          required
          value={teamName}
          onChangeText={(text) => {
            setTeamName(text);
            if (teamNameError && text.trim()) {
              setTeamNameError(undefined);
            }
          }}
          placeholder="Nhập tên đội cứu hộ"
          error={teamNameError}
          maxLength={80}
        />

        {/* Phương tiện */}
        <View>
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-sm font-bold text-text">
              Phương tiện của đội
            </Text>
            <Text className="text-xs text-text-muted">
              {selectedVehicles.length} phương tiện đã chọn
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-2">
            {COMMON_RESCUE_VEHICLES.map((vehicle) => (
              <VehicleChip
                key={vehicle.value}
                vehicle={vehicle}
                isSelected={selectedVehicleSet.has(vehicle.value)}
                onToggle={toggleVehicle}
                primaryColor={theme.colors.primary}
                borderColor={theme.colors.border}
                bgColor={theme.colors.background}
                textMutedColor={theme.colors.textMuted}
              />
            ))}
          </View>
        </View>

        {/* Actions */}
        <View className="flex-row gap-3 pt-2">
          <Button
            title="Hủy"
            variant="neutral"
            className="flex-1"
            onPress={handleDismiss}
            disabled={updateTeamProfileMutation.isPending}
          />
          <Button
            title="Lưu thay đổi"
            variant="primary"
            className="flex-1"
            loading={updateTeamProfileMutation.isPending}
            disabled={updateTeamProfileMutation.isPending}
            onPress={handleSubmit}
          />
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

EditTeamBottomSheet.displayName = "EditTeamBottomSheet";
export default EditTeamBottomSheet;
