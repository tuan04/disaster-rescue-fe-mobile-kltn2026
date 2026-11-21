/**
 * Tính giờ dự kiến đến nơi (ETA clock: HH:mm)
 */
export function calculateEtaTime(durationSec?: number | null): string {
  if (
    durationSec === undefined ||
    durationSec === null ||
    isNaN(durationSec) ||
    durationSec < 0
  ) {
    return "--:--";
  }

  const etaDate = new Date(Date.now() + durationSec * 1000);
  const hours = String(etaDate.getHours()).padStart(2, "0");
  const minutes = String(etaDate.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * Format thời gian di chuyển thành chuỗi hiển thị dễ đọc
 */
export function formatDuration(durationSec?: number | null): string {
  if (
    durationSec === undefined ||
    durationSec === null ||
    isNaN(durationSec) ||
    durationSec < 0
  ) {
    return "--";
  }

  if (durationSec === 0) {
    return "Đến nơi";
  }

  const totalMinutes = Math.round(durationSec / 60);
  if (totalMinutes < 1) {
    return "< 1 phút";
  }
  if (totalMinutes < 60) {
    return `${totalMinutes} phút`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours} giờ ${minutes} phút` : `${hours} giờ`;
}

/**
 * Format khoảng cách lộ trình (mét -> km hoặc m)
 * @param distanceMeters Khoảng cách tính bằng mét
 * @returns Chuỗi như "450 m" hoặc "3.2 km"
 */
export function formatRouteDistance(distanceMeters?: number | null): string {
  if (
    distanceMeters === undefined ||
    distanceMeters === null ||
    isNaN(distanceMeters) ||
    distanceMeters < 0
  ) {
    return "--";
  }

  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }

  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

/**
 * Tính khoảng cách (mét) giữa 2 tọa độ GPS theo công thức Haversine
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3; // Bán kính Trái Đất (mét)
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) *
      Math.cos(phi2) *
      Math.sin(deltaLambda / 2) *
      Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

/**
 * Tính toán số liệu dự kiến (khoảng cách, thời gian, ETA) theo đường chim bay (Crow-flight fallback)
 */
export function calculateDirectMetrics(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  speedKmH?: number | null,
): {
  distanceMeters: number;
  durationSec: number;
  distanceText: string;
  durationText: string;
  etaTimeStr: string;
} {
  const distanceMeters = calculateDistanceMeters(fromLat, fromLng, toLat, toLng);
  // Tốc độ: nếu xe có tốc độ > 5 km/h thì lấy tốc độ thực tế, ngược lại giả định vận tốc 30 km/h (~8.33 m/s)
  const speedMetersPerSec =
    speedKmH && speedKmH > 5 ? (speedKmH * 1000) / 3600 : 8.33;
  const durationSec = Math.round(distanceMeters / speedMetersPerSec);

  return {
    distanceMeters,
    durationSec,
    distanceText: formatRouteDistance(distanceMeters),
    durationText: formatDuration(durationSec),
    etaTimeStr: calculateEtaTime(durationSec),
  };
}

// Index immutable route geometry once. Each block covers consecutive vertices.
export function indexRoute(coordinates: number[][]) {
  const distances = new Array<number>(coordinates.length);
  const blocks = [];
  let distance = 0;
  for (let i = coordinates.length - 1; i >= 0; i--) {
    if (i + 1 < coordinates.length) {
      const [lng, lat] = coordinates[i];
      const [nextLng, nextLat] = coordinates[i + 1];
      distance += calculateDistanceMeters(lat, lng, nextLat, nextLng);
    }
    distances[i] = distance;
  }
  for (let start = 0; start < coordinates.length; start += 32) {
    const end = Math.min(start + 32, coordinates.length);
    let [west, south] = coordinates[start];
    let east = west, north = south;
    for (let i = start + 1; i < end; i++) {
      const [lng, lat] = coordinates[i];
      west = Math.min(west, lng);
      east = Math.max(east, lng);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
    blocks.push({ start, end, west, east, south, north });
  }
  return { coordinates, distances, blocks };
}

// Conservative bounds include the rounding in calculateDistanceMeters.
// At the date line or poles only latitude is used to prune candidates.
export function nearbyBounds(lat: number, lng: number, meters: number) {
  const latitudeMargin = (meters + 1) / 110000;
  const maxLatitude = Math.min(90, Math.abs(lat) + latitudeMargin);
  const longitudeMargin = latitudeMargin / Math.cos(maxLatitude * Math.PI / 180);
  const crossesDateLine = Math.abs(lng) + longitudeMargin >= 180;
  return {
    south: lat - latitudeMargin, north: lat + latitudeMargin,
    west: crossesDateLine ? -Infinity : lng - longitudeMargin,
    east: crossesDateLine ? Infinity : lng + longitudeMargin,
  };
}

export function getRemainingRouteCoordinates(
  route: ReturnType<typeof indexRoute>, currentLat: number | null | undefined,
  currentLng: number | null | undefined, lastIndex: number, includeCurrentLocation: boolean,
) {
  const { coordinates, distances, blocks } = route;
  if (!coordinates.length || currentLat == null || currentLng == null ||
      !Number.isFinite(currentLat) || !Number.isFinite(currentLng)) {
    return { remainingCoordinates: coordinates, nearestIndex: lastIndex, distance: distances[0] ?? 0 };
  }
  const radius = 45;
  const bounds = nearbyBounds(currentLat, currentLng, radius);
  let nearestIndex = lastIndex;
  let bestDistance = Infinity;
  for (const block of blocks) {
    if (block.end <= lastIndex || block.north < bounds.south || block.south > bounds.north ||
        block.east < bounds.west || block.west > bounds.east) continue;
    for (let i = Math.max(lastIndex, block.start); i < block.end; i++) {
      const [lng, lat] = coordinates[i];
      const distance = calculateDistanceMeters(currentLat, currentLng, lat, lng);
      if (distance <= radius && distance < bestDistance) {
        nearestIndex = i;
        bestDistance = distance;
      }
    }
  }
  const attach = includeCurrentLocation && Number.isFinite(bestDistance);
  // Keep two points for MapLibre when the last vertex has been reached.
  const start = attach ? nearestIndex : Math.min(nearestIndex, Math.max(0, coordinates.length - 2));
  const suffix = start === 0 ? coordinates : coordinates.slice(start);
  return {
    remainingCoordinates: attach ? [[currentLng, currentLat], ...suffix] : suffix,
    nearestIndex,
    distance: distances[start] + (attach ? bestDistance : 0),
  };
}

/**
 * Tính khoảng cách (km) giữa 2 tọa độ GPS theo công thức Haversine
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  return calculateDistanceMeters(lat1, lon1, lat2, lon2) / 1000;
}

/**
 * Format khoảng cách sang chuỗi dễ đọc ("450 m" hoặc "3.2 km")
 */
export function formatDistance(distanceKm?: number): string {
  if (distanceKm === undefined || isNaN(distanceKm) || distanceKm < 0)
    return "";
  return formatRouteDistance(distanceKm * 1000);
}

/**
 * Tính bounding box [minLng, minLat, maxLng, maxLat] của một danh sách tọa độ
 */
export function getCoordinatesBounds(
  coordinates?: number[][] | null,
): [number, number, number, number] | null {
  if (!coordinates || coordinates.length === 0) return null;
  let minLng = coordinates[0][0];
  let maxLng = coordinates[0][0];
  let minLat = coordinates[0][1];
  let maxLat = coordinates[0][1];

  for (let i = 1; i < coordinates.length; i++) {
    const [lng, lat] = coordinates[i];
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  return [minLng, minLat, maxLng, maxLat];
}

/**
 * Tính góc la bàn (bearing 0 - 360 độ) từ điểm A đến điểm B
 */
export function calculateBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  const theta = Math.atan2(y, x);
  return (Math.round((theta * 180) / Math.PI) + 360) % 360;
}

/**
 * Chiếu vuông góc một điểm GPS (lat, lng) lên đoạn thẳng nối giữa point A và point B.
 * Sử dụng phép chiếu phẳng cục bộ chuẩn xác cao.
 */
export function projectPointOnSegment(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): { lat: number; lng: number; distanceMeters: number; t: number } {
  const midLatRad = (((aLat + bLat) / 2) * Math.PI) / 180;
  const metersPerDegLat = 111132;
  const metersPerDegLng = 111320 * Math.cos(midLatRad);

  // Chuyển sang tọa độ phẳng (mét) với gốc tọa độ tại A
  const dxAB = (bLng - aLng) * metersPerDegLng;
  const dyAB = (bLat - aLat) * metersPerDegLat;
  const dxAP = (pLng - aLng) * metersPerDegLng;
  const dyAP = (pLat - aLat) * metersPerDegLat;

  const abLenSq = dxAB * dxAB + dyAB * dyAB;
  if (abLenSq === 0) {
    const dist = Math.sqrt(dxAP * dxAP + dyAP * dyAP);
    return { lat: aLat, lng: aLng, distanceMeters: dist, t: 0 };
  }

  // Tham số chiếu t (giới hạn trong đoạn thẳng [0, 1])
  let t = (dxAP * dxAB + dyAP * dyAB) / abLenSq;
  t = Math.max(0, Math.min(1, t));

  // Tọa độ hình chiếu
  const projLng = aLng + t * (bLng - aLng);
  const projLat = aLat + t * (bLat - aLat);

  // Khoảng cách từ P đến hình chiếu (mét)
  const dxProj = (pLng - projLng) * metersPerDegLng;
  const dyProj = (pLat - projLat) * metersPerDegLat;
  const distanceMeters = Math.sqrt(dxProj * dxProj + dyProj * dyProj);

  return { lat: projLat, lng: projLng, distanceMeters, t };
}

export interface SnappedPointResult {
  latitude: number;
  longitude: number;
  distanceMeters: number;
  isSnapped: boolean;
  segmentIndex: number;
  bearing?: number;
}

/** Try the last matching segment first, then wrap around for GPS jumps and loops. */
export function findNearbySegment(lat: number, lng: number, coordinates: number[][], radius: number, hint: number) {
  const count = coordinates.length - 1;
  const margin = radius / 111132; // Same latitude scale as projectPointOnSegment.
  for (let offset = 0; offset < count; offset++) {
    const i = (Math.max(0, hint) + offset) % count;
    const [aLng, aLat] = coordinates[i];
    const [bLng, bLat] = coordinates[i + 1];
    if (lat < Math.min(aLat, bLat) - margin || lat > Math.max(aLat, bLat) + margin) continue;
    if (projectPointOnSegment(lat, lng, aLat, aLng, bLat, bLng).distanceMeters <= radius) return i;
  }
  return -1;
}

/**
 * Chiếu điểm GPS của xe lên tuyến đường polyline gần nhất (Snap to Road).
 * Nếu khoảng cách vuông góc <= maxSnapDistanceMeters (mặc định 40m), điểm sẽ được hút vào lòng đường.
 * Nếu xe rẽ nhánh khác ngoài lộ trình, giữ nguyên tọa độ thực tế.
 */
export function snapPointToRoute(
  lat: number,
  lng: number,
  coordinates?: number[][] | null,
  maxSnapDistanceMeters: number = 40,
  minSegmentIndex: number = 0,
): SnappedPointResult {
  if (!coordinates || coordinates.length < 2) {
    return {
      latitude: lat,
      longitude: lng,
      distanceMeters: 0,
      isSnapped: false,
      segmentIndex: 0,
    };
  }

  let minDistance = Infinity;
  let bestLat = lat;
  let bestLng = lng;
  let bestSegmentIndex = 0;
  let bestBearing: number | undefined;

  const startIndex = Math.max(
    0,
    Math.min(minSegmentIndex, coordinates.length - 2),
  );

  for (let i = startIndex; i < coordinates.length - 1; i++) {
    const aLng = coordinates[i][0];
    const aLat = coordinates[i][1];
    const bLng = coordinates[i + 1][0];
    const bLat = coordinates[i + 1][1];

    const proj = projectPointOnSegment(lat, lng, aLat, aLng, bLat, bLng);

    if (proj.distanceMeters < minDistance) {
      minDistance = proj.distanceMeters;
      bestLat = proj.lat;
      bestLng = proj.lng;
      bestSegmentIndex = i;
      bestBearing = calculateBearing(aLat, aLng, bLat, bLng);
    }
  }

  if (minDistance <= maxSnapDistanceMeters) {
    return {
      latitude: bestLat,
      longitude: bestLng,
      distanceMeters: minDistance,
      isSnapped: true,
      segmentIndex: bestSegmentIndex,
      bearing: bestBearing,
    };
  }

  return {
    latitude: lat,
    longitude: lng,
    distanceMeters: minDistance,
    isSnapped: false,
    segmentIndex: bestSegmentIndex,
    bearing: bestBearing,
  };
}

/**
 * Nội suy góc xoay theo cung ngắn nhất (shortest angle path), tránh bị xoay 360 độ vòng quanh
 */
export function interpolateAngle(
  startAngle: number,
  targetAngle: number,
  t: number,
): number {
  let diff = (targetAngle - startAngle) % 360;
  if (diff < -180) diff += 360;
  if (diff > 180) diff -= 360;
  return Math.round((startAngle + diff * t + 360) % 360);
}

/**
 * Hàm làm dịu chuyển động (Easing out quad) giúp xe dừng lại êm ái
 */
export function easeOutQuad(x: number): number {
  return 1 - (1 - x) * (1 - x);
}

/**
 * Giải mã chuỗi Google Encoded Polyline thành mảng tọa độ GeoJSON LineString [[lng, lat], ...]
 */
export function decodePolyline(encoded?: string | null): number[][] {
  if (!encoded) return [];

  const coordinates: number[][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b: number;
    let shift = 0;
    let result = 0;

    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);

    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;

    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);

    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    // GeoJSON chuẩn: [longitude, latitude]
    coordinates.push([lng / 1e5, lat / 1e5]);
  }

  return coordinates;
}


