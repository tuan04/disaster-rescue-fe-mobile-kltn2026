import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import { SheetDetailRow } from "@/components/map/SheetDetailRow";
import {
    emergencyLevelLabel,
    emergencyLevelVariant,
    rescueStatusLabel,
} from "@/constants/mapPointLables";
import { useAppTheme } from "@/constants/theme";
import { formatDateTime } from "@/helpers/date";
import type { MapPointDetailRes } from "@/types/map";
import { Ionicons } from "@expo/vector-icons";
import {
    BottomSheetBackdrop,
    BottomSheetBackdropProps,
    BottomSheetModal,
    BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, { useCallback } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface PendingAssignmentDetailBottomSheetProps {
    item: MapPointDetailRes | null;
    snapPoints?: string[];
    onCall?: (phone?: string) => void;
    onViewOnMap?: (item: MapPointDetailRes) => void;
    onReject?: (item: MapPointDetailRes) => void;
    onRescue?: (item: MapPointDetailRes) => void;
    isRescuing?: boolean;
    onDismiss?: () => void;
}

export const PendingAssignmentDetailBottomSheet = React.forwardRef<
    BottomSheetModal,
    PendingAssignmentDetailBottomSheetProps
>(
    (
        {
            item,
            snapPoints: customSnapPoints,
            onCall,
            onViewOnMap,
            onDismiss,
        },
        ref,
    ) => {
        const theme = useAppTheme();
        const insets = useSafeAreaInsets();
        const { height: windowHeight } = useWindowDimensions();
        const maxDynamicContentSize = Math.round(windowHeight * 0.9);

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

        const handleClose = useCallback(() => {
            if (ref && "current" in ref && ref.current) {
                ref.current.dismiss();
            } else {
                onDismiss?.();
            }
        }, [ref, onDismiss]);

        if (!item) return null;

        const isSos = item.pointType === "SOS";
        const phone = isSos ? item.detail.reporterPhone : undefined;
        const emergencyLevel = isSos ? item.detail.emergencyLevel : "MEDIUM";
        const source = isSos ? item.detail.source : "APP";
        const content = isSos ? item.detail.content : "";

        return (
            <BottomSheetModal
                ref={ref}
                snapPoints={customSnapPoints}
                enableDynamicSizing={!customSnapPoints}
                maxDynamicContentSize={maxDynamicContentSize}
                backdropComponent={renderBackdrop}
                handleIndicatorStyle={{
                    backgroundColor: theme.colors.outline || "#9CA3AF",
                }}
                backgroundStyle={{ backgroundColor: theme.colors.surface }}
                onDismiss={onDismiss}
            >
                <BottomSheetScrollView
                    contentContainerStyle={{
                        padding: 16,
                        paddingBottom: insets.bottom + 24,
                    }}
                >
                    {/* Header */}
                    <View className="flex-row items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-gray-800">
                        <Text className="text-xl font-bold text-text">
                            Chi tiết nhiệm vụ được gán
                        </Text>
                        <Pressable
                            onPress={handleClose}
                            className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 items-center justify-center active:opacity-70"
                        >
                            <Ionicons
                                name="close"
                                size={18}
                                color={theme.colors.onSurface}
                            />
                        </Pressable>
                    </View>

                    {/* Chi tiết nội dung giống MapPointDetailBottomSheet */}
                    <View className="mt-1">
                        <SheetDetailRow
                            label="Địa chỉ"
                            value={
                                item.address ||
                                `${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}`
                            }
                        />
                        <SheetDetailRow
                            label="Mức độ khẩn cấp"
                            value={
                                <Badge
                                    variant={emergencyLevelVariant[emergencyLevel] || "warning"}
                                    label={emergencyLevelLabel[emergencyLevel] || emergencyLevel}
                                    size="sm"
                                />
                            }
                        />
                        {isSos && (
                            <SheetDetailRow
                                label="Trạng thái"
                                value={
                                    rescueStatusLabel[item.detail.status] || item.detail.status
                                }
                            />
                        )}
                        <SheetDetailRow label="SĐT người báo" value={phone} />
                        <SheetDetailRow label="Nguồn" value={source} />
                        <SheetDetailRow
                            label="Thời gian ghi nhận"
                            value={formatDateTime(item.createdAt)}
                        />
                        <SheetDetailRow
                            label="Nội dung cầu cứu"
                            value={content || "(Không có nội dung mô tả chi tiết)"}
                        />
                    </View>

                    {/* Actions */}
                    <View className="mt-6 flex-row gap-3">
                        <Button
                            title="Xem bản đồ"
                            onPress={() => {
                                handleClose();
                                onViewOnMap?.(item);
                            }}
                            variant="neutral"
                            icon={({ size, color }) => (
                                <Ionicons name="map-outline" size={size} color={color} />
                            )}
                            className="flex-1"
                        />
                        {phone && (
                            <Button
                                title="Gọi điện"
                                onPress={() => onCall?.(phone)}
                                variant="success"
                                icon={({ size, color }) => (
                                    <Ionicons name="call-outline" size={size} color={color} />
                                )}
                                className="flex-1"
                            />
                        )}
                    </View>
                </BottomSheetScrollView>
            </BottomSheetModal>
        );
    },
);

PendingAssignmentDetailBottomSheet.displayName =
    "PendingAssignmentDetailBottomSheet";

export default PendingAssignmentDetailBottomSheet;
