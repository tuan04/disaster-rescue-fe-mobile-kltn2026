import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";

export type FABVariant =
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "surface";

export type FABSize = "sm" | "md" | "lg";

export interface FABProps
  extends Omit<PressableProps, "style" | "children"> {
  /**
   * Tên icon từ bộ Ionicons (mặc định là "add")
   * Hoặc một custom render function / ReactNode
   */
  icon?:
    | keyof typeof Ionicons.glyphMap
    | React.ReactNode
    | ((props: { size: number; color: string }) => React.ReactNode);

  /**
   * Màu sắc theo theme dự án (mặc định "primary")
   */
  variant?: FABVariant;

  /**
   * Kích thước nút hình tròn:
   * - sm: 44x44 (icon 22px)
   * - md: 56x56 (icon 26px - kích thước chuẩn)
   * - lg: 64x64 (icon 30px)
   * Mặc định là "md"
   */
  size?: FABSize;

  /**
   * Trạng thái đang tải (hiển thị ActivityIndicator)
   */
  loading?: boolean;

  /**
   * Tùy chỉnh kích thước icon thủ công
   */
  iconSize?: number;

  /**
   * Tùy chỉnh màu sắc icon thủ công
   */
  iconColor?: string;

  /**
   * ClassName bổ sung (được component cha dùng để định vị như absolute, bottom, right...)
   */
  className?: string;

  /**
   * Style bổ sung
   */
  style?: StyleProp<ViewStyle>;
}

const sizeConfig: Record<
  FABSize,
  { containerClass: string; defaultIconSize: number }
> = {
  sm: { containerClass: "w-11 h-11", defaultIconSize: 22 },
  md: { containerClass: "w-14 h-14", defaultIconSize: 26 },
  lg: { containerClass: "w-16 h-16", defaultIconSize: 30 },
};

const variantClasses: Record<
  FABVariant,
  { button: string; defaultIconColor: string }
> = {
  primary: {
    button: "bg-primary border-transparent",
    defaultIconColor: "#ffffff",
  },
  secondary: {
    button: "bg-secondary border-transparent",
    defaultIconColor: "#ffffff",
  },
  success: {
    button: "bg-success border-transparent",
    defaultIconColor: "#ffffff",
  },
  warning: {
    button: "bg-warning border-transparent",
    defaultIconColor: "#ffffff",
  },
  danger: {
    button: "bg-danger border-transparent",
    defaultIconColor: "#ffffff",
  },
  surface: {
    button: "bg-surface border border-border",
    defaultIconColor: "var(--primary)",
  },
};

export default function FAB({
  icon = "add",
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  iconSize,
  iconColor,
  className = "",
  style,
  onPress,
  ...pressableProps
}: FABProps) {
  const theme = useAppTheme();
  const currentSize = sizeConfig[size] || sizeConfig.md;
  const currentVariant = variantClasses[variant] || variantClasses.primary;

  const resolvedIconSize = iconSize ?? currentSize.defaultIconSize;
  const resolvedIconColor =
    iconColor ??
    (variant === "surface" ? theme.colors.primary : currentVariant.defaultIconColor);

  const isMuted = disabled && !loading;

  const renderIconContent = () => {
    if (loading) {
      return <ActivityIndicator size="small" color={resolvedIconColor} />;
    }

    if (typeof icon === "function") {
      return icon({ size: resolvedIconSize, color: resolvedIconColor });
    }

    if (typeof icon === "string") {
      return (
        <Ionicons
          name={icon as keyof typeof Ionicons.glyphMap}
          size={resolvedIconSize}
          color={resolvedIconColor}
        />
      );
    }

    return icon;
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        {
          elevation: 6,
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.25,
          shadowRadius: 6,
        },
        style,
      ]}
      android_ripple={{
        color: "rgba(255, 255, 255, 0.3)",
        borderless: true,
        radius: 28,
      }}
      className={`rounded-full items-center justify-center active:scale-95 active:opacity-90 overflow-hidden ${
        currentSize.containerClass
      } ${currentVariant.button} ${
        isMuted ? "opacity-50" : ""
      } ${className}`}
      {...pressableProps}
    >
      {renderIconContent()}
    </Pressable>
  );
}
