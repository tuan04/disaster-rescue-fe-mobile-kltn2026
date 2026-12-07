import Badge from "@/components/common/Badge";
import {
  emergencyLevelLabel,
  emergencyLevelVariant,
  hazardTypeLabel,
  rescueStatusLabel,
  safePointTypeLabel,
} from "@/constants/mapPointLables";
import {
  getHazardIconDetails,
  getSafePointIconDetails,
  getWarehouseIconDetails,
} from "@/constants/mapPointMeta";
import { type AppTheme, useAppTheme } from "@/constants/theme";
import { formatDistance } from "@/helpers/route";
import type {
  EmergencyLevel,
  HazardType,
  MapPointRes,
  RequestStatus,
  SafePointType,
} from "@/types/map";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Image, type ImageSourcePropType, Pressable, Text, View } from "react-native";

export interface MapPointCardProps {
  item: MapPointRes & { distanceKm?: number };
  onPress: (id: string) => void;
  className?: string;
}

interface CardConfig {
  title: string;
  iconBgClass: string;
  iconUrl?: ImageSourcePropType;
  fallbackIcon: keyof typeof Ionicons.glyphMap;
  accentColor: string;
  distanceIcon: keyof typeof Ionicons.glyphMap;
  distanceTextClass: string;
  rightBadge: React.ReactNode;
  middleContent: React.ReactNode;
  footerLeft: React.ReactNode;
  actionLabel: string;
  actionBgClass: string;
  actionTextClass: string;
}

function getSafeServiceTag(subType: string): string {
  switch (subType) {
    case "EVACUATION_CENTER":
      return "🏠 Chỗ ở an toàn & lương thực";
    case "MEDICAL_STATION":
      return "🩺 Cấp cứu, sơ cứu & thuốc men";
    case "WATER_STATION":
      return "💧 Cung cấp nước sạch miễn phí";
    case "TEMPORARY_CAMP":
      return "⛺ Trại lưu trú tạm thời";
    default:
      return "🛡️ Trú ẩn an toàn & hỗ trợ y tế";
  }
}

function resolveCardConfig(item: MapPointRes, theme: AppTheme): CardConfig {
  switch (item.pointType) {
    case "HAZARD": {
      const isActive = item.status === "ACTIVE";
      const iconDetails = getHazardIconDetails(item);
      return {
        title: hazardTypeLabel[item.subType as HazardType] || "Điểm nguy hiểm",
        iconBgClass: "bg-warning/10",
        iconUrl: iconDetails?.iconUrl,
        fallbackIcon: "warning",
        accentColor: theme.colors.warning,
        distanceIcon: "warning-outline",
        distanceTextClass: "text-warning",
        rightBadge: (
          <View
            className={`rounded-full px-2.5 py-1 ${
              isActive ? "bg-danger/10" : "bg-success/10"
            }`}
          >
            <Text
              className={`text-[10px] font-bold ${
                isActive ? "text-danger" : "text-success"
              }`}
            >
              {isActive ? "Đang diễn ra" : "Đã an toàn"}
            </Text>
          </View>
        ),
        middleContent: (
          <View className="mt-3 flex-row items-center rounded-md bg-warning/10 px-3 py-2">
            <Ionicons
              name="information-circle-outline"
              size={14}
              color={theme.colors.warning}
            />
            <Text
              className="ml-1.5 text-[11px] text-text-muted font-medium flex-1"
              numberOfLines={1}
            >
              {isActive
                ? "Chú ý quan sát và tránh di chuyển qua tâm cảnh báo"
                : "Khu vực này đã được đội xử lý và an toàn trở lại"}
            </Text>
          </View>
        ),
        footerLeft: (
          <View className="flex-row items-center flex-1 mr-2">
            <View
              className={`h-2 w-2 rounded-full mr-1.5 ${
                isActive ? "bg-warning" : "bg-success"
              }`}
            />
            <Text
              className="text-xs text-text-muted font-medium"
              numberOfLines={1}
            >
              {isActive ? "Khu vực có rủi ro cao" : "Đã thông tuyến an toàn"}
            </Text>
          </View>
        ),
        actionLabel: "Xem cảnh báo",
        actionBgClass: "bg-warning/10 active:bg-warning/20",
        actionTextClass: "text-warning",
      };
    }

    case "SAFE_ZONE": {
      const isActive = item.status !== "INACTIVE";
      const iconDetails = getSafePointIconDetails(item);
      return {
        title: safePointTypeLabel[item.subType as SafePointType] || "Điểm an toàn",
        iconBgClass: "bg-success/10",
        iconUrl: iconDetails?.iconUrl,
        fallbackIcon: "shield-checkmark",
        accentColor: theme.colors.success,
        distanceIcon: "shield-checkmark-outline",
        distanceTextClass: "text-success",
        rightBadge: (
          <View
            className={`rounded-full px-2.5 py-1 ${
              isActive ? "bg-success/10" : "bg-surfaceVariant"
            }`}
          >
            <Text
              className={`text-[10px] font-bold ${
                isActive ? "text-success" : "text-text-muted"
              }`}
            >
              {isActive ? "Đang tiếp nhận" : "Tạm ngưng"}
            </Text>
          </View>
        ),
        middleContent: (
          <View className="mt-3 flex-row items-center rounded-md bg-success/10 px-3 py-2">
            <Text
              className="text-[11px] text-text-muted font-medium flex-1"
              numberOfLines={1}
            >
              {getSafeServiceTag(item.subType)}
            </Text>
          </View>
        ),
        footerLeft: (
          <View className="flex-row items-center flex-1 mr-2">
            <View
              className={`h-2 w-2 rounded-full mr-1.5 ${
                isActive ? "bg-success" : "bg-textMuted"
              }`}
            />
            <Text
              className="text-xs text-text-muted font-medium"
              numberOfLines={1}
            >
              {isActive ? "Sẵn sàng đón người dân" : "Hết sức chứa tiếp nhận"}
            </Text>
          </View>
        ),
        actionLabel: "Xem địa điểm",
        actionBgClass: "bg-success/10 active:bg-success/20",
        actionTextClass: "text-success",
      };
    }

    case "WARE_HOUSE": {
      const isActive = item.status !== "INACTIVE";
      const iconDetails = getWarehouseIconDetails();
      return {
        title: item.subType || "Kho tiếp tế nhu yếu phẩm",
        iconBgClass: "bg-secondary/10",
        iconUrl: iconDetails?.iconUrl,
        fallbackIcon: "business",
        accentColor: theme.colors.secondary,
        distanceIcon: "cube-outline",
        distanceTextClass: "text-secondary",
        rightBadge: (
          <View
            className={`rounded-full px-2.5 py-1 ${
              isActive ? "bg-secondary/10" : "bg-surfaceVariant"
            }`}
          >
            <Text
              className={`text-[10px] font-bold ${
                isActive ? "text-secondary" : "text-text-muted"
              }`}
            >
              {isActive ? "Đang mở cửa" : "Tạm đóng"}
            </Text>
          </View>
        ),
        middleContent: (
          <View className="mt-3 flex-row items-center rounded-md bg-secondary/10 px-3 py-2">
            <Ionicons name="cube" size={13} color={theme.colors.secondary} />
            <Text
              className="ml-1.5 text-[11px] text-text-muted font-medium flex-1"
              numberOfLines={1}
            >
              Áo phao • Lương thực khô • Nước sạch • Thuốc men & Dụng cụ y tế
            </Text>
          </View>
        ),
        footerLeft: (
          <View className="flex-row items-center flex-1 mr-2">
            <View
              className={`h-2 w-2 rounded-full mr-1.5 ${
                isActive ? "bg-secondary" : "bg-textMuted"
              }`}
            />
            <Text
              className="text-xs text-text-muted font-medium"
              numberOfLines={1}
            >
              {isActive ? "Điểm tiếp nhận & phân phát" : "Tạm dừng phát nhu yếu phẩm"}
            </Text>
          </View>
        ),
        actionLabel: "Chi tiết kho",
        actionBgClass: "bg-secondary/10 active:bg-secondary/20",
        actionTextClass: "text-secondary",
      };
    }

    case "SOS":
    default: {
      const isHighPriority = item.priority === "HIGH";
      const isPending = item.status === "PENDING";
      const isAccepted = item.status === "ACCEPTED";
      const statusText =
        rescueStatusLabel[item.status as RequestStatus] || item.status;
      const statusBadge = isPending
        ? {
            bg: "bg-warning/15",
            text: "text-warning",
            dot: "bg-warning",
            label: "Đang chờ cứu viện",
          }
        : isAccepted
          ? {
              bg: "bg-secondary/15",
              text: "text-secondary",
              dot: "bg-secondary",
              label: "Đội đang tiếp cận",
            }
          : {
              bg: "bg-success/15",
              text: "text-success",
              dot: "bg-success",
              label: "Đã an toàn",
            };

      return {
        title: item.subType || "Yêu cầu cứu trợ khẩn cấp",
        iconBgClass: isHighPriority ? "bg-danger/15" : "bg-danger/10",
        fallbackIcon: isHighPriority ? "alert-circle" : "help-buoy",
        accentColor: theme.colors.danger,
        distanceIcon: "navigate",
        distanceTextClass: "text-danger",
        rightBadge: (
          <Badge
            variant={
              emergencyLevelVariant[(item.priority as EmergencyLevel) || "MEDIUM"] ||
              "warning"
            }
            label={
              emergencyLevelLabel[(item.priority as EmergencyLevel) || "MEDIUM"] ||
              item.priority ||
              "Trung bình"
            }
            size="sm"
          />
        ),
        middleContent: (
          <View className="mt-3 flex-row items-center gap-2">
            <View
              className={`flex-row items-center rounded-full px-2.5 py-1 ${statusBadge.bg}`}
            >
              <View className={`h-1.5 w-1.5 rounded-full mr-1.5 ${statusBadge.dot}`} />
              <Text className={`text-[11px] font-bold ${statusBadge.text}`}>
                {statusBadge.label}
              </Text>
            </View>
            <View className="rounded-full bg-surfaceVariant px-2.5 py-1">
              <Text className="text-[11px] font-medium text-text-muted">
                SOS Khẩn cấp
              </Text>
            </View>
          </View>
        ),
        footerLeft: (
          <View className="flex-row items-center flex-1 mr-2">
            <Ionicons
              name="time-outline"
              size={13}
              color={theme.colors.textMuted}
            />
            <Text
              className="ml-1 text-xs text-text-muted font-medium"
              numberOfLines={1}
            >
              {statusText}
            </Text>
          </View>
        ),
        actionLabel: "Chi tiết",
        actionBgClass: "bg-danger/10 active:bg-danger/20",
        actionTextClass: "text-danger",
      };
    }
  }
}

export default function MapPointCard({
  item,
  onPress,
  className = "",
}: MapPointCardProps) {
  const theme = useAppTheme();
  const distance = formatDistance(item.distanceKm);
  const config = resolveCardConfig(item, theme);

  return (
    <Pressable
      onPress={() => onPress(item.id)}
      className={`mb-3.5 rounded-md bg-surface p-4 border border-border active:opacity-85 ${className}`}
    >
      {/* Header: Icon + Tiêu đề/Khoảng cách + Badge */}
      <View className="flex-row items-start justify-between">
        <View className="flex-row items-center flex-1 mr-2">
          <View
            className={`mr-3 h-12 w-12 items-center justify-center rounded-md ${config.iconBgClass}`}
          >
            {config.iconUrl ? (
              <Image
                source={config.iconUrl}
                className="h-7 w-7"
                resizeMode="contain"
              />
            ) : (
              <Ionicons
                name={config.fallbackIcon}
                size={24}
                color={config.accentColor}
              />
            )}
          </View>

          <View className="flex-1 justify-center">
            <Text
              className="text-base font-bold text-text mb-0.5"
              numberOfLines={1}
            >
              {config.title}
            </Text>

            {distance ? (
              <View className="flex-row items-center">
                <Ionicons
                  name={config.distanceIcon}
                  size={12}
                  color={config.accentColor}
                />
                <Text
                  className={`ml-1 text-xs font-semibold ${config.distanceTextClass}`}
                >
                  Cách bạn {distance}
                </Text>
              </View>
            ) : (
              <Text className="text-[11px] text-text-muted">
                Tọa độ: {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
              </Text>
            )}
          </View>
        </View>

        {config.rightBadge}
      </View>

      {/* Dải thông tin ở giữa */}
      {config.middleContent}

      {/* Footer */}
      <View className="mt-3 flex-row items-center justify-between border-t border-gray-100 dark:border-gray-800 pt-3">
        {config.footerLeft}

        <Pressable
          hitSlop={6}
          onPress={() => onPress(item.id)}
          className={`flex-row items-center rounded-md px-3 py-1.5 ${config.actionBgClass}`}
        >
          <Text className={`text-xs font-bold mr-1 ${config.actionTextClass}`}>
            {config.actionLabel}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={13}
            color={config.accentColor}
          />
        </Pressable>
      </View>
    </Pressable>
  );
}
