import { useAppTheme } from "@/constants/theme";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, View, type DimensionValue } from "react-native";

export interface ShimmerBarProps {
  shimmerAnim: Animated.Value;
  width: DimensionValue;
  height: number;
  borderRadius?: number;
  baseColor?: string;
  highlightColor?: string;
  sweepDistance?: number;
}

/**
 * Tạo và quản lý Animated.Value lặp vô hạn cho hiệu ứng shimmer skeleton.
 */
export function useShimmerAnimation(duration = 1300): Animated.Value {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmerAnim, duration]);

  return shimmerAnim;
}

/**
 * Thanh skeleton có hiệu ứng ánh sáng quét ngang (shimmer) dùng chung.
 */
export function ShimmerBar({
  shimmerAnim,
  width,
  height,
  borderRadius = 6,
  baseColor,
  highlightColor,
  sweepDistance = 220,
}: ShimmerBarProps) {
  const theme = useAppTheme();

  const resolvedBaseColor =
    baseColor ??
    (theme.dark ? "rgba(255, 255, 255, 0.12)" : "rgba(226, 232, 240, 0.85)");
  const resolvedHighlightColor =
    highlightColor ??
    (theme.dark ? "rgba(255, 255, 255, 0.18)" : "rgba(255, 255, 255, 0.85)");

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-140, sweepDistance],
  });

  return (
    <View
      style={{
        width,
        height,
        borderRadius,
        backgroundColor: resolvedBaseColor,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          width: 72,
          backgroundColor: resolvedHighlightColor,
          transform: [{ translateX }, { skewX: "-18deg" }],
        }}
      />
    </View>
  );
}

export default ShimmerBar;
