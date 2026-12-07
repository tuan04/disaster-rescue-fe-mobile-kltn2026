import AppModal from "@/components/common/AppModal";
import Button from "@/components/common/Button";
import Badge from "@/components/common/Badge";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { ShimmerBar, useShimmerAnimation } from "@/components/common/ShimmerBar";
import SheetDetailRow from "@/components/map/SheetDetailRow";
import {
  emergencyLevelLabel,
  emergencyLevelVariant,
  hazardTypeLabel,
  pointTypeLabel,
  rescueStatusLabel,
  safePointTypeLabel,
} from "@/constants/mapPointLables";
import { HAZARD_DANGER_RADIUS } from "@/constants/mapPointMeta";
import { calculateDistanceMeters } from "@/helpers/route";
import {
  useMapPointDetailQuery,
  useMyActiveTeamQuery,
  useResolveHazardReportMutation,
  useVoteHazardResolvedMutation,
} from "@/hooks/queries";
import { useLocation } from "@/hooks/useLocation";
import Toast from "react-native-toast-message";
import type { RootState } from "@/store";
import type { MapPointDetailRes } from "@/types/map";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { makePhoneCall } from "@/helpers/phone";
import React, { useCallback, useState } from "react";
import {
  Image,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useTheme } from "@/constants/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";

const LEADER_OBSERVATION_BUFFER_METERS = 150;

const SKELETON_ROWS = [
  { labelWidth: "32%" as const, valueWidth: 92, valueHeight: 24, radius: 12 },
  { labelWidth: "28%" as const, valueWidth: "54%" as const, valueHeight: 14, radius: 6 },
  { labelWidth: "34%" as const, valueWidth: "42%" as const, valueHeight: 14, radius: 6 },
  { labelWidth: "26%" as const, valueWidth: 100, valueHeight: 24, radius: 12 },
];

function MapPointDetailSkeleton({
  onClose,
  iconColor,
}: {
  onClose: () => void;
  iconColor: string;
}) {
  const shimmerAnim = useShimmerAnimation();

  return (
    <View>
      <View className="flex-row items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-gray-800">
        <ShimmerBar
          shimmerAnim={shimmerAnim}
          width="48%"
          height={22}
          borderRadius={6}
          sweepDistance={320}
        />
        <Pressable
          onPress={onClose}
          className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 items-center justify-center active:opacity-70"
        >
          <Ionicons name="close" size={18} color={iconColor} />
        </Pressable>
      </View>

      <View className="mt-1">
        {SKELETON_ROWS.map((row, index) => (
          <View
            key={index}
            className="flex-row items-center justify-between py-2.5 border-b border-gray-100 dark:border-gray-800"
          >
            <ShimmerBar
              shimmerAnim={shimmerAnim}
              width={row.labelWidth}
              height={14}
              borderRadius={6}
            />
            <ShimmerBar
              shimmerAnim={shimmerAnim}
              width={row.valueWidth}
              height={row.valueHeight}
              borderRadius={row.radius}
              sweepDistance={280}
            />
          </View>
        ))}

        <View className="py-2.5 border-b border-gray-100 dark:border-gray-800 gap-2">
          <ShimmerBar
            shimmerAnim={shimmerAnim}
            width="24%"
            height={14}
            borderRadius={6}
          />
          <ShimmerBar
            shimmerAnim={shimmerAnim}
            width="100%"
            height={14}
            borderRadius={6}
            sweepDistance={360}
          />
          <ShimmerBar
            shimmerAnim={shimmerAnim}
            width="72%"
            height={14}
            borderRadius={6}
            sweepDistance={320}
          />
        </View>
      </View>

      <View className="mt-5">
        <ShimmerBar
          shimmerAnim={shimmerAnim}
          width="100%"
          height={44}
          borderRadius={12}
          sweepDistance={360}
        />
      </View>
    </View>
  );
}

export interface MapPointDetailBottomSheetProps {
  pointId: string | null;
  onDismiss?: () => void;
  snapPoints?: string[];
  onRescue?: (detail: MapPointDetailRes) => void;
  isAccepting?: boolean;
}

export const MapPointDetailBottomSheet = React.forwardRef<
  BottomSheetModal,
  MapPointDetailBottomSheetProps
>(({ pointId, onDismiss, snapPoints: customSnapPoints, onRescue, isAccepting = false }, ref) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const auth = useSelector((state: RootState) => state.auth);
  const isAuthenticated = auth?.isAuthenticated;
  const user = auth?.user;
  const isRescuerOrLeader = Boolean(
    isAuthenticated && (user?.role === "RESCUER" || user?.role === "LEADER")
  );
  const { data: myTeam } = useMyActiveTeamQuery({ enabled: isRescuerOrLeader });
  const isApprovedLeader = Boolean(
    isRescuerOrLeader &&
    user?.id &&
    myTeam &&
    myTeam.leaderId === user.id &&
    myTeam.approvalStatus === "APPROVED" &&
    myTeam.status !== "DISBANDED",
  );

  const maxDynamicContentSize = Math.round(windowHeight * 0.9);

  const {
    data: detail,
    isLoading,
    isError,
    refetch,
  } = useMapPointDetailQuery(pointId);
  const { coords, isRealLocation } = useLocation();
  const voteHazardMutation = useVoteHazardResolvedMutation();
  const resolveHazardMutation = useResolveHazardReportMutation();
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number>(0);
  const [isPreviewVisible, setIsPreviewVisible] = useState<boolean>(false);
  const [pendingResolveHazard, setPendingResolveHazard] = useState<{
    hazardId: string;
    latitude: number;
    longitude: number;
  } | null>(null);

  const handleOpenImagePreview = useCallback((urls: string[], index: number) => {
    if (!urls || urls.length === 0) return;
    setPreviewImages(urls);
    setPreviewIndex(index);
    setIsPreviewVisible(true);
  }, []);

  const handleVoteHazardResolved = async (hazardId: string) => {
    try {
      await voteHazardMutation.mutateAsync(hazardId);
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Không thể gửi xác nhận",
        text2: error?.message || "Vui lòng thử lại sau.",
      });
    }
  };

  const handleLeaderResolveHazard = (hazardId: string) => {
    if (!isRealLocation || !coords) return;
    setPendingResolveHazard({
      hazardId,
      latitude: coords.latitude,
      longitude: coords.longitude,
    });
  };

  const handleConfirmResolveHazard = async () => {
    if (!pendingResolveHazard) return;
    const { hazardId, latitude, longitude } = pendingResolveHazard;
    try {
      await resolveHazardMutation.mutateAsync({
        hazardId,
        latitude,
        longitude,
      });
      setPendingResolveHazard(null);
      handleClose();
    } catch (error: any) {
      setPendingResolveHazard(null);
      Toast.show({
        type: "error",
        text1: "Không thể cập nhật trạng thái",
        text2: error?.message || "Vui lòng thử lại khi lại gần điểm nguy hiểm.",
      });
    }
  };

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

  const handleClose = () => {
    if (ref && "current" in ref && ref.current) {
      ref.current.dismiss();
    } else {
      onDismiss?.();
    }
  };

  const handleCallPhone = (phone?: string) => {
    makePhoneCall(phone);
  };

  const getPhone = (data: MapPointDetailRes): string | undefined => {
    if (data.pointType === "SOS") return data.detail.reporterPhone;
    if (data.pointType === "SAFE_ZONE") return data.detail.contactPhone;
    if (data.pointType === "WARE_HOUSE") return data.detail.managerPhone;
    return undefined;
  };

  const renderDetailContent = (data: MapPointDetailRes) => {
    switch (data.pointType) {
      case "SOS":
        return (
          <View className="mt-1">
            <SheetDetailRow label="Địa chỉ" value={data.address} />
            <SheetDetailRow
              label="Mức độ khẩn cấp"
              value={
                <Badge
                  variant={
                    emergencyLevelVariant[data.detail.emergencyLevel] ||
                    "warning"
                  }
                  label={
                    emergencyLevelLabel[data.detail.emergencyLevel] ||
                    data.detail.emergencyLevel
                  }
                  size="sm"
                />
              }
            />
            <SheetDetailRow
              label="Trạng thái"
              value={rescueStatusLabel[data.detail.status] || data.detail.status}
            />
            <SheetDetailRow label="SĐT người báo" value={data.detail.reporterPhone} />
            <SheetDetailRow
              label="Nguồn"
              value={data.detail.source}
            />
            <SheetDetailRow label="Nội dung cầu cứu" value={data.detail.content} />
          </View>
        );

      case "HAZARD":
        return (
          <View className="mt-1">
            <SheetDetailRow label="Địa chỉ" value={data.address} />
            <SheetDetailRow
              label="Loại mối nguy"
              value={
                hazardTypeLabel[data.detail.hazardType] ||
                data.detail.hazardType
              }
            />
            <SheetDetailRow
              label="Trạng thái"
              value={
                data.detail.status === "ACTIVE"
                  ? "Đang có hiệu lực"
                  : data.detail.status === "RESOLVED"
                    ? "Đã xử lý"
                    : data.detail.status === "REJECTED"
                      ? "Đã hủy"
                      : data.detail.status
              }
            />
            <SheetDetailRow
              label="Bán kính ảnh hưởng"
              value={
                data.detail.radiusMeters != null
                  ? `${data.detail.radiusMeters} m`
                  : undefined
              }
            />
            <SheetDetailRow
              label="Xác nhận hết nguy hiểm"
              value={`${data.detail.resolveVoteCount ?? 0} lượt từ cộng đồng`}
            />
            <SheetDetailRow label="Mô tả" value={data.detail.description} />
            {data.detail.imageUrls && data.detail.imageUrls.length > 0 && (
              <View className="mt-3">
                <Text className="mb-2 text-sm font-semibold text-text">
                  Hình ảnh ghi nhận
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {data.detail.imageUrls.map((imgUrl, index) => (
                    <Pressable
                      key={index}
                      onPress={() =>
                        handleOpenImagePreview(data.detail.imageUrls ?? [], index)
                      }
                      className="active:opacity-75"
                    >
                      <Image
                        source={{ uri: imgUrl }}
                        className="h-20 w-20 rounded-md bg-surface"
                        resizeMode="cover"
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
        );

      case "SAFE_ZONE":
        return (
          <View className="mt-1">
            <SheetDetailRow label="Tên điểm an toàn" value={data.detail.name} />
            <SheetDetailRow label="Địa chỉ" value={data.address} />
            <SheetDetailRow
              label="Loại điểm"
              value={
                safePointTypeLabel[data.detail.safePointType] ||
                data.detail.safePointType
              }
            />
            <SheetDetailRow label="SĐT liên hệ" value={data.detail.contactPhone} />
          </View>
        );

      case "WARE_HOUSE":
        return (
          <View className="mt-1">
            <SheetDetailRow label="Tên kho hàng" value={data.detail.name} />
            <SheetDetailRow label="Địa chỉ" value={data.address} />
            <SheetDetailRow label="SĐT quản lý" value={data.detail.managerPhone} />
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={customSnapPoints}
      enableDynamicSizing={!customSnapPoints}
      maxDynamicContentSize={maxDynamicContentSize}
      backdropComponent={renderBackdrop}
      onDismiss={() => {
        setIsPreviewVisible(false);
        onDismiss?.();
      }}
      backgroundStyle={{
        backgroundColor: theme.colors.surface,
      }}
      handleIndicatorStyle={{
        backgroundColor: theme.colors.outline || "#9CA3AF",
      }}
    >
      {Boolean(pointId) && (
        <BottomSheetScrollView
          contentContainerStyle={{
            padding: 16,
            paddingBottom: insets.bottom + 24,
          }}
        >
          {isLoading && (
            <MapPointDetailSkeleton
              onClose={handleClose}
              iconColor={theme.colors.onSurface}
            />
          )}

          {isError && !isLoading && (
            <View className="items-center justify-center p-6 py-8">
              <Ionicons name="alert-circle-outline" size={48} color={theme.colors.error} />
              <Text className="mt-2 text-base font-bold text-text">
                Không thể tải thông tin
              </Text>
              <Text className="mt-1 text-center text-xs text-text-muted">
                Đã có lỗi xảy ra khi lấy dữ liệu điểm thảm họa này.
              </Text>
              <Button
                title="Thử lại"
                onPress={() => refetch()}
                variant="danger"
                className="mt-4 min-h-[40px]"
              />
            </View>
          )}

          {detail && !isLoading && (
            <>
              <View className="flex-row items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-gray-800">
                <Text className="text-title font-bold text-text">
                  {pointTypeLabel[detail.pointType]}
                </Text>
                <Pressable
                  onPress={handleClose}
                  className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 items-center justify-center active:opacity-70"
                >
                  <Ionicons name="close" size={18} color={theme.colors.onSurface} />
                </Pressable>
              </View>

              {renderDetailContent(detail)}

          {(() => {
            const phone = getPhone(detail);
            const isPending = detail.pointType === "SOS" && detail.detail.status === "PENDING";
            // Chỉ hiện nút nhận cứu hộ cho Đội trưởng của đội đã được phê duyệt
            const showRescueButton = detail.pointType === "SOS" && isApprovedLeader;
            const canRescue = showRescueButton && isPending && !isAccepting;

            const isActiveHazard =
              detail.pointType === "HAZARD" && detail.detail.status === "ACTIVE";
            const hazardRadius =
              detail.pointType === "HAZARD"
                ? (detail.detail.radiusMeters ??
                  HAZARD_DANGER_RADIUS[detail.detail.hazardType] ??
                  50)
                : 0;
            const maxLeaderConfirmMeters =
              hazardRadius + LEADER_OBSERVATION_BUFFER_METERS;
            const distanceToHazard =
              isActiveHazard && isRealLocation && coords
                ? calculateDistanceMeters(
                    coords.latitude,
                    coords.longitude,
                    detail.latitude,
                    detail.longitude,
                  )
                : null;
            const canLeaderResolveDirectly =
              isActiveHazard &&
              isApprovedLeader &&
              distanceToHazard !== null &&
              distanceToHazard <= maxLeaderConfirmMeters;

            const showHazardVoteButton = isActiveHazard && !canLeaderResolveDirectly;
            const hasVotedResolved =
              detail.pointType === "HAZARD" && Boolean(detail.detail.hasVotedResolved);

            if (!phone && !showRescueButton && !isActiveHazard) return null;

            return (
              <View className="mt-6">
                {isActiveHazard && isApprovedLeader && !canLeaderResolveDirectly && (
                  <Text className="mb-2 text-center text-xs text-text-muted">
                    {distanceToHazard !== null
                      ? `Cần ở gần điểm nguy hiểm ${maxLeaderConfirmMeters}m để xác nhận an toàn trực tiếp`
                      : "Chưa có tín hiệu GPS thực tế để xác nhận khắc phục trực tiếp."}
                  </Text>
                )}

                <View className="flex-row gap-3">
                  {canLeaderResolveDirectly && (
                    <Button
                      title="Xác nhận đã an toàn"
                      onPress={() =>
                        !resolveHazardMutation.isPending &&
                        handleLeaderResolveHazard(detail.id)
                      }
                      disabled={resolveHazardMutation.isPending}
                      loading={resolveHazardMutation.isPending}
                      variant="primary"
                      icon={({ size, color }) => (
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={size}
                          color={color}
                        />
                      )}
                      className="flex-1"
                    />
                  )}

                  {showHazardVoteButton && (
                    <Button
                      title={
                        hasVotedResolved
                          ? "Bạn đã báo hết nguy hiểm"
                          : "Báo đã hết nguy hiểm"
                      }
                      onPress={() =>
                        !hasVotedResolved &&
                        !voteHazardMutation.isPending &&
                        handleVoteHazardResolved(detail.id)
                      }
                      disabled={hasVotedResolved || voteHazardMutation.isPending}
                      loading={voteHazardMutation.isPending}
                      variant="success"
                      icon={({ size, color }) => (
                        <Ionicons
                          name={
                            hasVotedResolved
                              ? "checkmark-circle"
                              : "checkmark-done-outline"
                          }
                          size={size}
                          color={color}
                        />
                      )}
                      className="flex-1"
                    />
                  )}

                  {showRescueButton && (
                    <Button
                      title={
                        isPending
                          ? "Cứu hộ"
                          : rescueStatusLabel[detail.detail.status] || detail.detail.status
                      }
                      onPress={() => canRescue && onRescue?.(detail)}
                      disabled={!canRescue}
                      loading={isAccepting}
                      variant="primary"
                      icon={({ size, color }) => (
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={size}
                          color={color}
                        />
                      )}
                      className="flex-1"
                    />
                  )}

                  {phone && (
                    <Button
                      title="Gọi điện"
                      onPress={() => handleCallPhone(phone)}
                      variant="success"
                      icon={({ size, color }) => (
                        <Ionicons name="call-outline" size={size} color={color} />
                      )}
                      className="flex-1"
                    />
                  )}
                </View>
              </View>
            );
          })()}
            </>
          )}
        </BottomSheetScrollView>
      )}

      <ImagePreviewModal
        visible={isPreviewVisible}
        images={previewImages}
        initialIndex={previewIndex}
        onClose={() => setIsPreviewVisible(false)}
      />

      <AppModal
        visible={pendingResolveHazard !== null}
        title="Xác nhận đã khắc phục"
        description="Xác nhận điểm nguy hiểm này hiện đã an toàn để xóa cảnh báo khỏi bản đồ?"
        dismissable={!resolveHazardMutation.isPending}
        onClose={() => !resolveHazardMutation.isPending && setPendingResolveHazard(null)}
      >
        <Button
          title="Hủy"
          variant="outline"
          onPress={() => setPendingResolveHazard(null)}
          disabled={resolveHazardMutation.isPending}
          className="flex-1"
        />
        <Button
          title="Xác nhận"
          variant="primary"
          onPress={handleConfirmResolveHazard}
          loading={resolveHazardMutation.isPending}
          disabled={resolveHazardMutation.isPending}
          className="flex-1"
        />
      </AppModal>
    </BottomSheetModal>
  );
});

MapPointDetailBottomSheet.displayName = "MapPointDetailBottomSheet";

export default MapPointDetailBottomSheet;