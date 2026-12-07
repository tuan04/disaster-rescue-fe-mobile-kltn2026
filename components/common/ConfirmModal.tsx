import Button, { type ButtonVariant } from "@/components/common/Button";
import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
    Modal,
    Pressable,
    type StyleProp,
    Text,
    View,
    type ViewStyle,
} from "react-native";

export type ConfirmModalType =
    | "primary"
    | "danger"
    | "warning"
    | "info"
    | "success";

export interface ConfirmModalProps {
    visible: boolean;
    title: string;
    message?: string | React.ReactNode;
    type?: ConfirmModalType;
    icon?: keyof typeof Ionicons.glyphMap;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel: () => void;
    isLoading?: boolean;
    confirmVariant?: ButtonVariant;
    cancelVariant?: ButtonVariant;
    showCancel?: boolean;
    dismissable?: boolean;
    children?: React.ReactNode;
    style?: StyleProp<ViewStyle>;
}

export default function ConfirmModal({
    visible,
    title,
    message,
    type = "primary",
    icon,
    confirmText = "Xác nhận",
    cancelText = "Hủy",
    onConfirm,
    onCancel,
    isLoading = false,
    confirmVariant,
    cancelVariant = "outline",
    showCancel = true,
    dismissable = true,
    children,
    style,
}: ConfirmModalProps) {
    const theme = useAppTheme();

    const getTypeConfig = () => {
        switch (type) {
            case "danger":
                return {
                    icon: icon || ("alert-circle-outline" as const),
                    color: theme.colors.danger,
                    bg: `${theme.colors.danger}18`,
                    variant: "danger" as ButtonVariant,
                };
            case "warning":
                return {
                    icon: icon || ("warning-outline" as const),
                    color: theme.colors.warning,
                    bg: `${theme.colors.warning}18`,
                    variant: "warning" as ButtonVariant,
                };
            case "success":
                return {
                    icon: icon || ("checkmark-circle-outline" as const),
                    color: theme.colors.success,
                    bg: `${theme.colors.success}18`,
                    variant: "success" as ButtonVariant,
                };
            case "info":
                return {
                    icon: icon || ("information-circle-outline" as const),
                    color: theme.colors.secondary,
                    bg: `${theme.colors.secondary}18`,
                    variant: "secondary" as ButtonVariant,
                };
            case "primary":
            default:
                return {
                    icon: icon || ("help-circle-outline" as const),
                    color: theme.colors.primary,
                    bg: `${theme.colors.primary}18`,
                    variant: "primary" as ButtonVariant,
                };
        }
    };

    const config = getTypeConfig();
    const finalConfirmVariant = confirmVariant || config.variant;

    const handleDismiss = () => {
        if (!isLoading && dismissable) {
            onCancel();
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={handleDismiss}
        >
            <View className="flex-1 bg-black/60 items-center justify-center px-6">
                <Pressable className="absolute inset-0" onPress={handleDismiss} />

                <View
                    style={[
                        {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.border,
                        },
                        style,
                    ]}
                    className="w-full max-w-sm rounded-md p-5 border z-10"
                >
                    {/* Icon nổi bật với nền bo tròn */}
                    <View
                        style={{ backgroundColor: config.bg }}
                        className="w-12 h-12 rounded-full items-center justify-center self-center mb-3"
                    >
                        <Ionicons name={config.icon} size={28} color={config.color} />
                    </View>

                    {/* Tiêu đề */}
                    <Text className="text-base font-bold text-text text-center mb-2">
                        {title}
                    </Text>

                    {/* Nội dung thông điệp */}
                    {message ? (
                        typeof message === "string" ? (
                            <Text className="text-sm text-text-muted text-center leading-5 mb-4">
                                {message}
                            </Text>
                        ) : (
                            <View className="mb-4">{message}</View>
                        )
                    ) : null}

                    {/* Nội dung mở rộng (nếu có) */}
                    {children}

                    {/* Nút hành động */}
                    <View className="flex-row gap-3 mt-2">
                        {showCancel && (
                            <Button
                                title={cancelText}
                                variant={cancelVariant}
                                onPress={onCancel}
                                disabled={isLoading}
                                className="flex-1"
                            />
                        )}

                        <Button
                            title={confirmText}
                            variant={finalConfirmVariant}
                            onPress={onConfirm}
                            loading={isLoading}
                            disabled={isLoading}
                            className="flex-1"
                        />
                    </View>
                </View>
            </View>
        </Modal>
    );
}
