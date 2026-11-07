import AppImage from "@/components/common/AppImage";
import Button from "@/components/common/Button";
import { getRoleLabel } from "@/constants/rescueTeam";
import { useAppTheme } from "@/constants/theme";
import { formatDateTime, formatRelativeTime } from "@/helpers/date";
import type { TeamInvitationResponse } from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  type StyleProp,
  Text,
  View,
  type ViewStyle,
} from "react-native";

export interface TeamInvitationCardProps {
  item: TeamInvitationResponse;
  onAccept?: (item: TeamInvitationResponse) => void;
  onDecline?: (item: TeamInvitationResponse) => void;
  onCancelRequest?: (item: TeamInvitationResponse) => void;
  isAccepting?: boolean;
  isDeclining?: boolean;
  isCancelling?: boolean;
  isActionDisabled?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

function TeamInvitationCard({
  item,
  onAccept,
  onDecline,
  onCancelRequest,
  isAccepting = false,
  isDeclining = false,
  isCancelling = false,
  isActionDisabled = false,
  style,
  className = "",
}: TeamInvitationCardProps) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
        style,
      ]}
      className={`p-4 ${className}`}
    >
      {/* 1. Header thiệp mời: Avatar đội bên trái, Tên đội & Tên chiến dịch bên phải */}
      <View className="flex-row items-center">
        <AppImage
          source={item.avatarUrl}
          variant="avatar"
          width={46}
          height={46}
          fallbackIcon="shield-checkmark"
          className="mr-3"
        />

        <View className="flex-1 justify-center">
          <Text className="text-base font-bold text-text leading-tight">
            {item.teamName}
          </Text>

          {item.campaignName ? (
            <View className="flex-row items-center mt-1">
              <Ionicons
                name="flag-outline"
                size={13}
                color={theme.colors.textMuted}
                style={{ marginRight: 4 }}
              />
              <Text
                className="text-xs text-text-muted flex-1"
                numberOfLines={2}
              >
                {item.campaignName}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* 2. Chi tiết vai trò, người gửi và thời gian */}
      <View
        style={{
          backgroundColor: theme.colors.background,
          borderColor: `${theme.colors.border}`,
        }}
        className="p-2.5 rounded-md border mt-3 gap-1.5"
      >
        {item.roleInTeam && (
          <View className="flex-row items-center">
            <Ionicons
              name="shield-outline"
              size={13}
              color={theme.colors.textMuted}
              style={{ marginRight: 6 }}
            />
            <Text className="text-xs text-text-muted">
              Vai trò:{" "}
              <Text className="font-semibold text-text">
                {getRoleLabel(item.roleInTeam)}
              </Text>
            </Text>
          </View>
        )}

        {item.leaderName && (
          <View className="flex-row items-center">
            <Ionicons
              name="person-outline"
              size={13}
              color={theme.colors.textMuted}
              style={{ marginRight: 6 }}
            />
            <Text className="text-xs text-text-muted">
              Đội trưởng:{" "}
              <Text className="font-semibold text-text">
                {item.leaderName}
              </Text>
              {item.leaderPhone ? ` (${item.leaderPhone})` : ""}
            </Text>
          </View>
        )}

        {item.createdAt && (
          <View className="flex-row items-center">
            <Ionicons
              name="time-outline"
              size={13}
              color={theme.colors.textMuted}
              style={{ marginRight: 6 }}
            />
            <Text className="text-xs text-text-muted">
              Gửi lúc:{" "}
              <Text className="font-medium text-text">
                {formatRelativeTime(item.createdAt) ||
                  formatDateTime(item.createdAt)}
              </Text>
            </Text>
          </View>
        )}
      </View>

      {/* 3. Hàng nút thao tác */}
      {item.membershipStatus === "REQUESTED" ? (
        <View className="flex-row items-center mt-3.5 pt-1">
          <Button
            title="Hủy yêu cầu"
            variant="outline"
            size="sm"
            className="flex-1"
            style={{ borderColor: theme.colors.danger }}
            textStyle={{ color: theme.colors.danger }}
            disabled={isActionDisabled}
            loading={isCancelling}
            onPress={() => onCancelRequest?.(item)}
            icon={
              <Ionicons
                name="close-circle-outline"
                size={15}
                color={theme.colors.danger}
              />
            }
          />
        </View>
      ) : (
        <View className="flex-row items-center gap-2.5 mt-3.5 pt-1">
          <Button
            title="Từ chối"
            variant="outline"
            size="sm"
            className="flex-1"
            disabled={isActionDisabled}
            loading={isDeclining}
            onPress={() => onDecline?.(item)}
          />

          <Button
            title="Đồng ý"
            variant="primary"
            size="sm"
            className="flex-1"
            disabled={isActionDisabled}
            loading={isAccepting}
            onPress={() => onAccept?.(item)}
          />
        </View>
      )}
    </View>
  );
}

export default React.memo(TeamInvitationCard);
