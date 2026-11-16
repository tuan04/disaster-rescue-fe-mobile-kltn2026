import AppImage from "@/components/common/AppImage";
import Button from "@/components/common/Button";
import { getRoleLabel } from "@/constants/rescueTeam";
import { useAppTheme } from "@/constants/theme";
import { formatDateTime, formatRelativeTime } from "@/helpers/date";
import type { MemberResponse } from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  type StyleProp,
  Text,
  View,
  type ViewStyle,
} from "react-native";

export interface SentInvitationCardProps {
  member: MemberResponse;
  onRevoke?: (member: MemberResponse) => void;
  onApprove?: (member: MemberResponse) => void;
  onReject?: (member: MemberResponse) => void;
  isRevoking?: boolean;
  isApproving?: boolean;
  isRejecting?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

function SentInvitationCard({
  member,
  onRevoke,
  onApprove,
  onReject,
  isRevoking = false,
  isApproving = false,
  isRejecting = false,
  style,
  className = "",
}: SentInvitationCardProps) {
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
      className={`p-4 rounded-xl border mb-3 shadow-xs ${className}`}
    >
      {/* 1. Header: Avatar + Tên + Badge vai trò & trạng thái */}
      <View className="flex-row items-center">
        <AppImage
          source={member.avatarUrl}
          variant="avatar"
          width={46}
          height={46}
          className="mr-3"
        />

        <View className="flex-1 justify-center">
          <Text
            className="text-base font-bold text-text leading-tight"
            numberOfLines={1}
          >
            {member.fullName}
          </Text>

          {member.phone && (
            <View className="flex-row items-center mt-1">
              <Ionicons
                name="call-outline"
                size={13}
                color={theme.colors.textMuted}
                style={{ marginRight: 4 }}
              />
              <Text className="text-xs text-text-muted">
                {member.phone}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* 2. Chi tiết vai trò đề xuất & thời gian gửi */}
      <View
        style={{
          backgroundColor: theme.colors.background,
          borderColor: theme.colors.border,
        }}
        className="p-2.5 rounded-lg border mt-3 gap-1.5"
      >
        <View className="flex-row items-center">
          <Ionicons
            name="shield-outline"
            size={13}
            color={theme.colors.textMuted}
            style={{ marginRight: 6 }}
          />
          <Text className="text-xs text-text-muted">
            Vai trò đề xuất:{" "}
            <Text className="font-semibold text-text">
              {getRoleLabel(member.roleInTeam)}
            </Text>
          </Text>
        </View>

        {member.createdAt && (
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
                {formatRelativeTime(member.createdAt) ||
                  formatDateTime(member.createdAt)}
              </Text>
            </Text>
          </View>
        )}
      </View>

      {/* 3. Nút hành động */}
      {member.membershipStatus === "REQUESTED" ? (
        <View className="flex-row items-center gap-2.5 mt-3 pt-1">
          <Button
            title="Từ chối"
            variant="outline"
            size="sm"
            className="flex-1"
            style={{ borderColor: theme.colors.danger }}
            textStyle={{ color: theme.colors.danger }}
            disabled={isApproving || isRejecting}
            loading={isRejecting}
            onPress={() => onReject?.(member)}
          />

          <Button
            title="Duyệt vào đội"
            variant="primary"
            size="sm"
            className="flex-1"
            disabled={isApproving || isRejecting}
            loading={isApproving}
            onPress={() => onApprove?.(member)}
          />
        </View>
      ) : (
        <View className="flex-row items-center justify-end mt-3 pt-1">
          <Button
            title="Thu hồi lời mời"
            variant="outline"
            size="sm"
            className="flex-1"
            style={{ borderColor: theme.colors.danger }}
            textStyle={{ color: theme.colors.danger }}
            disabled={isRevoking}
            loading={isRevoking}
            onPress={() => onRevoke?.(member)}
            icon={
              <Ionicons
                name="close-circle-outline"
                size={16}
                color={theme.colors.danger}
              />
            }
          />
        </View>
      )}
    </View>
  );
}

export default React.memo(SentInvitationCard);
