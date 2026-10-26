import Button from "@/components/common/Button";
import { useAppTheme, Spacing } from "@/constants/theme";
import { VEHICLE_ICONS } from "@/constants/rescueTeam";
import {
  useActiveCampaignsQuery,
  useRequestCreateTeamMutation,
} from "@/hooks/queries/useRescueTeamQueries";
import { ApiError } from "@/services/api";
import type { RootState } from "@/store";
import {
  COMMON_RESCUE_VEHICLES,
  type CampaignResponse,
  type VehicleOption,
} from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

export interface CreateTeamBottomSheetProps {
  onDismiss?: () => void;
  onSuccess?: () => void;
}

interface CampaignCardProps {
  campaign: CampaignResponse;
  isSelected: boolean;
  onSelect: (id: string) => void;
  primaryColor: string;
  borderColor: string;
  surfaceColor: string;
  textMutedColor: string;
}

const CampaignCard = React.memo<CampaignCardProps>(
  ({
    campaign,
    isSelected,
    onSelect,
    primaryColor,
    borderColor,
    surfaceColor,
    textMutedColor,
  }) => (
    <Pressable
      onPress={() => onSelect(campaign.id)}
      style={{
        borderColor: isSelected ? primaryColor : borderColor,
        backgroundColor: isSelected ? `${primaryColor}0D` : surfaceColor,
      }}
      className="p-3 rounded-xl border flex-row items-center justify-between active:opacity-80"
    >
      <View className="flex-row items-center flex-1 mr-2">
        <View className="flex-1">
          <Text
            className={`text-sm ${
              isSelected ? "font-bold text-primary" : "font-medium text-text"
            }`}
            numberOfLines={1}
          >
            {campaign.name}
          </Text>
          {campaign.startDate && (
            <Text className="text-[11px] text-text-muted mt-0.5">
              Bắt đầu: {campaign.startDate}
            </Text>
          )}
        </View>
      </View>

      <Ionicons
        name={isSelected ? "checkmark-circle" : "ellipse-outline"}
        size={20}
        color={isSelected ? primaryColor : textMutedColor}
      />
    </Pressable>
  ),
);
CampaignCard.displayName = "CampaignCard";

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
          backgroundColor: isSelected ? `${primaryColor}12` : bgColor,
        }}
        className="flex-row items-center px-3 py-2 rounded-xl border active:opacity-75"
      >
        <Ionicons
          name={iconName}
          size={15}
          color={isSelected ? primaryColor : textMutedColor}
          style={{ marginRight: 6 }}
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
VehicleChip.displayName = "VehicleChip";

export const CreateTeamBottomSheet = React.memo(
  React.forwardRef<BottomSheetModal, CreateTeamBottomSheetProps>(
    ({ onDismiss, onSuccess }, ref) => {
      const theme = useAppTheme();
      const insets = useSafeAreaInsets();
      const { user, isAuthenticated } = useSelector(
        (state: RootState) => state.auth,
      );

      const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
      const [teamName, setTeamName] = useState<string>("");
      const [selectedVehicles, setSelectedVehicles] = useState<string[]>([]);
      const [campaignError, setCampaignError] = useState<string | null>(null);
      const [teamNameError, setTeamNameError] = useState<string | null>(null);

      const { data: campaigns = [], isLoading: isLoadingCampaigns } =
        useActiveCampaignsQuery();
      const createTeamMutation = useRequestCreateTeamMutation();

      const selectedVehicleSet = useMemo(
        () => new Set(selectedVehicles),
        [selectedVehicles],
      );

      const leaderInfoText = useMemo(() => {
        if (user?.fullName && user?.phone) {
          return `${user.fullName} - ${user.phone}`;
        }
        return user?.fullName || user?.phone || "Chưa cập nhật thông tin";
      }, [user?.fullName, user?.phone]);

      const handleSelectCampaign = useCallback((id: string) => {
        setSelectedCampaignId(id);
        setCampaignError(null);
      }, []);

      const handleTeamNameChange = useCallback(
        (text: string) => {
          setTeamName(text);
          if (teamNameError) {
            setTeamNameError(null);
          }
        },
        [teamNameError],
      );

      const toggleVehicle = useCallback((value: string) => {
        setSelectedVehicles((prev) =>
          prev.includes(value)
            ? prev.filter((v) => v !== value)
            : [...prev, value],
        );
      }, []);

      const resetForm = useCallback(() => {
        setSelectedCampaignId("");
        setTeamName("");
        setSelectedVehicles([]);
        setCampaignError(null);
        setTeamNameError(null);
      }, []);

      const handleClose = useCallback(() => {
        if (createTeamMutation.isPending) return;
        if (ref && "current" in ref && ref.current) {
          ref.current.dismiss();
        }
        onDismiss?.();
      }, [createTeamMutation.isPending, onDismiss, ref]);

      const handleDismiss = useCallback(() => {
        resetForm();
        onDismiss?.();
      }, [onDismiss, resetForm]);

      const renderBackdrop = useCallback(
        (props: BottomSheetBackdropProps) => (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            opacity={0.5}
            pressBehavior="close"
          />
        ),
        [],
      );

      const handleSubmit = useCallback(async () => {
        setCampaignError(null);
        setTeamNameError(null);

        if (!isAuthenticated || !user) {
          Toast.show({
            type: "error",
            text1: "Yêu cầu đăng nhập",
            text2: "Vui lòng đăng nhập để thực hiện tính năng này.",
          });
          return;
        }

        let hasError = false;

        if (!selectedCampaignId) {
          setCampaignError("Vui lòng chọn chiến dịch bạn muốn tham gia.");
          hasError = true;
        }

        const trimmedName = teamName.trim();
        if (!trimmedName) {
          setTeamNameError("Vui lòng nhập tên đội cứu hộ.");
          hasError = true;
        } else if (trimmedName.length < 3) {
          setTeamNameError("Tên đội cứu hộ phải có ít nhất 3 ký tự.");
          hasError = true;
        }

        if (hasError) {
          return;
        }

        try {
          await createTeamMutation.mutateAsync({
            campaignId: selectedCampaignId,
            teamName: trimmedName,
            vehicles: selectedVehicles,
          });

          Toast.show({
            type: "success",
            text1: "Thành công",
            text2:
              "Đã gửi yêu cầu thành lập đội. Vui lòng chờ ban quản lý duyệt.",
          });

          resetForm();
          handleClose();
          onSuccess?.();
        } catch (error: any) {
          const err = error as ApiError;
          const details = err.details || {};
          let hasMappedFieldError = false;

          if (details.campaignId || details.campaign) {
            setCampaignError(details.campaignId || details.campaign);
            hasMappedFieldError = true;
          } else if (err.message?.toLowerCase().includes("chiến dịch")) {
            setCampaignError(err.message);
            hasMappedFieldError = true;
          }

          if (details.teamName) {
            setTeamNameError(details.teamName);
            hasMappedFieldError = true;
          } else if (
            err.message?.toLowerCase().includes("tên đội") ||
            err.message?.toLowerCase().includes("đã tồn tại")
          ) {
            setTeamNameError(err.message);
            hasMappedFieldError = true;
          }

          if (!hasMappedFieldError) {
            Toast.show({
              type: "error",
              text1: "Không thể tạo đội",
              text2:
                err.message ||
                "Gửi yêu cầu tạo đội thất bại. Vui lòng thử lại.",
            });
          }
        }
      }, [
        createTeamMutation,
        handleClose,
        isAuthenticated,
        onSuccess,
        resetForm,
        selectedCampaignId,
        selectedVehicles,
        teamName,
        user,
      ]);

      return (
        <BottomSheetModal
          ref={ref}
          topInset={insets.top}
          enableDynamicSizing={true}
          enablePanDownToClose={!createTeamMutation.isPending}
          enableOverDrag={false}
          keyboardBehavior="interactive"
          keyboardBlurBehavior="restore"
          android_keyboardInputMode="adjustResize"
          backdropComponent={renderBackdrop}
          backgroundStyle={{ backgroundColor: theme.colors.surface }}
          handleIndicatorStyle={{ backgroundColor: theme.colors.border }}
          onDismiss={handleDismiss}
        >
          <BottomSheetScrollView
            contentContainerStyle={{
              paddingHorizontal: Spacing.screenHorizontal,
              paddingTop: 8,
              paddingBottom: Math.max(insets.bottom, 16) + 16,
            }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="flex-row items-center justify-between pb-3 mb-3 border-b border-border">
              <Text className="text-lg font-bold text-text leading-tight">
                Đăng ký đội cứu hộ
              </Text>

              <Pressable
                onPress={handleClose}
                hitSlop={8}
                style={({ pressed }) => [
                  pressed && { backgroundColor: theme.colors.surfaceVariant },
                ]}
                className="w-8 h-8 rounded-full items-center justify-center"
              >
                <Ionicons
                  name="close"
                  size={20}
                  color={theme.colors.textMuted}
                />
              </Pressable>
            </View>

            <View className="gap-3">
              <View>
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-sm font-bold text-text">
                    Chiến dịch cứu hộ <Text className="text-danger">*</Text>
                  </Text>
                </View>

                {isLoadingCampaigns ? (
                  <View className="py-4 items-center justify-center">
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.primary}
                    />
                    <Text className="text-xs text-text-muted mt-1.5">
                      Đang tải danh sách chiến dịch...
                    </Text>
                  </View>
                ) : campaigns.length === 0 ? (
                  <View
                    style={{
                      backgroundColor: `${theme.colors.warning}15`,
                      borderColor: `${theme.colors.warning}33`,
                    }}
                    className="p-3.5 rounded-xl border"
                  >
                    <Text className="text-xs text-warning">
                      Hiện không có chiến dịch cứu trợ nào được khởi xướng.
                    </Text>
                  </View>
                ) : (
                  <View className="gap-2">
                    {campaigns.map((camp: CampaignResponse) => (
                      <CampaignCard
                        key={camp.id}
                        campaign={camp}
                        isSelected={selectedCampaignId === camp.id}
                        onSelect={handleSelectCampaign}
                        primaryColor={theme.colors.primary}
                        borderColor={theme.colors.border}
                        surfaceColor={theme.colors.surface}
                        textMutedColor={theme.colors.textMuted}
                      />
                    ))}
                  </View>
                )}

                {campaignError && (
                  <Text className="text-xs text-danger mt-1.5 font-medium">
                    {campaignError}
                  </Text>
                )}
              </View>

              <View>
                <Text className="text-sm font-bold text-text mb-2">
                  Tên đội cứu hộ <Text className="text-danger">*</Text>
                </Text>
                <TextInput
                  value={teamName}
                  onChangeText={handleTeamNameChange}
                  placeholder="VD: Đội phản ứng nhanh Ba Đình"
                  placeholderTextColor={theme.colors.textMuted}
                  style={{
                    backgroundColor: theme.colors.background,
                    borderColor: teamNameError
                      ? theme.colors.danger
                      : theme.colors.border,
                    color: theme.colors.text,
                  }}
                  className="p-3.5 rounded-xl border text-sm font-medium"
                  maxLength={80}
                />
                {teamNameError && (
                  <Text className="text-xs text-danger mt-1.5 font-medium">
                    {teamNameError}
                  </Text>
                )}
              </View>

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

              <View>
                <Text className="text-sm font-bold text-text mb-2">
                  Thông tin Đội trưởng
                </Text>
                <TextInput
                  value={leaderInfoText}
                  editable={false}
                  style={{
                    backgroundColor: theme.colors.surfaceVariant,
                    borderColor: theme.colors.border,
                    color: theme.colors.text,
                  }}
                  className="p-3.5 rounded-xl border text-sm font-medium opacity-80"
                />
              </View>

              <View className="flex-row gap-3 pt-2">
                <Button
                  title="Hủy"
                  variant="outline"
                  onPress={handleClose}
                  disabled={createTeamMutation.isPending}
                  className="flex-1"
                />
                <Button
                  title="Gửi yêu cầu"
                  variant="primary"
                  onPress={handleSubmit}
                  loading={createTeamMutation.isPending}
                  disabled={createTeamMutation.isPending}
                  className="flex-1"
                />
              </View>
            </View>
          </BottomSheetScrollView>
        </BottomSheetModal>
      );
    },
  ),
);

CreateTeamBottomSheet.displayName = "CreateTeamBottomSheet";

export default CreateTeamBottomSheet;
