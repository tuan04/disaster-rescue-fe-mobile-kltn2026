import AppImage from "@/components/common/AppImage";
import { useAppTheme } from "@/constants/theme";
import React from "react";
import {
  Pressable,
  type StyleProp,
  Text,
  View,
  type ViewStyle,
} from "react-native";

export interface TeamMemberCardProps {
  avatarUrl?: string | null;
  fullName: string;
  phone?: string | null;
  isSelected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  subContent?: React.ReactNode;
  rightElement?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  className?: string;
  avatarSize?: number;
}

export const TeamMemberCard = React.memo<TeamMemberCardProps>(
  ({
    avatarUrl,
    fullName,
    phone,
    disabled = false,
    onPress,
    subContent,
    rightElement,
    className = "",
    avatarSize = 45,
  }) => {
    const isInteractive = Boolean(onPress) && !disabled;

    return (
      <Pressable
        onPress={onPress}
        disabled={!onPress || disabled}
        className={`px-1 py-2.5 flex-row items-center justify-between ${
          isInteractive ? "active:opacity-75" : ""
        } ${className}`}
      >
        <View className="flex-row items-center flex-1 mr-2">
          <AppImage
            source={avatarUrl}
            variant="avatar"
            width={avatarSize}
            height={avatarSize}
            className="mr-2.5"
          />

          <View className="flex-1">
            <Text className="text-sm font-bold text-text" numberOfLines={1}>
              {fullName}
            </Text>
            {Boolean(phone) && (
              <Text
                className="text-xs text-text-muted mt-0.5"
                numberOfLines={1}
              >
                {phone}
              </Text>
            )}

            {subContent}
          </View>
        </View>

        {rightElement}
      </Pressable>
    );
  }
);

TeamMemberCard.displayName = "TeamMemberCard";
export default TeamMemberCard;
