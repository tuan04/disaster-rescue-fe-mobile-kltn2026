import { useAppTheme } from "@/constants/theme";
import { formatDateTime } from "@/helper/date";
import type { NotificationItem as NotificationItemType } from "@/types/notification";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, Text, View } from "react-native";

interface TypeVisualConfig {
    iconName: keyof typeof Ionicons.glyphMap;
    iconColor: string;
    iconBg: string;
    badgeLabel: string;
    badgeClass: string;
}

const TYPE_CONFIGS: Record<string, TypeVisualConfig> = {
    SOS: {
        iconName: "alert-circle",
        iconColor: "#dc2626", // Đỏ
        iconBg: "bg-red-500/10 border-red-500/20",
        badgeLabel: "Cứu hộ",
        badgeClass: "bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800",
    },
    SOS_ALERT: {
        iconName: "alert-circle",
        iconColor: "#dc2626",
        iconBg: "bg-red-500/10 border-red-500/20",
        badgeLabel: "Cứu hộ",
        badgeClass: "bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800",
    },
    SAFE_ZONE: {
        iconName: "shield-checkmark",
        iconColor: "#16a34a", // Xanh lá
        iconBg: "bg-emerald-500/10 border-emerald-500/20",
        badgeLabel: "Vùng an toàn",
        badgeClass: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800",
    },
    HAZARD: {
        iconName: "flame",
        iconColor: "#ea580c", // Cam
        iconBg: "bg-orange-500/10 border-orange-500/20",
        badgeLabel: "Vùng nguy hiểm",
        badgeClass: "bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800",
    },
    WARE_HOUSE: {
        iconName: "business",
        iconColor: "#0284c7", // Xanh dương
        iconBg: "bg-blue-500/10 border-blue-500/20",
        badgeLabel: "Kho cứu trợ",
        badgeClass: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
    },
    TEAM_INVENTORY_ALLOCATED: {
        iconName: "cube",
        iconColor: "#7c3aed", // Tím
        iconBg: "bg-purple-500/10 border-purple-500/20",
        badgeLabel: "Cấp phát vật tư",
        badgeClass: "bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800",
    },
};

const TEAM_CONFIG: TypeVisualConfig = {
    iconName: "people",
    iconColor: "#2563eb", // Xanh dương đậm
    iconBg: "bg-blue-500/10 border-blue-500/20",
    badgeLabel: "Đội cứu hộ",
    badgeClass: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
};

const DEFAULT_CONFIG: TypeVisualConfig = {
    iconName: "notifications",
    iconColor: "#64748b",
    iconBg: "bg-slate-500/10 border-slate-500/20",
    badgeLabel: "Thông báo",
    badgeClass: "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700",
};

interface NotificationItemProps {
    notification: NotificationItemType;
    onDelete: (id: string) => void;
    onPress?: (notification: NotificationItemType) => void;
}

export default function NotificationItem({
    notification,
    onDelete,
    onPress,
}: NotificationItemProps) {
    const theme = useAppTheme();
    const { id, type, referenceId, content, isRead, createdAt } = notification;
    const typeUpper = (type || "").toUpperCase();
    const config =
        TYPE_CONFIGS[type] ||
        (typeUpper.startsWith("TEAM_") ? TEAM_CONFIG : DEFAULT_CONFIG);

    const handlePress = () => {
        if (onPress) {
            onPress(notification);
            return;
        }

        const refId = referenceId;

        if (typeUpper.includes("SOS") || typeUpper.includes("RESCUE")) {
            router.push({
                pathname: "/(pages)/sos-point",
                params: refId ? { pointId: refId } : undefined,
            });
        } else if (typeUpper === "TEAM_INVITED" || typeUpper === "TEAM_JOIN_REQUESTED") {
            router.push("/(pages)/team-invitations");
        } else if (typeUpper === "TEAM_INVENTORY_ALLOCATED") {
            router.push({
                pathname: "/(pages)/team-inventory",
                params: refId ? { teamId: refId } : undefined,
            });
        } else if (typeUpper.startsWith("TEAM_")) {
            router.push("/(pages)/rescue-team");
        } else if (typeUpper.includes("HAZARD")) {
            router.push({
                pathname: "/(pages)/hazard-point",
                params: refId ? { pointId: refId } : undefined,
            });
        } else if (typeUpper.includes("SAFE")) {
            router.push({
                pathname: "/(pages)/safe-point",
                params: refId ? { pointId: refId } : undefined,
            });
        } else if (typeUpper.includes("WARE")) {
            router.push({
                pathname: "/(pages)/warehouse-point",
                params: refId ? { pointId: refId } : undefined,
            });
        } else {
            router.push({
                pathname: "/(pages)/sos-point",
                params: refId ? { pointId: refId } : undefined,
            });
        }
    };

    return (
        <Pressable
            onPress={handlePress}
            style={{ backgroundColor: theme.colors.surface }}
            className="relative flex-row items-center py-3 px-4 active:opacity-70"
        >
            {/* Cột Icon phân loại căn giữa */}
            <View className="mr-3 items-center justify-center">
                <Ionicons name={config.iconName} size={22} color={config.iconColor} />
            </View>

            {/* Nội dung thông báo */}
            <View className="flex-1 pr-6 justify-center">
                {/* Nhãn phân loại + chấm chưa đọc */}
                <View className="flex-row items-center mb-0.5 gap-1.5">
                    <Text
                        className={`text-[10px] font-bold uppercase tracking-wider ${type === "SOS" || type === "SOS_ALERT"
                                ? "text-red-600 dark:text-red-400"
                                : type === "SAFE_ZONE"
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : type === "HAZARD"
                                        ? "text-orange-600 dark:text-orange-400"
                                        : type === "WARE_HOUSE"
                                            ? "text-blue-600 dark:text-blue-400"
                                            : "text-slate-500 dark:text-slate-400"
                            }`}
                    >
                        {config.badgeLabel}
                    </Text>
                    {!isRead && (
                        <View className="h-1.5 w-1.5 rounded-full bg-primary" />
                    )}
                </View>

                {/* Nội dung Content (tối đa 2 dòng kèm dấu ...) */}
                <Text
                    numberOfLines={2}
                    ellipsizeMode="tail"
                    className={`text-sm leading-5 mb-0.5 ${!isRead
                            ? "font-semibold text-slate-900 dark:text-white"
                            : "font-normal text-slate-600 dark:text-slate-300"
                        }`}
                >
                    {content}
                </Text>

                {/* Thời gian: HH:mm - DD/MM/YYYY */}
                <View className="flex-row items-center">
                    <Ionicons name="time-outline" size={11} color="#94a3b8" />
                    <Text className="ml-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        {formatDateTime(createdAt)}
                    </Text>
                </View>
            </View>

            {/* Nút Xóa ở góc trên bên phải */}
            <Pressable
                hitSlop={8}
                onPress={() => onDelete(id)}
                className="absolute top-3 right-3 p-1 active:opacity-60"
            >
                <Ionicons name="close" size={16} color="#94a3b8" />
            </Pressable>
        </Pressable>
    );
}