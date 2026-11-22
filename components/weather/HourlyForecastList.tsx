import { useAppTheme } from "@/constants/theme";
import {
  formatPercent,
  formatTemperature,
  formatWeatherTime,
} from "@/hooks/queries/useWeatherQueries";
import type { WeatherHourly } from "@/types/weather";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useCallback } from "react";
import { FlatList, Text, View } from "react-native";

const HOUR_CARD_WIDTH = 76;
const HOUR_CARD_GAP = 8;
const HOUR_ITEM_LENGTH = HOUR_CARD_WIDTH + HOUR_CARD_GAP;

interface HourlyForecastListProps {
  hours: WeatherHourly[];
  timezone?: string | null;
  highlightCurrentHour?: boolean;
  /** Dùng nền surface khi nằm lồng bên trong thẻ ngày (nền background) để tạo tương phản nhẹ */
  nested?: boolean;
}

const HourlyForecastList = React.memo(function HourlyForecastList({
  hours,
  timezone,
  highlightCurrentHour = false,
  nested = false,
}: HourlyForecastListProps) {
  const theme = useAppTheme();
  const currentHourMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;

  const renderItem = useCallback(
    ({ item: hour }: { item: WeatherHourly }) => {
      const hourMs = Date.parse(hour.time);
      const isNow =
        highlightCurrentHour &&
        Number.isFinite(hourMs) &&
        Math.floor(hourMs / 3_600_000) * 3_600_000 === currentHourMs;
      const timeLabel = isNow
        ? "Bây giờ"
        : formatWeatherTime(hour.time, timezone);

      return (
        <View
          style={{
            backgroundColor: isNow
              ? `${theme.colors.primary}12`
              : nested
                ? theme.colors.surface
                : theme.colors.background,
            borderColor: isNow
              ? `${theme.colors.primary}45`
              : theme.colors.border,
            width: HOUR_CARD_WIDTH,
          }}
          className="items-center rounded-xl border px-2 py-2.5 gap-1.5"
        >
          <Text
            className={`text-[11px] font-semibold ${
              isNow ? "text-primary" : "text-text-muted"
            }`}
            numberOfLines={1}
          >
            {timeLabel}
          </Text>

          {hour.condition?.iconUrl ? (
            <Image
              source={{ uri: hour.condition.iconUrl }}
              style={{ width: 32, height: 32 }}
              contentFit="contain"
              transition={150}
            />
          ) : (
            <Ionicons
              name="cloud-outline"
              size={22}
              color={theme.colors.textMuted}
            />
          )}

          <Text className="text-xs font-bold text-text">
            {formatTemperature(hour.temperatureC)}
          </Text>

          <View className="flex-row items-center gap-0.5">
            <Ionicons
              name="rainy-outline"
              size={11}
              color={theme.colors.primary}
            />
            <Text className="text-[10px] font-semibold text-primary">
              {formatPercent(hour.rainChancePercent)}
            </Text>
          </View>
        </View>
      );
    },
    [
      currentHourMs,
      highlightCurrentHour,
      nested,
      theme.colors.background,
      theme.colors.border,
      theme.colors.primary,
      theme.colors.surface,
      theme.colors.textMuted,
      timezone,
    ],
  );

  if (hours.length === 0) return null;

  return (
    <FlatList
      horizontal
      data={hours}
      keyExtractor={(item) => item.time}
      renderItem={renderItem}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: HOUR_CARD_GAP }}
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={3}
      getItemLayout={(_, index) => ({
        length: HOUR_ITEM_LENGTH,
        offset: HOUR_ITEM_LENGTH * index,
        index,
      })}
    />
  );
});

export default HourlyForecastList;
