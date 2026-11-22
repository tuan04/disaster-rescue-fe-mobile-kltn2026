export type WeatherLocationSource = "GPS" | "IP";

export interface WeatherLocation {
  name: string;
  timezone: string | null;
  source: WeatherLocationSource;
}

export interface WeatherCondition {
  text: string | null;
  iconUrl: string | null;
}

export interface WeatherCurrent {
  temperatureC: number | null;
  feelsLikeC: number | null;
  humidityPercent: number | null;
  rainChancePercent: number | null;
  condition: WeatherCondition | null;
  updatedAt: string | null;
}

export interface WeatherHourly {
  time: string;
  temperatureC: number | null;
  humidityPercent: number | null;
  rainChancePercent: number | null;
  condition: WeatherCondition | null;
}

export interface WeatherDaily {
  date: string;
  minTemperatureC: number | null;
  maxTemperatureC: number | null;
  rainChancePercent: number | null;
  condition: WeatherCondition | null;
  hours?: WeatherHourly[];
}

export interface WeatherData {
  location: WeatherLocation;
  current: WeatherCurrent;
  days: WeatherDaily[];
}
