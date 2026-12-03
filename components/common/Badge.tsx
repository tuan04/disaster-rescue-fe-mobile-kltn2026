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
          backgroundColor: theme.colors.primary,
          color: "#ffffff",
        };
      case "secondary":
        return {
          backgroundColor: "#0284c7",
          color: "#ffffff",
        };
      case "success":
        return {
          backgroundColor: "#16a34a",
          color: "#ffffff",
        };
      case "warning":
        return {
          backgroundColor: "#d97706",
          color: "#ffffff",
        };
      case "danger":
        return {
          backgroundColor: theme.colors.danger,
          color: "#ffffff",
        };
      case "neutral":
      default:
        return {
          backgroundColor: theme.dark ? "#475569" : "#334155",
          color: "#ffffff",
        };
    }
  };

  const currentStyle = getVariantStyles();
  const isSmall = size === "sm";

  return (
    <View
      style={[{ backgroundColor: currentStyle.backgroundColor }, style]}
      className={`flex-row items-center rounded-full ${
        isSmall ? "px-2.5 py-0.5" : "px-3 py-1"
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
