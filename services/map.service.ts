import {
  HazardDetailRes,
  MapPointDetailRes,
  MapPointFilterRequest,
  MapPointRes,
  RouteResponse,
} from "../types/map";

import { patch, get, post } from "./api";

type MapPointArrayFilterKey = Exclude<
  keyof MapPointFilterRequest,
  "fromTime" | "toTime"
>;

const mapPointFilterKeys: MapPointArrayFilterKey[] = [
  "pointTypes",
  "rescueStatuses",
  "emergencyLevels",
  "hazardStatuses",
  "hazardTypes",
  "safePointTypes",
];

const createMapPointFilterParams = (filter: MapPointFilterRequest) => {
  const params = new URLSearchParams();

  mapPointFilterKeys.forEach((key) => {
    filter[key]?.forEach((value) => {
      params.append(key, value);
    });
  });

  if (filter.fromTime) {
    params.set("fromTime", filter.fromTime);
  }

  if (filter.toTime) {
    params.set("toTime", filter.toTime);
  }

  return params;
};

export const getAllMapPoints = async (
  filter: MapPointFilterRequest = {},
): Promise<MapPointRes[]> => {
  const response = await get<MapPointRes[]>("/map-points", {
    params: createMapPointFilterParams(filter),
  });
  return response.data;
};

export const getMapPointDetail = async (
  id: string,
): Promise<MapPointDetailRes> => {
  const response = await get<MapPointDetailRes>(`/map-points/${id}`);
  return response.data;
};

export const voteHazardResolved = async (
  id: string,
): Promise<HazardDetailRes> => {
  const response = await post<HazardDetailRes>(
    `/map-points/hazard-reports/${id}/resolve-votes`,
  );
  return response.data;
};

export const resolveHazardReport = async (
  id: string,
  payload?: { latitude: number; longitude: number },
): Promise<HazardDetailRes> => {
  const response = await patch<HazardDetailRes>(
    `/map-points/hazard-reports/${id}/resolve`,
    payload,
  );
  return response.data;
};

export const getRoute = async (
  startLat: number,
  startLng: number,
  requestId: string,
  vehicle: string = "car",
): Promise<RouteResponse> => {
  const response = await get<RouteResponse>("/routes", {
    params: {
      startLat,
      startLng,
      requestId,
      vehicle,
    },
  });
  return response.data;
};
