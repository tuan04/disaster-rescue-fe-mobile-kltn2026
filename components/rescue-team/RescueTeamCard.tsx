import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import { useAppTheme } from "@/constants/theme";
import type { TeamSummaryResponse } from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  Alert,
  Linking,
  Pressable,
  type StyleProp,
  Text,
  View,
  type ViewStyle,
} from "react-native";

export interface RescueTeamCardProps {
  item: TeamSummaryResponse;
  onPress?: (team: TeamSummaryResponse) => void;
  onContact?: (team: TeamSummaryResponse) => void;
  onJoin?: (team: TeamSummaryResponse) => void;
  showJoinButton?: boolean;
  isJoining?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

const VEHICLE_META: Record<
  string,
  { label: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  CANOE: { label: "Ca nô", icon: "boat-outline" },
  BOAT: { label: "Thuyền cứu sinh", icon: "boat-outline" },
  PICKUP_TRUCK: { label: "Xe bán tải", icon: "car-outline" },
  TRUCK: { label: "Xe tải", icon: "car-outline" },
  AMBULANCE: { label: "Xe cứu thương", icon: "medkit-outline" },
  JET_SKI: { label: "Mô tô nước", icon: "water-outline" },
};

export default function RescueTeamCard({
  item,
  onPress,
  onContact,
  onJoin,
  showJoinButton = true,
  isJoining = false,
  style,
  className = "",
}: RescueTeamCardProps) {
  const theme = useAppTheme();

  const handleCall = () => {
    if (item.leaderPhone) {
      Linking.openURL(`tel:${item.leaderPhone}`).catch(() => {
        Alert.alert("Lỗi", "Không thể thực hiện cuộc gọi trên thiết bị này.");
      });
    } else {
      Alert.alert(
        "Thông báo",
        "Đội cứu hộ này hiện chưa cập nhật số điện thoại liên lạc của đội trưởng.",
      );
    }
  };

  const handleContact = () => {
    if (onContact) {
      onContact(item);
    } else {
      handleCall();
    }
  };

  const handleJoin = () => {
    onJoin?.(item);
  };

  return (
    <Pressable
      onPress={() => onPress?.(item)}
      style={[{ borderColor: theme.colors.border }, style]}
      className={`rounded-md bg-surface p-4 shadow-xs border active:opacity-95 ${className}`}
    >
      {/* 1. Tên đội cứu hộ */}
      <View className="mb-2">
        <Text
          className="text-base font-bold text-text leading-tight"
          numberOfLines={1}
        >
          {item.teamName}
        </Text>
      </View>

      {/* 2. Thông tin chi tiết */}
      <View className="gap-1.5 mb-2.5">
        {item.campaignName ? (
          <View className="flex-row items-center">
            <Ionicons
              name="flag-outline"
              size={14}
              color={theme.colors.primary}
              style={{ marginRight: 6 }}
            />
            <Text className="text-xs text-text-muted flex-1" numberOfLines={1}>
              Chiến dịch:{" "}
              <Text className="font-semibold text-text">
                {item.campaignName}
              </Text>
            </Text>
          </View>
        ) : null}

        <View className="flex-row items-center">
          <Ionicons
            name="person-outline"
            size={14}
            color={theme.colors.textMuted}
            style={{ marginRight: 6 }}
          />
          <Text className="text-xs text-text-muted flex-1" numberOfLines={1}>
            Đội trưởng:{" "}
            <Text className="font-semibold text-text">
              {item.leaderName || "Chưa cập nhật"}
            </Text>
          </Text>
        </View>
      </View>

      {/* 3. Danh sách phương tiện */}
      <View className="flex-row items-center justify-between mb-3.5">
        <View className="flex-1">
          {item.vehicles && item.vehicles.length > 0 ? (
            <View className="flex-row flex-wrap gap-1.5">
              {item.vehicles.map((vKey, index) => {
                const meta = VEHICLE_META[vKey] || {
                  label: vKey,
                  icon: "car-outline" as const,
                };
                return (
                  <Badge
                    key={`${vKey}-${index}`}
                    variant="secondary"
                    icon={meta.icon}
                    label={meta.label}
                    size="sm"
                  />
                );
              })}
            </View>
          ) : (
            <Text className="text-xs text-text-muted italic">
              Không có phương tiện cơ giới
            </Text>
          )}
        </View>
      </View>

      {/* 4. Hai nút: Liên hệ & Tham gia đội (chỉ hiển thị khi có quyền) */}
      <View className="flex-row gap-2.5">
        <Button
          size="sm"
          title="Liên hệ"
          variant="success"
          onPress={handleContact}
          icon={({ size, color }) => (
            <Ionicons name="call-outline" size={size} color={color} />
          )}
          className="flex-1"
        />

        {showJoinButton && Boolean(onJoin) && (
          <Button
            size="sm"
            title="Tham gia đội"
            variant="primary"
            onPress={handleJoin}
            loading={isJoining}
            disabled={isJoining}
            icon={({ size, color }) => (
              <Ionicons name="person-add-outline" size={size} color={color} />
            )}
            className="flex-1"
          />
        )}
      </View>
    </Pressable>
  );
}
