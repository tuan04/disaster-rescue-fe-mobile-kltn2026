import type {
  GoongGeocodeResult,
  GoongPrediction,
  MyServerSOSItem,
  SOSRequestPayload,
  SOSResponse,
  UpdateSOSRequest,
} from "@/types/sos";
import axios from "axios";
import { get, post, put } from "./api";
import { ApiResponse } from "@/types/response";
import * as Location from "expo-location";

import {
  CreateHazardReportPayload,
  MapPointDetailRes,
} from "../types/map";

const getGoongApiKey = (): string => {
  return (
    process.env.EXPO_PUBLIC_GOONG_API_KEY || ""
  );
};

/**
 * Gửi yêu cầu cứu hộ khẩn cấp SOS tới backend Dispatch Service
 * Endpoint: POST /api/v1/sos-requests
 */
export const createSOSRequest = async (
  payload: SOSRequestPayload,
): Promise<ApiResponse<SOSResponse>> => {
  return await post<SOSResponse>("/sos-requests", payload);
};

/**
 * Cập nhật thông tin yêu cầu cứu hộ SOS
 * Endpoint: PUT /api/v1/sos-requests
 */
export const updateSOSRequest = async (
  payload: UpdateSOSRequest,
): Promise<ApiResponse<SOSResponse>> => {
  return await put<SOSResponse>("/sos-requests", payload);
};

/**
 * Lấy trạng thái hàng loạt cho các yêu cầu SOS theo danh sách server ID
 * Endpoint: POST /api/v1/sos-requests/statuses
 */
export const getSOSStatusesBatch = async (
  ids: string[],
): Promise<ApiResponse<Record<string, string>>> => {
  return await post<Record<string, string>>("/sos-requests/statuses", ids);
};

/**
 * Lấy toàn bộ danh sách yêu cầu cứu hộ của tài khoản đang đăng nhập
 * Endpoint: GET /api/v1/sos-requests/my
 */
export const getMyServerSOSRequests = async (): Promise<
  ApiResponse<MyServerSOSItem[]>
> => {
  return await get<MyServerSOSItem[]>("/sos-requests/my");
};

/**
 * Tìm kiếm gợi ý địa chỉ qua Goong Place Autocomplete API v2
 * Endpoint: https://rsapi.goong.io/v2/place/autocomplete
 */
export const searchGoongAutocomplete = async (
  query: string,
  location?: { latitude: number; longitude: number },
  signal?: AbortSignal,
): Promise<GoongPrediction[]> => {
  if (!query || query.trim().length < 2) {
    return [];
  }

  const apiKey = getGoongApiKey();
  if (!apiKey) {
    console.warn("Goong API Key chưa được cấu hình");
    return [];
  }

  try {
    const params: Record<string, any> = {
      input: query.trim(),
      api_key: apiKey,
      has_deprecated_administrative_unit: "true",
    };

    if (location && location.latitude && location.longitude) {
      params.location = `${location.latitude},${location.longitude}`;
    }

    const response = await axios.get<{
      predictions: GoongPrediction[];
      status: string;
    }>("https://rsapi.goong.io/v2/place/autocomplete", {
      params,
      signal,
      timeout: 8000,
    });

    if (response.data && Array.isArray(response.data.predictions)) {
      return response.data.predictions;
    }
    return [];
  } catch (error) {
    if (axios.isCancel(error) || (error as any)?.name === "CanceledError") {
      return [];
    }
    console.warn("Goong Autocomplete error:", error);
    return [];
  }
};

/**
 * Lấy địa chỉ chi tiết và tọa độ GPS từ địa chỉ thông qua Goong Geocode API v2
 * Endpoint: https://rsapi.goong.io/v2/geocode?address={address}&api_key={api_key}
 */
export const geocodeAddress = async (
  address: string,
): Promise<GoongGeocodeResult | null> => {
  if (!address || !address.trim()) {
    return null;
  }

  const apiKey = getGoongApiKey();
  if (!apiKey) {
    console.warn("Goong API Key chưa được cấu hình");
    return null;
  }

  try {
    const response = await axios.get<{
      results: GoongGeocodeResult[];
      status: string;
    }>("https://rsapi.goong.io/v2/geocode", {
      params: {
        address: address.trim(),
        api_key: apiKey,
      },
      timeout: 8000,
    });

    if (
      response.data &&
      Array.isArray(response.data.results) &&
      response.data.results.length > 0
    ) {
      return response.data.results[0];
    }
    return null;
  } catch (error) {
    console.warn("Goong Geocode error:", error);
    return null;
  }
};

function hasValidCoordinates(latitude: number, longitude: number): boolean {
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}

export async function resolveAddress(description: string): Promise<{
  latitude: number;
  longitude: number;
  address: string;
}> {
  const result = await geocodeAddress(description);
  const location = result?.geometry?.location;
  if (location && hasValidCoordinates(location.lat, location.lng)) {
    return {
      latitude: location.lat,
      longitude: location.lng,
      address: result.formatted_address || description,
    };
  }

  const [fallback] = await Location.geocodeAsync(description);
  if (!fallback || !hasValidCoordinates(fallback.latitude, fallback.longitude)) {
    throw new Error("Không thể xác định tọa độ từ địa chỉ đã chọn.");
  }
  return {
    latitude: fallback.latitude,
    longitude: fallback.longitude,
    address: description,
  };
}

/**
 * Lấy địa chỉ chi tiết từ tọa độ GPS thông qua Goong Geocode API v2 (Reverse Geocoding)
 * (fallback qua expo-location nếu gặp lỗi)
 * Endpoint: https://rsapi.goong.io/v2/geocode?latlng={lat},{lng}&api_key={api_key}
 */
export const reverseGeocode = async (
  latitude: number,
  longitude: number,
): Promise<string> => {
  if (!latitude || !longitude) {
    return "";
  }

  const apiKey = getGoongApiKey();

  // 1. Thử gọi Goong Reverse Geocoding API v2 (với param latlng)
  if (apiKey) {
    try {
      const response = await axios.get<{
        results: GoongGeocodeResult[];
        status: string;
      }>("https://rsapi.goong.io/v2/geocode", {
        params: {
          latlng: `${latitude},${longitude}`,
          api_key: apiKey,
        },
        timeout: 7000,
      });

      if (
        response.data &&
        Array.isArray(response.data.results) &&
        response.data.results.length > 0
      ) {
        const first = response.data.results[0];
        if (first.formatted_address) {
          return first.formatted_address;
        }
      }
    } catch (error) {
      console.warn("Goong Reverse Geocoding error:", error);
    }
  }

  // 2. Dự phòng qua expo-location native geocoder
  try {
    const [result] = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });
    if (result) {
      const parts = [
        result.name,
        result.street,
        result.subregion || result.district,
        result.city || result.region,
      ].filter(Boolean);
      if (parts.length > 0) {
        return parts.join(", ");
      }
    }
  } catch (expoError) {
    console.warn("Expo reverse geocode fallback error:", expoError);
  }

  // 3. Fallback cuối cùng
  return `Vị trí tọa độ: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
};

// Alias tương thích ngược
export const searchLocationIQAutocomplete = searchGoongAutocomplete;

export const createHazardReports = async (
  payload: CreateHazardReportPayload | FormData,
): Promise<ApiResponse<MapPointDetailRes>> => {
  let formData: FormData;
  if (payload instanceof FormData) {
    formData = payload;
  } else {
    formData = new FormData();
    formData.append("hazardType", payload.hazardType);
    formData.append("reporterPhone", payload.reporterPhone.trim());
    if (payload.description) {
      formData.append("description", payload.description.trim());
    }
    if (payload.radiusMeters !== undefined && payload.radiusMeters !== null) {
      formData.append("radiusMeters", String(payload.radiusMeters));
    }
    formData.append("address", payload.address.trim());
    formData.append("latitude", String(payload.latitude));
    formData.append("longitude", String(payload.longitude));
    if (payload.images && payload.images.length > 0) {
      payload.images.forEach((img: any) => {
        formData.append("images", img);
      });
    }
  }

  const response = await post<MapPointDetailRes>(
    "/map-points/hazard-reports",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    },
  );
  return response;
};
