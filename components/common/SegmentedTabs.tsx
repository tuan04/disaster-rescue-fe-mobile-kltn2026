import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  Pressable,
  type StyleProp,
  Text,
  View,
  type ViewStyle,
} from "react-native";

export interface SegmentedTabItem<T extends string = string> {
  key: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  badge?: number | string;
  disabled?: boolean;
}

export interface SegmentedTabsProps<T extends string = string> {
  tabs: SegmentedTabItem<T>[];
  activeTab: T;
  onChangeTab: (key: T) => void;
  variant?: "default" | "bordered" | "line" | "underline";
  activeColor?: string;
  activeTextColor?: string;
  inactiveTextColor?: string;
  size?: "sm" | "md";
  containerClassName?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

function SegmentedTabs<T extends string = string>({
  tabs,
  activeTab,
  onChangeTab,
  variant = "default",
  activeColor,
  activeTextColor,
  inactiveTextColor,
  size = "md",
  containerClassName = "",
  containerStyle,
}: SegmentedTabsProps<T>) {
  const theme = useAppTheme();
  const selectedBgColor = activeColor || theme.colors.primary;
  const isLine = variant === "line" || variant === "underline";
  const isBordered = variant === "bordered";

  // Text color mặc định: với line tab thì active là màu primary, với pill tab thì là trắng
  const activeColorResolved = activeTextColor || (isLine ? selectedBgColor : "#ffffff");
  const inactiveColorResolved = inactiveTextColor || theme.colors.textMuted;

  const paddingY = isLine
    ? size === "sm" ? "py-2" : "py-3"
    : size === "sm" ? "py-1.5" : "py-2";

  const textSize = size === "sm" ? "text-[11px]" : "text-xs";
  const iconSize = size === "sm" ? 14 : 16;

  if (isLine) {
    return (
      <View
        style={[
          {
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
            backgroundColor: "transparent",
          },
          containerStyle,
        ]}
        className={`flex-row ${containerClassName}`}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          const isDisabled = Boolean(tab.disabled);

          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                if (!isDisabled && !isActive) {
                  onChangeTab(tab.key);
                }
              }}
              disabled={isDisabled}
              className={`flex-1 relative flex-row items-center justify-center ${paddingY} ${
                isDisabled ? "opacity-40" : "active:opacity-75"
              }`}
            >
              {tab.icon && (
                <Ionicons
                  name={tab.icon}
                  size={iconSize}
                  color={isActive ? activeColorResolved : inactiveColorResolved}
                  style={{ marginRight: 6 }}
                />
              )}

              <Text
                style={{
                  color: isActive ? activeColorResolved : inactiveColorResolved,
                }}
                className={`${textSize} ${isActive ? "font-bold" : "font-semibold"}`}
              >
                {tab.label}
              </Text>

              {tab.badge !== undefined && (
                <View
                  style={{
                    backgroundColor: isActive
                      ? `${selectedBgColor}18`
                      : theme.colors.border,
                  }}
                  className="ml-1.5 px-1.5 py-0.5 rounded-full"
                >
                  <Text
                    style={{
                      color: isActive
                        ? selectedBgColor
                        : theme.colors.textMuted,
                    }}
                    className="text-[10px] font-bold"
                  >
                    {tab.badge}
                  </Text>
                </View>
              )}

              {/* Thanh chỉ báo Underline viền đáy khi active */}
              {isActive && (
                <View
                  style={{
                    position: "absolute",
                    bottom: -1,
                    left: 0,
                    right: 0,
                    height: 1,
                    backgroundColor: selectedBgColor,
                    borderTopLeftRadius: 3,
                    borderTopRightRadius: 3,
                  }}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    );
  }

  // Pill Tabs (default & bordered)
  return (
    <View
      style={[
        isBordered
          ? {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.border,
            }
          : undefined,
        containerStyle,
      ]}
      className={`flex-row p-1 rounded-xl ${
        isBordered ? "border" : "bg-gray-100 dark:bg-gray-800"
      } ${containerClassName}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        const isDisabled = Boolean(tab.disabled);

        return (
          <Pressable
            key={tab.key}
            onPress={() => {
              if (!isDisabled && !isActive) {
                onChangeTab(tab.key);
              }
            }}
            disabled={isDisabled}
            style={{
              backgroundColor: isActive ? selectedBgColor : "transparent",
            }}
            className={`flex-1 flex-row items-center justify-center rounded-lg ${paddingY} ${
              isDisabled ? "opacity-40" : "active:opacity-80"
            }`}
          >
            {tab.icon && (
              <Ionicons
                name={tab.icon}
                size={iconSize}
                color={isActive ? activeColorResolved : inactiveColorResolved}
                style={{ marginRight: 6 }}
              />
            )}

            <Text
              style={{
                color: isActive ? activeColorResolved : inactiveColorResolved,
              }}
              className={`${textSize} font-bold`}
            >
              {tab.label}
            </Text>

            {tab.badge !== undefined && (
              <View
                style={{
                  backgroundColor: isActive
                    ? "rgba(255,255,255,0.25)"
                    : theme.colors.border,
                }}
                className="ml-1.5 px-1.5 py-0.5 rounded-full"
              >
                <Text
                  style={{
                    color: isActive ? activeColorResolved : theme.colors.textMuted,
                  }}
                  className="text-[10px] font-bold"
                >
                  {tab.badge}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export default React.memo(SegmentedTabs) as typeof SegmentedTabs;
