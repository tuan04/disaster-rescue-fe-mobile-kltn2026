import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  FlatList,
  Pressable,
  type StyleProp,
  Text,
  View,
  type ViewStyle,
} from "react-native";

export type FilterPillVariant =
  | "primary"
  | "warning"
  | "success"
  | "danger"
  | "secondary";

export interface FilterOption<T = string> {
  key: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  badgeCount?: number;
}

export interface FilterPillsProps<T = string> {
  options: FilterOption<T>[];
  selectedKey: T;
  onSelect: (key: T) => void;
  variant?: FilterPillVariant;
  className?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

const variantStyles: Record<
  FilterPillVariant,
  {
    activeBg: string;
    activeText: string;
  }
> = {
  primary: {
    activeBg: "bg-primary",
    activeText: "text-white font-semibold",
  },
  warning: {
    activeBg: "bg-warning",
    activeText: "text-white font-semibold",
  },
  success: {
    activeBg: "bg-success",
    activeText: "text-white font-semibold",
  },
  danger: {
    activeBg: "bg-danger",
    activeText: "text-white font-semibold",
  },
  secondary: {
    activeBg: "bg-secondary",
    activeText: "text-white font-semibold",
  },
};

export default function FilterPills<T extends string = string>({
  options,
  selectedKey,
  onSelect,
  variant = "primary",
  className = "mb-3",
  contentContainerStyle = { paddingRight: 16 },
}: FilterPillsProps<T>) {
  const theme = useAppTheme();
  const currentVariant = variantStyles[variant] || variantStyles.primary;

  return (
    <View className={className}>
      <FlatList
        horizontal
        data={options}
        keyExtractor={(item) => String(item.key)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={contentContainerStyle}
        renderItem={({ item }) => {
          const isSelected = selectedKey === item.key;

          return (
            <Pressable
              onPress={() => onSelect(item.key)}
              style={
                !isSelected
                  ? { borderColor: theme.colors.border }
                  : undefined
              }
              className={`mr-2 flex-row items-center rounded-full px-3.5 py-1.5 active:opacity-75 ${
                isSelected
                  ? currentVariant.activeBg
                  : "bg-surface shadow-xs border"
              }`}
            >
              {item.icon && (
                <Ionicons
                  name={item.icon}
                  size={14}
                  color={isSelected ? theme.colors.onPrimary : theme.colors.textMuted}
                  style={{ marginRight: 5 }}
                />
              )}
              <Text
                className={`text-xs font-medium ${
                  isSelected ? currentVariant.activeText : "text-text-muted"
                }`}
              >
                {item.label}
              </Text>
              {typeof item.badgeCount === "number" && (
                <View
                  className={`ml-1.5 rounded-full px-1.5 py-0.2 ${
                    isSelected ? "bg-white/20" : "bg-text/10"
                  }`}
                >
                  <Text
                    className={`text-[10px] font-bold ${
                      isSelected ? "text-white" : "text-text-muted"
                    }`}
                  >
                    {item.badgeCount}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}
