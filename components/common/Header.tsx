import { Spacing, useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
    Pressable,
    StyleProp,
    Text,
    View,
    ViewStyle,
} from "react-native";

export interface HeaderProps {
    title?: string;
    subtitle?: string;
    left?: React.ReactNode;
    middle?: React.ReactNode;
    right?: React.ReactNode;
    showBackButton?: boolean;
    onBackPress?: () => void;
    className?: string;
    style?: StyleProp<ViewStyle>;
    titleClassName?: string;
    subtitleClassName?: string;
}

export default function Header({
    title,
    subtitle,
    left,
    middle,
    right,
    showBackButton = true,
    onBackPress,
    className = "",
    style,
    titleClassName = "",
    subtitleClassName = "",
}: HeaderProps) {
    const theme = useAppTheme();

    const handleBack = () => {
        if (onBackPress) {
            onBackPress();
        } else {
            router.back();
        }
    };

    const headerBg = theme.dark ? theme.colors.surface : theme.colors.primary;
    const headerTextColor = theme.dark ? theme.colors.text : theme.colors.onPrimary;

    return (
        <View
            style={[
                {
                    backgroundColor: headerBg,
                    minHeight: 56,
                    paddingHorizontal: Spacing.screenHorizontal,
                    paddingVertical: Spacing.sm,
                    borderBottomWidth: theme.dark ? 1 : 0,
                    borderBottomColor: theme.colors.border,
                },
                style,
            ]}
            className={`flex-row items-center justify-between ${className}`}
        >
            {/* 1. Phần Left */}
            <View className="flex-row items-center">
                {left !== undefined ? (
                    left
                ) : showBackButton ? (
                    <Pressable
                        onPress={handleBack}
                        className={`mr-3 h-10 w-10 items-center justify-center rounded-full active:opacity-70 ${
                            theme.dark ? "bg-white/10" : "bg-white/20"
                        }`}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Ionicons name="arrow-back" size={20} color={headerTextColor} />
                    </Pressable>
                ) : null}
            </View>

            {/* 2. Phần Middle */}
            <View className="flex-1 justify-center px-1">
                {middle !== undefined ? (
                    middle
                ) : (
                    <View>
                        {title ? (
                            <Text
                                style={{ color: headerTextColor }}
                                className={`text-lg font-bold ${titleClassName}`}
                                numberOfLines={1}
                            >
                                {title}
                            </Text>
                        ) : null}
                        {subtitle ? (
                            <Text
                                style={{ color: headerTextColor, opacity: theme.dark ? 0.72 : 0.85 }}
                                className={`text-xs font-medium mt-0.5 ${subtitleClassName}`}
                                numberOfLines={1}
                            >
                                {subtitle}
                            </Text>
                        ) : null}
                    </View>
                )}
            </View>

            {/* 3. Phần Right */}
            <View className="flex-row items-center">
                {right !== undefined ? right : null}
            </View>
        </View>
    );
}
