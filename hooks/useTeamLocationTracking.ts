import { calculateDistanceMeters } from "@/helpers/route";
import { useMyActiveTeamQuery } from "@/hooks/queries/useRescueTeamQueries";
import { useLocation } from "@/hooks/useLocation";
import { updateTeamLocation } from "@/services/resources-management.service";
import type { UpdateTeamLocationRequest } from "@/types/assignment";
import type { RootState } from "@/store";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
const IDLE_THRESHOLD_MS = 60_000;
const IDLE_TIME_INTERVAL_MS = 60_000;
const MIN_SEND_INTERVAL_MS = 5_000;

function getEffectiveInterval(now: number, lastMovedTime: number, baseInterval: number): number {
  return now - lastMovedTime >= IDLE_THRESHOLD_MS
    ? Math.max(baseInterval, IDLE_TIME_INTERVAL_MS)
    : baseInterval;
}

export interface UseTeamLocationTrackingOptions {
  /** Điều kiện để bật tracking. */
  enabled?: boolean;
  /** Chu kỳ tối thiểu giữa các lần gửi vị trí (tính bằng milliseconds, mặc định: 10s). */
  timeInterval?: number;
  /** Khoảng cách di chuyển tối thiểu để trigger gửi vị trí (tính bằng mét, mặc định: 5m). */
  distanceInterval?: number;
  onSuccess?: (coords: UpdateTeamLocationRequest) => void;
  onError?: (error: unknown) => void;
}

/**
 * Hook quản lý việc gửi vị trí của đội cứu hộ lên Backend.
 */
export function useTeamLocationTracking({
  enabled = true,
  timeInterval = 10000,
  distanceInterval = 5,
  onSuccess,
  onError,
}: UseTeamLocationTrackingOptions = {}) {
  const auth = useSelector((state: RootState) => state.auth);
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const user = auth?.user;
  const canQueryTeam = Boolean(
    isAuthenticated && (user?.role === "RESCUER" || user?.role === "LEADER"),
  );
  const { data: myTeam } = useMyActiveTeamQuery({ enabled: canQueryTeam });

  // Nguồn chân lý từ resource-management-service: đúng đội trưởng, đội đã duyệt và không OFFLINE/DISBANDED
  const isLeader = Boolean(
    isAuthenticated &&
    user?.id &&
    myTeam &&
    myTeam.leaderId === user.id &&
    myTeam.approvalStatus === "APPROVED" &&
    myTeam.status !== "OFFLINE" &&
    myTeam.status !== "DISBANDED",
  );
  const shouldTrack = enabled && isLeader;

  // Lấy dữ liệu vị trí dùng chung
  const { coords, speed, heading, isRealLocation, hasPermission } =
    useLocation();

  const [isTracking, setIsTracking] = useState<boolean>(false);
  const [lastLocation, setLastLocation] =
    useState<UpdateTeamLocationRequest | null>(null);

  const isSendingRef = useRef<boolean>(false);
  const lastSentCoordsRef = useRef<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const lastSentTimeRef = useRef<number>(0);
  const lastMovedTimeRef = useRef<number>(Date.now());

  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  // Lưu state mới nhất vào ref để timer định kỳ có thể đọc mà không cần phụ thuộc dependency
  const latestDataRef = useRef({
    coords,
    speed,
    heading,
    isRealLocation,
    shouldTrack,
  });
  latestDataRef.current = {
    coords,
    speed,
    heading,
    isRealLocation,
    shouldTrack,
  };

  const sendLocationToServer = useCallback(
    async (
      targetCoords: { latitude: number; longitude: number },
      currentSpeed: number,
      currentHeading: number,
    ) => {
      if (isSendingRef.current) return;

      const payload: UpdateTeamLocationRequest = {
        latitude: targetCoords.latitude,
        longitude: targetCoords.longitude,
        speed: currentSpeed,
        heading: currentHeading,
      };

      isSendingRef.current = true;
      try {
        await updateTeamLocation(payload);
        lastSentCoordsRef.current = targetCoords;
        setLastLocation(payload);
        onSuccessRef.current?.(payload);
      } catch (error) {
        // Thử gửi lại 1 lần sau 500ms nếu gặp lỗi kết nối chập chờn trên đường đi
        try {
          await new Promise((resolve) => setTimeout(resolve, 500));
          await updateTeamLocation(payload);
          lastSentCoordsRef.current = targetCoords;
          setLastLocation(payload);
          onSuccessRef.current?.(payload);
          return;
        } catch {
          // Telemetry định kỳ: Nếu mất sóng tạm thời thì bỏ qua, nhịp quét GPS kế tiếp sẽ tự bù tọa độ mới nhất
          if (__DEV__) {
            console.log(
              "[TeamLocationTracking] Nhịp gửi vị trí bị ngắt kết nối tạm thời, nhịp quét tiếp theo sẽ tự cập nhật.",
            );
          }
        }
      } finally {
        lastSentTimeRef.current = Date.now();
        isSendingRef.current = false;
      }
    },
    [],
  );

  // 1. Kiểm tra khi tọa độ thay đổi xem đã đủ điều kiện gửi (khoảng cách >= 5m hoặc quá chu kỳ hiện tại)
  useEffect(() => {
    if (!shouldTrack || !isRealLocation || !coords) {
      setIsTracking((prev) => (prev ? false : prev));
      lastMovedTimeRef.current = Date.now();
      return;
    }

    setIsTracking((prev) => (!prev ? true : prev));

    const now = Date.now();
    const lastCoords = lastSentCoordsRef.current;
    const timeElapsed = now - lastSentTimeRef.current;

    let shouldSend = false;
    let isMoving = true;

    if (!lastCoords) {
      // Lần đầu tiên có vị trí thật -> gửi ngay lập tức
      lastMovedTimeRef.current = now;
      shouldSend = true;
    } else {
      const distanceMoved = calculateDistanceMeters(
        lastCoords.latitude,
        lastCoords.longitude,
        coords.latitude,
        coords.longitude,
      );

      isMoving = distanceMoved >= distanceInterval;
      if (isMoving) {
        lastMovedTimeRef.current = now;
      }

      const effectiveInterval = getEffectiveInterval(now, lastMovedTimeRef.current, timeInterval);

      // Chỉ gửi khi: (di chuyển >= distanceInterval HOẶC quá effectiveInterval) VÀ cách lần gửi trước ít nhất 5s
      if (
        (isMoving || timeElapsed >= effectiveInterval) &&
        timeElapsed >= MIN_SEND_INTERVAL_MS
      ) {
        shouldSend = true;
      }
    }

    if (shouldSend) {
      const effectiveSpeed = isMoving ? speed : 0;
      sendLocationToServer(coords, effectiveSpeed, latestDataRef.current.heading);
    }
  }, [
    coords?.latitude,
    coords?.longitude,
    speed,
    isRealLocation,
    shouldTrack,
    distanceInterval,
    timeInterval,
    sendLocationToServer,
  ]);

  // 2. Timer định kỳ: giữ heartbeat 10s khi mới dừng và giãn lên 60s khi đứng yên trên 1 phút
  useEffect(() => {
    if (!shouldTrack) return;

    const intervalId = setInterval(
      () => {
        const {
          coords: curCoords,
          speed: curSpeed,
          heading: curHeading,
          isRealLocation: curIsReal,
          shouldTrack: curShouldTrack,
        } = latestDataRef.current;

        if (!curShouldTrack || !curIsReal || !curCoords) return;

        const now = Date.now();
        const timeElapsed = now - lastSentTimeRef.current;
        const lastCoords = lastSentCoordsRef.current;
        const distanceMoved = lastCoords
          ? calculateDistanceMeters(
              lastCoords.latitude,
              lastCoords.longitude,
              curCoords.latitude,
              curCoords.longitude,
            )
          : distanceInterval;

        const isStationary = Boolean(lastCoords && distanceMoved < distanceInterval);
        if (!isStationary) {
          lastMovedTimeRef.current = now;
        }

        const effectiveInterval = getEffectiveInterval(now, lastMovedTimeRef.current, timeInterval);

        if (timeElapsed >= effectiveInterval) {
          const effectiveSpeed = isStationary ? 0 : curSpeed;
          sendLocationToServer(curCoords, effectiveSpeed, curHeading);
        }
      },
      Math.min(timeInterval, MIN_SEND_INTERVAL_MS),
    );

    return () => {
      clearInterval(intervalId);
    };
  }, [shouldTrack, timeInterval, distanceInterval, sendLocationToServer]);

  return {
    isTracking,
    lastLocation,
    hasPermission,
    isLeader,
  };
}
