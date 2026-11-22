import { useLocationStatus, useUserCoordinates } from "@/hooks/useLocation";
import { getWeatherForecast } from "@/services/weather.service";
import type { WeatherData, WeatherDaily, WeatherHourly } from "@/types/weather";
import NetInfo from "@react-native-community/netinfo";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

const WEATHER_STALE_TIME_MS = 1000 * 60 * 10; // 10 phút
const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

export const weatherQueryKeys = {
  all: ["weather"] as const,
  gps: (lat: number, lon: number) => ["weather", "gps", lat, lon] as const,
  ip: (networkKey: string) => ["weather", "ip", networkKey] as const,
};

const calendarDateFormatters = new Map<string, Intl.DateTimeFormat>();
const weatherTimeFormatters = new Map<string, Intl.DateTimeFormat>();
let fallbackTimeFormatter: Intl.DateTimeFormat | null = null;

function getCalendarDateFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = calendarDateFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    calendarDateFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function getWeatherTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = weatherTimeFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("vi-VN", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    weatherTimeFormatters.set(timeZone, formatter);
  }
  return formatter;
}

export function getCalendarDateInTimeZone(
  timeZone?: string | null,
  date: Date = new Date(),
): string {
  const tz = timeZone || DEFAULT_TIMEZONE;
  try {
    const parts = getCalendarDateFormatter(tz).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) {
      return `${y}-${m}-${d}`;
    }
  } catch {
    // Fallback sang múi giờ mặc định nếu tz không hợp lệ
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatWeatherTime(
  isoInstant?: string | null,
  timeZone?: string | null,
): string {
  if (!isoInstant) return "—";
  const parsed = new Date(isoInstant);
  if (Number.isNaN(parsed.getTime())) return "—";
  try {
    return getWeatherTimeFormatter(timeZone || DEFAULT_TIMEZONE).format(parsed);
  } catch {
    if (!fallbackTimeFormatter) {
      fallbackTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    }
    return fallbackTimeFormatter.format(parsed);
  }
}

export function getTodayForecast(
  days?: WeatherDaily[] | null,
  timeZone?: string | null,
): WeatherDaily | null {
  if (!days || days.length === 0) return null;
  const todayStr = getCalendarDateInTimeZone(timeZone);
  return days.find((d) => d.date === todayStr) ?? days[0];
}

export function getUpcomingHourlyForecast(
  days?: WeatherDaily[] | null,
  limit = 24,
): WeatherHourly[] {
  if (!days || days.length === 0) return [];
  const allHours = days
    .flatMap((d) => d.hours ?? [])
    .map((h) => ({ item: h, ms: Date.parse(h.time) }))
    .filter(({ ms }) => Number.isFinite(ms))
    .sort((a, b) => a.ms - b.ms);

  if (allHours.length === 0) return [];

  const currentHourStartMs = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  const upcoming = allHours
    .filter(({ ms }) => ms >= currentHourStartMs)
    .map(({ item }) => item);

  if (upcoming.length > 0) {
    return upcoming.slice(0, limit);
  }
  return allHours.map(({ item }) => item).slice(0, limit);
}

function parseIsoCalendarDate(dateStr: string): {
  year: number;
  month: number;
  day: number;
} | null {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  return { year, month, day };
}

function calendarDaysDiff(fromIso: string, toIso: string): number | null {
  const a = parseIsoCalendarDate(fromIso);
  const b = parseIsoCalendarDate(toIso);
  if (!a || !b) return null;
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / (1000 * 60 * 60 * 24));
}

export function formatForecastDateLabel(
  dateStr: string,
  timeZone?: string | null,
): { primaryLabel: string; dateLabel: string } {
  const parsed = parseIsoCalendarDate(dateStr);
  if (!parsed) {
    return { primaryLabel: dateStr, dateLabel: "" };
  }
  const dateLabel = `${String(parsed.day).padStart(2, "0")}/${String(parsed.month).padStart(2, "0")}`;
  const todayStr = getCalendarDateInTimeZone(timeZone);
  const diff = calendarDaysDiff(todayStr, dateStr);

  if (diff === 0) return { primaryLabel: "Hôm nay", dateLabel };
  if (diff === 1) return { primaryLabel: "Ngày mai", dateLabel };
  if (diff === 2) return { primaryLabel: "Ngày kia", dateLabel };

  const weekdayIndex = new Date(
    Date.UTC(parsed.year, parsed.month - 1, parsed.day),
  ).getUTCDay();
  const weekdays = [
    "Chủ nhật",
    "Thứ 2",
    "Thứ 3",
    "Thứ 4",
    "Thứ 5",
    "Thứ 6",
    "Thứ 7",
  ];
  return { primaryLabel: weekdays[weekdayIndex] ?? dateStr, dateLabel };
}

export function formatTemperature(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}°C`;
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return `${Math.round(value)}%`;
}

const CONDITION_TRANSLATIONS: Record<string, string> = {
  "sunny": "Trời nắng",
  "clear": "Trời quang",
  "partly cloudy": "Có mây rải rác",
  "cloudy": "Nhiều mây",
  "overcast": "Trời âm u",
  "mist": "Sương mù nhẹ",
  "fog": "Sương mù",
  "freezing fog": "Sương mù lạnh",
  "patchy rain possible": "Có thể có mưa rải rác",
  "patchy rain nearby": "Có mưa rải rác gần đây",
  "patchy light rain": "Mưa nhẹ rải rác",
  "light rain": "Mưa nhẹ",
  "moderate rain at times": "Mưa vừa từng đợt",
  "moderate rain": "Mưa vừa",
  "heavy rain at times": "Mưa to từng đợt",
  "heavy rain": "Mưa to",
  "light rain shower": "Mưa rào nhẹ",
  "moderate or heavy rain shower": "Mưa rào vừa đến to",
  "torrential rain shower": "Mưa rất to",
  "patchy light drizzle": "Mưa phùn nhẹ rải rác",
  "light drizzle": "Mưa phùn nhẹ",
  "thundery outbreaks possible": "Có khả năng có dông",
  "patchy light rain with thunder": "Mưa nhẹ kèm dông",
  "moderate or heavy rain with thunder": "Mưa vừa đến to kèm dông",
  "thunderstorm": "Giông bão",
};

export function translateWeatherCondition(text?: string | null): string {
  if (!text) return "Chưa rõ";
  const normalized = text.trim().toLowerCase();
  return CONDITION_TRANSLATIONS[normalized] ?? text.trim();
}

export function useWeatherForecastQuery() {
  const coords = useUserCoordinates();
  const { hasPermission, isRealLocation, loading: isLocationLoading } =
    useLocationStatus();

  const canUseGps = Boolean(
    hasPermission &&
      isRealLocation &&
      coords &&
      Number.isFinite(coords.latitude) &&
      Number.isFinite(coords.longitude),
  );

  const rawCoords = useMemo(() => {
    if (!canUseGps) return null;
    return {
      latitude: coords.latitude,
      longitude: coords.longitude,
    };
  }, [canUseGps, coords.latitude, coords.longitude]);

  // Làm tròn lưới 0.05° (~5.5 km x 5.5 km) đồng bộ với backend cho cache key,
  // còn API vẫn nhận tọa độ thật để giữ độ chính xác tên khu vực.
  const roundedCoords = useMemo(() => {
    if (!canUseGps) return null;
    return {
      latitude: Math.round(coords.latitude * 20) / 20,
      longitude: Math.round(coords.longitude * 20) / 20,
    };
  }, [canUseGps, coords.latitude, coords.longitude]);

  const [networkKey, setNetworkKey] = useState<string | null>(null);
  useEffect(() => {
    if (canUseGps) return;
    let active = true;
    const buildSignature = (state: Awaited<ReturnType<typeof NetInfo.fetch>>) => {
      const details = state.details as Record<string, unknown> | null;
      const ip = typeof details?.ipAddress === "string" ? details.ipAddress : "";
      const ssid = typeof details?.ssid === "string" ? details.ssid : "";
      const carrier = typeof details?.carrier === "string" ? details.carrier : "";
      return `${state.type}:${state.isConnected ? "1" : "0"}:${ip}:${ssid}:${carrier}`;
    };

    void NetInfo.fetch().then((s) => {
      if (active) setNetworkKey(buildSignature(s));
    });
    const unsubscribe = NetInfo.addEventListener((s) => {
      if (active) setNetworkKey(buildSignature(s));
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [canUseGps]);

  const queryKey = useMemo(() => {
    if (roundedCoords) {
      return weatherQueryKeys.gps(
        roundedCoords.latitude,
        roundedCoords.longitude,
      );
    }
    return weatherQueryKeys.ip(networkKey ?? "pending");
  }, [roundedCoords, networkKey]);

  const isQueryEnabled = canUseGps || (!isLocationLoading && networkKey !== null);

  const query = useQuery<WeatherData>({
    queryKey,
    queryFn: async () => {
      const res = await getWeatherForecast(rawCoords);
      return res.data;
    },
    enabled: isQueryEnabled,
    staleTime: WEATHER_STALE_TIME_MS,
    gcTime: WEATHER_STALE_TIME_MS * 2,
    refetchInterval: WEATHER_STALE_TIME_MS,
    refetchIntervalInBackground: false,
    retry: (failureCount, error: any) =>
      error?.status !== 404 && error?.status !== 400 && failureCount < 1,
  });

  return {
    ...query,
    isLoading: query.isLoading || (!isQueryEnabled && !query.data),
    isGpsActive: canUseGps,
  };
}
