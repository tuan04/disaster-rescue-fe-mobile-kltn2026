import { Spacing, useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";

export type TipVariant =
  | "warning"
  | "info"
  | "success"
  | "danger"
  | "primary"
  | "neutral";

export interface TipProps {
  text?: string;
  variant?: TipVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  className?: string;
  textClassName?: string;
  children?: React.ReactNode;
}

export default function Tip({
  text,
  variant = "warning",
  icon,
  iconSize = 15,
  style,
  textStyle,
  className = "",
  textClassName = "",
  children,
}: TipProps) {
  const theme = useAppTheme();

  const getVariantConfig = () => {
    switch (variant) {
      case "warning":
        return {
          color: theme.colors.warning,
          bgColor: `${theme.colors.warning}12`,
          borderColor: `${theme.colors.warning}35`,
          defaultIcon: "alert-circle-outline" as const,
        };
      case "info":
        return {
          color: theme.colors.secondary,
          bgColor: `${theme.colors.secondary}12`,
          borderColor: `${theme.colors.secondary}35`,
          defaultIcon: "information-circle-outline" as const,
        };
      case "success":
        return {
          color: theme.colors.success,
          bgColor: `${theme.colors.success}12`,
          borderColor: `${theme.colors.success}35`,
          defaultIcon: "checkmark-circle-outline" as const,
        };
      case "danger":
        return {
          color: theme.colors.danger,
          bgColor: `${theme.colors.danger}12`,
          borderColor: `${theme.colors.danger}35`,
          defaultIcon: "alert-circle-outline" as const,
        };
      case "primary":
        return {
          color: theme.colors.primary,
          bgColor: `${theme.colors.primary}12`,
          borderColor: `${theme.colors.primary}35`,
          defaultIcon: "notifications-outline" as const,
        };
      case "neutral":
      default:
        return {
          color: theme.colors.textMuted,
          bgColor: theme.colors.surface,
          borderColor: theme.colors.border,
          defaultIcon: "help-circle-outline" as const,
        };
    }
  };

  const config = getVariantConfig();
  const iconName = icon ?? config.defaultIcon;
  const content = text ?? children;

  return (
    <View
      style={[
        {
          backgroundColor: config.bgColor,
          borderColor: config.borderColor,
          paddingHorizontal: Spacing.screenHorizontal,
          paddingVertical: 10,
        },
        style,
      ]}
      className={`w-full ${className}`}
    >
      <View className="flex-row items-center">
        <Ionicons
          name={iconName}
          size={iconSize}
          color={config.color}
          style={{ marginRight: 8 }}
        />
        {typeof content === "string" ? (
          <Text
            style={[{ color: config.color }, textStyle]}
            className={`text-xs font-bold flex-1 ${textClassName}`}
            numberOfLines={2}
          >
            {content}
          </Text>
        ) : (
          content
        )}
      </View>
    </View>
  );
}
