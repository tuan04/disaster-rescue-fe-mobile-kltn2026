import { Spacing } from "@/constants/theme";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import React, { useContext } from "react";
import { ScrollView, StyleSheet, View, ViewStyle } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useTheme } from "@/constants/theme";
import { EdgeInsets, useSafeAreaInsets } from "react-native-safe-area-context";

interface Props {
  children: React.ReactNode | ((insets: EdgeInsets) => React.ReactNode);
  scrollable?: boolean;
  keyboardAware?: boolean;
  style?: ViewStyle;
  isEdgeToEdge?: boolean;
  className?: string;
  header?: React.ReactNode;
  noPaddingHorizontal?: boolean;
}

export default function ScreenContainer({
  children,
  scrollable = false,
  keyboardAware = false,
  style,
  isEdgeToEdge = false,
  className,
  header,
  noPaddingHorizontal = false,
}: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets(); // Lấy số đo tai thỏ
  const tabBarHeight = useContext(BottomTabBarHeightContext);
  // Nếu màn hình nằm trong Tabs thì TabBar đã tự xử lý vùng đáy (tránh tạo khoảng trống trên navbar)
  const effectiveBottomInset = tabBarHeight !== undefined ? 0 : insets.bottom;

  // Khung gốc bọc ngoài cùng: Nếu không tràn viền thì chừa sẵn vùng tai thỏ và thanh điều hướng hệ thống
  const containerStyle = [
    styles.baseContainer,
    { backgroundColor: theme.colors.background },
    !isEdgeToEdge && {
      paddingTop: insets.top,
      paddingBottom: effectiveBottomInset,
    },
  ];

  // Nội dung bên trong: Chỉ chứa spacing lề chuẩn (không cộng trùng insets.bottom)
  const paddingStyle = !isEdgeToEdge && {
    paddingTop: header ? Spacing.sm : Spacing.screenVertical,
    paddingBottom: Spacing.screenVertical,
    paddingHorizontal: noPaddingHorizontal ? 0 : Spacing.screenHorizontal,
  };

  const scrollableContentStyle = [
    styles.scrollContent,
    paddingStyle,
    style,
  ];

  const nonScrollableContentStyle = [
    styles.nonScrollContent,
    paddingStyle,
    style,
  ];

  // Hàm render con để hỗ trợ truyền thông số tai thỏ ra ngoài nếu trang con cần dùng
  const renderChildren = () => {
    if (typeof children === "function") {
      return children(insets);
    }
    return children;
  };

  return (
    <View style={containerStyle} className="flex-1">
      {header}
      {scrollable ? (
        keyboardAware ? (
          <KeyboardAwareScrollView
            bottomOffset={24}
            contentContainerStyle={scrollableContentStyle}
            className={className}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {renderChildren()}
          </KeyboardAwareScrollView>
        ) : (
          <ScrollView
            contentContainerStyle={scrollableContentStyle}
            className={className}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {renderChildren()}
          </ScrollView>
        )
      ) : (
        <View style={nonScrollableContentStyle} className={className}>
          {renderChildren()}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  baseContainer: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  nonScrollContent: { flex: 1 },
});

