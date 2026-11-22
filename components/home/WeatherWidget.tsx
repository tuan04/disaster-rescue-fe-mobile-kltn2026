import Section from "@/components/common/Section";
import { useAppTheme } from "@/constants/theme";
import {
  formatPercent,
  formatTemperature,
  translateWeatherCondition,
  useWeatherForecastQuery,
} from "@/hooks/queries/useWeatherQueries";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, Text, View, type DimensionValue } from "react-native";

interface ShimmerBarProps {
  shimmerAnim: Animated.Value;
  width: DimensionValue;
  height: number;
  borderRadius?: number;
  baseColor: string;
  highlightColor: string;
}

function ShimmerBar({
  shimmerAnim,
  width,
  height,
  borderRadius = 6,
  baseColor,
  highlightColor,
}: ShimmerBarProps) {
  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-140, 220],
  });

  return (
    <View
      style={{
        width,
        height,
        borderRadius,
        backgroundColor: baseColor,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          width: 72,
          backgroundColor: highlightColor,
          transform: [{ translateX }, { skewX: "-18deg" }],
        }}
      />
    </View>
  );
}

function WeatherWidgetSkeleton() {
  const theme = useAppTheme();
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 1300,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmerAnim]);

  const baseColor = theme.dark
    ? "rgba(255, 255, 255, 0.12)"
    : "rgba(226, 232, 240, 0.85)";
  const highlightColor = theme.dark
    ? "rgba(255, 255, 255, 0.18)"
    : "rgba(255, 255, 255, 0.85)";

  return (
    <Section>
      <View
        style={{
          backgroundColor: `${theme.colors.primary}0D`,
          borderColor: `${theme.colors.primary}25`,
        }}
        className="rounded-xl border px-3.5 py-3"
      >
        {/* Hàng 1: Placeholder icon vị trí + tên khu vực */}
        <View className="flex-row items-center gap-1.5 mb-2">
          <ShimmerBar
            shimmerAnim={shimmerAnim}
            width={14}
            height={14}
            borderRadius={7}
            baseColor={baseColor}
            highlightColor={highlightColor}
          />
          <ShimmerBar
            shimmerAnim={shimmerAnim}
            width={156}
            height={14}
            borderRadius={5}
            baseColor={baseColor}
            highlightColor={highlightColor}
          />
        </View>

        {/* Hàng 2: Placeholder icon, nhiệt độ, trạng thái & các chỉ số bên phải */}
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5 flex-1 mr-2">
            <ShimmerBar
              shimmerAnim={shimmerAnim}
              width={44}
              height={44}
              borderRadius={22}
              baseColor={baseColor}
              highlightColor={highlightColor}
            />
            <View className="gap-1.5">
              <ShimmerBar
                shimmerAnim={shimmerAnim}
                width={64}
                height={22}
                borderRadius={6}
                baseColor={baseColor}
                highlightColor={highlightColor}
              />
              <ShimmerBar
                shimmerAnim={shimmerAnim}
                width={96}
                height={12}
                borderRadius={4}
                baseColor={baseColor}
                highlightColor={highlightColor}
              />
            </View>
          </View>

          <View className="items-end gap-1.5">
            <ShimmerBar
              shimmerAnim={shimmerAnim}
              width={78}
              height={12}
              borderRadius={4}
              baseColor={baseColor}
              highlightColor={highlightColor}
            />
            <ShimmerBar
              shimmerAnim={shimmerAnim}
              width={110}
              height={12}
              borderRadius={4}
              baseColor={baseColor}
              highlightColor={highlightColor}
            />
            <ShimmerBar
              shimmerAnim={shimmerAnim}
              width={96}
              height={12}
              borderRadius={4}
              baseColor={baseColor}
              highlightColor={highlightColor}
            />
          </View>
        </View>
      </View>
    </Section>
  );
}

export default function WeatherWidget() {
  const theme = useAppTheme();
  const { data, isLoading, isError } = useWeatherForecastQuery();

  if (isLoading && !data) {
    return <WeatherWidgetSkeleton />;
  }

  // Khi fetch lỗi (hoặc không có dữ liệu), ẩn hoàn toàn cả Section;
  // sau 10 phút refetchInterval chạy lại nếu thành công widget sẽ tự hiện lại.
  if (isError || !data) {
    return null;
  }

  const { location, current } = data;
  const isGps = location.source === "GPS";
  const conditionText = translateWeatherCondition(current.condition?.text);

  return (
    <Section>
      <Pressable
        onPress={() => router.push("/(pages)/weather-forecast" as any)}
        style={{
          backgroundColor: `${theme.colors.primary}0D`,
          borderColor: `${theme.colors.primary}25`,
        }}
        className="rounded-md border px-3.5 py-3 active:opacity-80"
      >
      {/* Hàng 1: Tên khu vực nằm trọn hàng trên để hiển thị thoải mái */}
      <View className="flex-row items-center gap-1.5 mb-2">
        <Ionicons
          name={isGps ? "location" : "globe-outline"}
          size={14}
          color={theme.colors.primary}
        />
        <Text className="text-md font-bold text-text flex-1" numberOfLines={1}>
          {location.name}
        </Text>
      </View>

      {/* Hàng 2: Nhiệt độ, cảm giác như, trạng thái, độ ẩm & khả năng mưa hôm nay */}
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2.5 flex-1 mr-2">
          {current.condition?.iconUrl ? (
            <Image
              source={{ uri: current.condition.iconUrl }}
              style={{ width: 44, height: 44 }}
              contentFit="contain"
              transition={150}
            />
          ) : (
            <View
              style={{ backgroundColor: `${theme.colors.primary}15` }}
              className="w-11 h-11 rounded-full items-center justify-center"
            >
              <Ionicons
                name="partly-sunny-outline"
                size={24}
                color={theme.colors.primary}
              />
            </View>
          )}

          <View className="flex-1">
            <Text className="text-xl font-extrabold text-text leading-tight">
              {formatTemperature(current.temperatureC)}
            </Text>
            <Text className="text-xs font-medium text-text-muted" numberOfLines={1}>
              {conditionText}
            </Text>
          </View>
        </View>

        <View className="items-end gap-1">
          <View className="flex-row items-center gap-1">
            <Ionicons name="water-outline" size={13} color={theme.colors.secondary} />
            <Text className="text-[11px] text-text-muted">
              Độ ẩm:{" "}
              <Text className="font-bold text-text">
                {formatPercent(current.humidityPercent)}
              </Text>
            </Text>
          </View>
          <View className="flex-row items-center gap-1">
            {current.feelsLikeC != null && (
              <Text className="text-[11px] text-text-muted mt-0.5" numberOfLines={1}>
                Cảm giác như{" "}
                <Text className="font-semibold text-text">
                  {formatTemperature(current.feelsLikeC)}
                </Text>
              </Text>
            )}
          </View>
          <View className="flex-row items-center gap-1">
            <Ionicons name="rainy-outline" size={13} color={theme.colors.primary} />
            <Text className="text-[11px] text-text-muted">
              Khả năng mưa:{" "}
              <Text className="font-bold text-text">
                {formatPercent(current.rainChancePercent)}
              </Text>
            </Text>
          </View>
        </View>
      </View>
      </Pressable>
    </Section>
  );
}
