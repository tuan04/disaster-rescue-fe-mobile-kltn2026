import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import { Spacing, useAppTheme } from "@/constants/theme";
import {
  formatForecastDateLabel,
  formatPercent,
  formatTemperature,
  formatWeatherTime,
  getUpcomingHourlyForecast,
  translateWeatherCondition,
  useWeatherForecastQuery,
} from "@/hooks/queries/useWeatherQueries";
import HourlyForecastList from "@/components/weather/HourlyForecastList";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

export default function WeatherForecastScreen() {
  const theme = useAppTheme();
  const { data, isLoading, isRefetching, isError, error, refetch } =
    useWeatherForecastQuery();
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const upcomingHours = useMemo(
    () => getUpcomingHourlyForecast(data?.days, 24),
    [data?.days],
  );

  const handleToggleDay = (date: string) => {
    setExpandedDate((prev) => (prev === date ? null : date));
  };

  const renderContent = () => {
    if (isLoading && !data) {
      return (
        <View className="flex-1 items-center justify-center py-20">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text className="mt-3 text-xs text-text-muted">
            Đang tải dự báo thời tiết...
          </Text>
        </View>
      );
    }

    if ((isError || !data) && !data) {
      const isUnknownArea =
        (error as any)?.status === 404 ||
        (error as any)?.message?.toLowerCase?.().includes("khu vực");

      return (
        <View
          style={{ paddingHorizontal: Spacing.screenHorizontal }}
          className="flex-1 items-center justify-center py-20"
        >
          <View
            style={{ backgroundColor: `${theme.colors.warning}18` }}
            className="w-14 h-14 rounded-full items-center justify-center mb-3"
          >
            <Ionicons
              name="cloud-offline-outline"
              size={28}
              color={theme.colors.warning}
            />
          </View>
          <Text className="text-base font-bold text-text text-center">
            {isUnknownArea
              ? "Chưa xác định được khu vực"
              : "Không thể tải dữ liệu thời tiết"}
          </Text>
          <Text className="text-xs text-text-muted text-center mt-1 mb-4">
            Vui lòng kiểm tra kết nối mạng hoặc bật định vị thiết bị rồi thử lại.
          </Text>
          <Pressable
            onPress={() => void refetch()}
            style={{ backgroundColor: theme.colors.primary }}
            className="px-5 py-2.5 rounded-xl active:opacity-80"
          >
            <Text className="text-xs font-bold text-white">Thử lại</Text>
          </Pressable>
        </View>
      );
    }

    if (!data) return null;

    const { location, current, days } = data;
    const isGps = location.source === "GPS";
    const updatedTime = formatWeatherTime(current.updatedAt, location.timezone);

    return (
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32, gap: 5 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* Tổng quan thời tiết hiện tại */}
        <Section>
            <View className="flex-row items-center gap-2 flex-1 mr-2 mb-2">
              <Ionicons
                name={isGps ? "location" : "globe-outline"}
                size={18}
                color={theme.colors.primary}
              />
              <Text className="text-base font-bold text-text flex-shrink" numberOfLines={1}>
                {location.name}
              </Text>
          </View>

          <View className="flex-row items-center justify-between py-2">
            <View className="flex-row items-center gap-3 flex-1 mr-3">
              {current.condition?.iconUrl ? (
                <Image
                  source={{ uri: current.condition.iconUrl }}
                  style={{ width: 64, height: 64 }}
                  contentFit="contain"
                  transition={150}
                />
              ) : (
                <View
                  style={{ backgroundColor: `${theme.colors.primary}15` }}
                  className="w-16 h-16 rounded-full items-center justify-center"
                >
                  <Ionicons
                    name="partly-sunny-outline"
                    size={32}
                    color={theme.colors.primary}
                  />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-3xl font-extrabold text-text">
                  {formatTemperature(current.temperatureC)}
                </Text>
                <Text className="text-sm font-medium text-text-muted mt-0.5">
                  {translateWeatherCondition(current.condition?.text)}
                </Text>
                {current.feelsLikeC != null && (
                  <Text className="text-xs text-text-muted mt-0.5">
                    Cảm giác như{" "}
                    <Text className="font-bold text-text">
                      {formatTemperature(current.feelsLikeC)}
                    </Text>
                  </Text>
                )}
              </View>
            </View>

            <View className="items-end gap-1.5">
              <View className="flex-row items-center gap-1.5">
                <Ionicons name="water-outline" size={14} color={theme.colors.secondary} />
                <Text className="text-xs text-text-muted">
                  Độ ẩm:{" "}
                  <Text className="font-bold text-text">
                    {formatPercent(current.humidityPercent)}
                  </Text>
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5">
                <Ionicons name="rainy-outline" size={14} color={theme.colors.primary} />
                <Text className="text-xs text-text-muted">
                  Khả năng mưa:{" "}
                  <Text className="font-bold text-text">
                    {formatPercent(current.rainChancePercent)}
                  </Text>
                </Text>
              </View>
              <Text className="text-[11px] text-text-muted">
                Cập nhật lúc {updatedTime}
              </Text>
            </View>
          </View>
        </Section>

        {/* Dự báo 24 giờ tới */}
        {upcomingHours.length > 0 ? (
          <Section title="Dự báo 24 giờ tới">
            <HourlyForecastList
              hours={upcomingHours}
              timezone={location.timezone}
              highlightCurrentHour
            />
          </Section>
        ) : null}

        {/* Dự báo theo ngày (bấm để xem chi tiết từng giờ của ngày đó) */}
        <Section title={`Dự báo ${days.length} ngày`}>
          <View className="gap-2.5">
            {days.map((day) => {
              const { primaryLabel, dateLabel } = formatForecastDateLabel(
                day.date,
                location.timezone,
              );
              const conditionLabel = translateWeatherCondition(day.condition?.text);
              const dayHours = day.hours ?? [];
              const hasHours = dayHours.length > 0;
              const isExpanded = expandedDate === day.date && hasHours;

              return (
                <View
                  key={day.date}
                  style={{
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.border,
                  }}
                  className="rounded-xl border overflow-hidden"
                >
                  <Pressable
                    onPress={() => hasHours && handleToggleDay(day.date)}
                    disabled={!hasHours}
                    className="flex-row items-center justify-between px-3 py-2.5 active:opacity-75"
                  >
                    {/* Ngày */}
                    <View className="w-24 mr-2">
                      <Text className="text-xs font-bold text-text" numberOfLines={1}>
                        {primaryLabel}
                      </Text>
                      {dateLabel ? (
                        <Text className="text-[11px] text-text-muted mt-0.5">
                          {dateLabel}
                        </Text>
                      ) : null}
                    </View>

                    {/* Icon & Trạng thái */}
                    <View className="flex-row items-center gap-2 flex-1 mr-2">
                      {day.condition?.iconUrl ? (
                        <Image
                          source={{ uri: day.condition.iconUrl }}
                          style={{ width: 34, height: 34 }}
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
                      <Text className="text-xs text-text flex-1" numberOfLines={2}>
                        {conditionLabel}
                      </Text>
                    </View>

                    {/* Khả năng mưa, nhiệt độ min/max & mũi tên sổ giờ */}
                    <View className="flex-row items-center gap-2">
                      <View className="items-end">
                        <View className="flex-row items-center gap-1">
                          <Ionicons
                            name="rainy-outline"
                            size={12}
                            color={theme.colors.primary}
                          />
                          <Text className="text-xs font-bold text-primary">
                            {formatPercent(day.rainChancePercent)}
                          </Text>
                        </View>
                        <Text className="text-[11px] font-semibold text-text-muted mt-0.5">
                          {formatTemperature(day.minTemperatureC)} /{" "}
                          <Text className="text-text font-bold">
                            {formatTemperature(day.maxTemperatureC)}
                          </Text>
                        </Text>
                      </View>
                      {hasHours ? (
                        <Ionicons
                          name={isExpanded ? "chevron-up" : "chevron-down"}
                          size={15}
                          color={theme.colors.textMuted}
                        />
                      ) : null}
                    </View>
                  </Pressable>

                  {isExpanded ? (
                    <View
                      style={{ borderTopColor: theme.colors.border }}
                      className="border-t px-2.5 py-2.5"
                    >
                      <HourlyForecastList
                        hours={dayHours}
                        timezone={location.timezone}
                        highlightCurrentHour
                        nested
                      />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </Section>
      </ScrollView>
    );
  };

  return (
    <ScreenContainer
      noPaddingHorizontal
      style={{ paddingTop: 0 }}
      className="bg-background flex-1"
      header={
        <Header
          title="Dự báo thời tiết"
          showBackButton={true}
          onBackPress={() => router.back()}
        />
      }
    >
      {renderContent()}
    </ScreenContainer>
  );
}
