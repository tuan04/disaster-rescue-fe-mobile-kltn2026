import { useAppTheme } from "@/constants/theme";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "success"
  | "warning"
  | "neutral";

export type ButtonSize = "sm" | "md";

export type ButtonProps = {
  title?: string;
  loading?: boolean;
  disabled?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  labelClassName?: string;
  icon?:
    | React.ReactNode
    | ((props: { size: number; color: string }) => React.ReactNode);
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
} & Omit<PressableProps, "children" | "style">;

const variantClasses: Record<
  ButtonVariant,
  { button: string; text: string; iconColorKey: "white" | "primary" }
> = {
  primary: {
    button: "bg-primary dark:bg-red-600 border-transparent",
    text: "text-white",
    iconColorKey: "white",
  },
  secondary: {
    button: "bg-secondary dark:bg-sky-600 border-transparent",
    text: "text-white",
    iconColorKey: "white",
  },
  outline: {
    button: "bg-transparent border border-primary",
    text: "text-primary",
    iconColorKey: "primary",
  },
  ghost: {
    button: "bg-transparent border-transparent",
    text: "text-primary",
    iconColorKey: "primary",
  },
  danger: {
    button: "bg-danger dark:bg-red-600 border-transparent",
    text: "text-white",
    iconColorKey: "white",
  },
  success: {
    button: "bg-success dark:bg-green-600 border-transparent",
    text: "text-white",
    iconColorKey: "white",
  },
  warning: {
    button: "bg-warning dark:bg-amber-600 border-transparent",
    text: "text-white",
    iconColorKey: "white",
  },
  neutral: {
    button: "bg-surface border border-border",
    text: "text-text-muted",
    iconColorKey: "primary",
  },
};

const sizeClasses: Record<
  ButtonSize,
  { button: string; text: string; iconSize: number }
> = {
  sm: {
    button: "min-h-[36px] px-3 py-1.5",
    text: "text-xs",
    iconSize: 15,
  },
  md: {
    button: "min-h-[48px] px-4 py-2.5",
    text: "text-base",
    iconSize: 18,
  },
};

export default function Button({
  title,
  loading = false,
  disabled = false,
  variant = "primary",
  size = "md",
  icon,
  className = "",
  labelClassName = "",
  onPress,
  style,
  textStyle,
  ...pressableProps
}: ButtonProps) {
  const theme = useAppTheme();
  const config = variantClasses[variant] || variantClasses.primary;
  const sizeConfig = sizeClasses[size] || sizeClasses.md;
  const isMuted = disabled && !loading;

  const iconColor = isMuted
    ? variant === "outline" || variant === "ghost" || variant === "neutral"
      ? theme.colors.outline
      : "#ffffffb3"
    : config.iconColorKey === "white"
      ? "#ffffff"
      : theme.colors.primary;

  const hasTitle = Boolean(title);
  const iconMarginClass = hasTitle ? "mr-2" : "";

  const renderIcon = () => {
    if (!icon || loading) return null;
    if (typeof icon === "function") {
      return (
        <View className={`${iconMarginClass} items-center justify-center`.trim()}>
          {icon({ size: sizeConfig.iconSize, color: iconColor })}
        </View>
      );
    }
    return (
      <View className={`${iconMarginClass} items-center justify-center`.trim()}>
        {icon}
      </View>
    );
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={style}
      android_ripple={{
        color:
          disabled || loading
            ? "transparent"
            : variant === "outline" || variant === "ghost" || variant === "neutral"
              ? theme.colors.primary + "26"
              : "rgba(255, 255, 255, 0.35)",
        foreground: true,
      }}
      className={`flex-row items-center justify-center rounded-xl overflow-hidden active:scale-[0.99] ${
        sizeConfig.button
      } ${
        config.button
      } ${
        isMuted
          ? "opacity-40"
          : loading
            ? "opacity-70"
            : ""
      } ${className}`}
      {...pressableProps}
    >
      {loading ? (
        <View className={`${hasTitle ? "mr-2.5 " : ""}items-center justify-center`}>
          <ActivityIndicator size="small" color={iconColor} />
        </View>
      ) : (
        renderIcon()
      )}
      {hasTitle ? (
        <Text
          style={textStyle}
          className={`font-bold ${sizeConfig.text} ${config.text} ${
            isMuted
              ? variant === "outline" || variant === "ghost" || variant === "neutral"
                ? "text-slate-400 dark:text-slate-500"
                : "text-white/80"
              : ""
          } ${labelClassName}`}
        >
          {title}
        </Text>
      ) : null}
    </Pressable>
  );
}
