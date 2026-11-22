import type { ApiResponse } from "@/types/response";
import type { WeatherData } from "@/types/weather";
import { get } from "./api";

export const getWeatherForecast = async (
  coords?: { latitude: number; longitude: number } | null,
): Promise<ApiResponse<WeatherData>> => {
  return await get<WeatherData>(
    "/weather",
    coords
      ? {
          params: {
            latitude: coords.latitude,
            longitude: coords.longitude,
          },
        }
      : undefined,
  );
};
