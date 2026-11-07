import { useAppTheme } from "@/constants/theme";
import React from "react";
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";

export interface SectionProps {
  /** Tiêu đề section (chuỗi hoặc ReactNode) */
  title?: React.ReactNode;
  /** Component phụ ở góc phải header (ví dụ: Badge, Text đếm số lượng, Button) */
  headerRight?: React.ReactNode;
  /** Alias cho headerRight */
  rightAction?: React.ReactNode;
  /** Nội dung bên trong section */
  children?: React.ReactNode;
  /** Tùy biến style cho container */
  style?: StyleProp<ViewStyle>;
  /** Tailwind class cho container */
  className?: string;
  /** Tailwind class cho dòng header chứa title và headerRight */
  headerClassName?: string;
  /** Tailwind class cho tiêu đề text */
  titleClassName?: string;
}

export const Section = React.memo<SectionProps>(
  ({
    title,
    headerRight,
    rightAction,
    children,
    style,
    className = "",
    headerClassName = "",
    titleClassName = "",
  }) => {
    const theme = useAppTheme();
    const right = headerRight ?? rightAction;
    const hasHeader = title != null || right != null;

    return (
      <View
        style={[
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
          style,
        ]}
        className={`p-3 ${className}`}
      >
        {hasHeader && (
          <View
            className={`flex-row items-center justify-between mb-3 ${headerClassName}`}
          >
            {typeof title === "string" ? (
              <Text className={`text-sm font-bold text-text ${titleClassName}`}>
                {title}
              </Text>
            ) : (
              title
            )}
            {right}
          </View>
        )}
        {children}
      </View>
    );
  },
);

Section.displayName = "Section";

export { Section as SectionCard };
export default Section;
