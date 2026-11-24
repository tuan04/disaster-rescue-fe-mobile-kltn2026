import { GeoJSONSource, Layer } from "@maplibre/maplibre-react-native";
import React, { useMemo } from "react";

export interface RoutePolylineProps {
  id?: string;
  data?: any;
  lineColor?: string;
  lineWidth?: number;
  casingColor?: string;
  casingWidth?: number;
  casingOpacity?: number;
  /** Tọa độ đích thực tế [lng, lat] để vẽ đường chấm tròn xám nối từ điểm cuối lộ trình vào chân ghim */
  destinationCoordinate?: [number, number] | null;
  /** Tọa độ xuất phát thực tế [lng, lat] (tùy chọn) nếu cần nối từ vị trí hiện tại ra mặt đường */
  originCoordinate?: [number, number] | null;
  connectorColor?: string;
  connectorWidth?: number;
}

const MIN_DESTINATION_GAP_METERS = 5;
const MIN_ORIGIN_GAP_METERS = 12;

function isValidLngLat(coord?: number[] | null): coord is [number, number] {
  return (
    Array.isArray(coord) &&
    coord.length >= 2 &&
    Number.isFinite(coord[0]) &&
    Number.isFinite(coord[1])
  );
}

function approxDistanceMeters(a: [number, number], b: [number, number]): number {
  const latMidRad = (((a[1] + b[1]) / 2) * Math.PI) / 180;
  const dx = (b[0] - a[0]) * 111_320 * Math.cos(latMidRad);
  const dy = (b[1] - a[1]) * 110_540;
  return Math.hypot(dx, dy);
}

function RoutePolyline({
  id = "route",
  data,
  lineColor = "#0284c7",
  lineWidth = 7,
  casingColor = "#38bdf8",
  casingWidth = 10,
  casingOpacity = 0.45,
  destinationCoordinate,
  originCoordinate,
  connectorColor = "#64748b",
  connectorWidth = 4.5,
}: RoutePolylineProps) {
  const coords =
    data?.geometry?.coordinates ??
    data?.features?.[0]?.geometry?.coordinates;
  const hasValidRoute = Boolean(data) && Array.isArray(coords) && coords.length >= 2;

  const firstCoord = hasValidRoute && isValidLngLat(coords[0]) ? coords[0] : null;
  const lastCoord =
    hasValidRoute && isValidLngLat(coords[coords.length - 1])
      ? coords[coords.length - 1]
      : null;

  const destLng = destinationCoordinate?.[0];
  const destLat = destinationCoordinate?.[1];
  const origLng = originCoordinate?.[0];
  const origLat = originCoordinate?.[1];
  const firstLng = firstCoord?.[0];
  const firstLat = firstCoord?.[1];
  const lastLng = lastCoord?.[0];
  const lastLat = lastCoord?.[1];

  const connectorGeoJSON = useMemo(() => {
    const features: {
      type: "Feature";
      geometry: { type: "LineString"; coordinates: [number, number][] };
      properties: Record<string, never>;
    }[] = [];

    if (
      lastLng != null &&
      lastLat != null &&
      destLng != null &&
      destLat != null &&
      Number.isFinite(destLng) &&
      Number.isFinite(destLat)
    ) {
      const from: [number, number] = [lastLng, lastLat];
      const to: [number, number] = [destLng, destLat];
      if (approxDistanceMeters(from, to) >= MIN_DESTINATION_GAP_METERS) {
        features.push({
          type: "Feature",
          geometry: { type: "LineString", coordinates: [from, to] },
          properties: {},
        });
      }
    }

    if (
      firstLng != null &&
      firstLat != null &&
      origLng != null &&
      origLat != null &&
      Number.isFinite(origLng) &&
      Number.isFinite(origLat)
    ) {
      const from: [number, number] = [origLng, origLat];
      const to: [number, number] = [firstLng, firstLat];
      if (approxDistanceMeters(from, to) >= MIN_ORIGIN_GAP_METERS) {
        features.push({
          type: "Feature",
          geometry: { type: "LineString", coordinates: [from, to] },
          properties: {},
        });
      }
    }

    if (features.length === 0) return null;
    return {
      type: "FeatureCollection" as const,
      features,
    };
  }, [lastLng, lastLat, destLng, destLat, firstLng, firstLat, origLng, origLat]);

  if (!hasValidRoute) return null;

  return (
    <>
      <GeoJSONSource id={`${id}Source`} data={data}>
        {/* Lớp viền phát sáng (casing) phía dưới */}
        <Layer
          id={`${id}Casing`}
          type="line"
          paint={{
            "line-color": casingColor,
            "line-width": casingWidth,
            "line-opacity": casingOpacity,
          }}
          layout={{
            "line-cap": "round",
            "line-join": "round",
          }}
        />
        {/* Lớp đường chính ở trên */}
        <Layer
          id={`${id}Line`}
          type="line"
          paint={{
            "line-color": lineColor,
            "line-width": lineWidth,
          }}
          layout={{
            "line-cap": "round",
            "line-join": "round",
          }}
        />
      </GeoJSONSource>

      {/* Đường chấm tròn xám nối đoạn off-road từ cuối lộ trình vào chân ghim đích */}
      {connectorGeoJSON ? (
        <GeoJSONSource id={`${id}ConnectorSource`} data={connectorGeoJSON}>
          <Layer
            id={`${id}ConnectorLine`}
            type="line"
            paint={{
              "line-color": connectorColor,
              "line-width": connectorWidth,
              "line-opacity": 0.9,
              "line-dasharray": [0.1, 2],
            }}
            layout={{
              "line-cap": "round",
              "line-join": "round",
            }}
          />
        </GeoJSONSource>
      ) : null}
    </>
  );
}

export default React.memo(RoutePolyline);
