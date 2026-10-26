import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";

export type BadgeVariant =
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "neutral";

export type BadgeSize = "sm" | "md";

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  className?: string;
  textClassName?: string;
}

export default function Badge({
  label,
  variant = "neutral",
  size = "sm",
  icon,
  style,
  textStyle,
  className = "",
  textClassName = "",
}: BadgeProps) {
  const theme = useAppTheme();

  const getVariantStyles = () => {
    switch (variant) {
      case "primary":
        return {
          backgroundColor: `${theme.colors.primary}18`,
          borderColor: `${theme.colors.primary}33`,
          color: theme.colors.primary,
        };
      case "secondary":
        return {
          backgroundColor: `${theme.colors.secondary}18`,
          borderColor: `${theme.colors.secondary}33`,
          color: theme.colors.secondary,
        };
      case "success":
        return {
          backgroundColor: `${theme.colors.success}18`,
          borderColor: `${theme.colors.success}33`,
          color: theme.colors.success,
        };
      case "warning":
        return {
          backgroundColor: `${theme.colors.warning}18`,
          borderColor: `${theme.colors.warning}33`,
          color: theme.colors.warning,
        };
      case "danger":
        return {
          backgroundColor: `${theme.colors.danger}18`,
          borderColor: `${theme.colors.danger}33`,
          color: theme.colors.danger,
        };
      case "neutral":
      default:
        return {
          backgroundColor: `${theme.colors.textMuted}14`,
          borderColor: theme.colors.border,
          color: theme.colors.textMuted,
        };
    }
  };

  const currentStyle = getVariantStyles();
  const isSmall = size === "sm";

  return (
    <View
      style={[
        {
          backgroundColor: currentStyle.backgroundColor,
          borderColor: currentStyle.borderColor,
        },
        style,
      ]}
      className={`flex-row items-center border rounded-lg ${
        isSmall ? "px-2 py-0.5" : "px-2.5 py-1"
      } ${className}`}
    >
      {icon && (
        <Ionicons
          name={icon}
          size={isSmall ? 12 : 14}
          color={currentStyle.color}
          style={{ marginRight: 4 }}
        />
      )}
      <Text
        style={[{ color: currentStyle.color }, textStyle]}
        className={`font-semibold ${isSmall ? "text-[11px]" : "text-xs"} ${textClassName}`}
      >
        {label}
      </Text>
    </View>
  );
}
