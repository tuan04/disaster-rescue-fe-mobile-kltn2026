import {
  type ActiveMissionParsed,
  clearActiveMission,
  clearSyncedMission,
  getCompletionVersion,
  getActiveMission as getLocalActiveMission,
  isMissionRecentlyCompleted,
  saveActiveMission,
  updateMissionRoute,
  setLegacyMissionTeam,
} from "@/database";
import {
  calculateDistanceMeters,
  decodePolyline,
  findNearbySegment,
} from "@/helpers/route";
import { router, usePathname } from "expo-router";
import {
  assignmentQueryKeys,
  teamQueryKeys,
  useLocalActiveMissionQuery,
  useMyActiveTeamQuery,
} from "@/hooks/queries";
import { getActiveAssignmentByRequestId, getActiveMission as getBackendActiveMission } from "@/services/assignment.service";
import { getMapPointDetail, getRoute } from "@/services/map.service";
import { checkIsOnline } from "@/services/network.service";
import { subscribe } from "@/services/socket";
import type { RootState } from "@/store";
import { useQueryClient } from "@tanstack/react-query";
import { useLocationStatus, useUserCoordinates } from "@/hooks/useLocation";
import { createContext, createElement, useContext, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

const SYNC_THROTTLE_MS = 10000; // Giãn cách tối thiểu 10s giữa các lần tự động sync

// Ngưỡng tính toán tự động tìm lại đường (Automatic Rerouting)
const OFF_ROUTE_MAX_DISTANCE_METERS = 45; // Lệch quá 45 mét so với tim đường
const OFF_ROUTE_CONSECUTIVE_COUNT = 3;
const REROUTE_COOLDOWN_MS = 10000; // Giãn cách tối thiểu 10 giây giữa 2 lần gọi lại API

type MissionState = {
  activeMission: ActiveMissionParsed | null;
  teamId?: string;
  routeCoordinates: number[][] | null;
  isRerouting: boolean;
};

const MissionContext = createContext<MissionState | null>(null);

export function useActiveMission() {
  const value = useContext(MissionContext);
  if (!value) throw new Error("useActiveMission requires ActiveMissionProvider");
  return value;
}

export function ActiveMissionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const coords = useUserCoordinates();
  const { isRealLocation } = useLocationStatus();

  const auth = useSelector((state: RootState) => state.auth);
  const isAuthenticated = auth?.isAuthenticated;
  const canSyncTeam = Boolean(isAuthenticated);
  const { data: myTeam } = useMyActiveTeamQuery({ enabled: canSyncTeam });
  const teamId = canSyncTeam ? myTeam?.id : undefined;
  const currentTeamRef = useRef(teamId);
  currentTeamRef.current = teamId;
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const handledTerminationRef = useRef<string | null>(null);
  const missionScreen = pathname.endsWith("/mission-navigation") || pathname.endsWith("/pending-assignments");
  const lastSync = useRef({ teamId: "", time: 0 });
  const syncing = useRef(new Set<string>());
  const effectiveLat = isRealLocation ? coords?.latitude : undefined;
  const effectiveLng = isRealLocation ? coords?.longitude : undefined;

  const effectiveLocationRef = useRef({ lat: effectiveLat, lng: effectiveLng });
  effectiveLocationRef.current = { lat: effectiveLat, lng: effectiveLng };

  // 1. Luôn ưu tiên đọc dữ liệu cục bộ từ SQLite (Offline-first)
  const { data: activeMission } = useLocalActiveMissionQuery();

  const invalidateActiveMission = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.localActive });
  }, [queryClient]);

  // 2. Logic đồng bộ dữ liệu với Backend máy chủ
  const syncActiveMission = useCallback(async () => {
    if (!isAuthenticated || !teamId) return;

    const now = Date.now();
    if (syncing.current.has(teamId)) return;
    if (lastSync.current.teamId === teamId && now - lastSync.current.time < SYNC_THROTTLE_MS) return;

    syncing.current.add(teamId);

    try {
      // Capture the row before the request so a late empty response cannot clear a new mission.
      const completionVersion = getCompletionVersion();
      const localMission = await getLocalActiveMission();

      if (isMissionRecentlyCompleted(localMission?.id, localMission?.request_id)) {
        await clearActiveMission();
        invalidateActiveMission();
        return;
      }

      const activeAssignment = (await getBackendActiveMission(teamId))?.data;
      if (teamId !== currentTeamRef.current) return;

      if (activeAssignment?.status === "ACCEPTED") {
        if (activeAssignment.campaignTeamId !== teamId) return;
        if (isMissionRecentlyCompleted(activeAssignment.id, activeAssignment.requestId)) {
          return;
        }
        if (localMission?.id === activeAssignment.id && !localMission.campaign_team_id) {
          await setLegacyMissionTeam(localMission.id, teamId);
          invalidateActiveMission();
        } else if (localMission?.id !== activeAssignment.id) {
          const detail = await getMapPointDetail(activeAssignment.requestId);
          if (detail && teamId === currentTeamRef.current) {
            await saveActiveMission({
              id: activeAssignment.id,
              campaignTeamId: activeAssignment.campaignTeamId,
              requestId: activeAssignment.requestId,
              targetLatitude: detail.latitude,
              targetLongitude: detail.longitude,
              address: detail.address,
              reporterPhone: detail.pointType === "SOS" ? detail.detail.reporterPhone : null,
            }, localMission?.id ?? null, completionVersion);
            invalidateActiveMission();
          }
        }
      } else if (activeAssignment === null && localMission) {
        // V1 rows have no team ID. Check their SOS before discarding an offline route.
        const canClear = localMission.campaign_team_id === null
          ? (await getActiveAssignmentByRequestId(localMission.request_id)).data === null
          : localMission.campaign_team_id === teamId;
        if (canClear && currentTeamRef.current === teamId) {
          await clearSyncedMission(localMission);
          invalidateActiveMission();
        }
      }

      lastSync.current = { teamId, time: Date.now() };
    } catch (err) {
      console.warn("[useActiveMission] Lỗi khi đồng bộ ca cứu hộ từ backend:", err);
    } finally {
      syncing.current.delete(teamId);
    }
  }, [isAuthenticated, teamId, invalidateActiveMission]);

  // 3. Tự động kích hoạt đồng bộ nền khi hook được mount
  useEffect(() => {
    void syncActiveMission();
  }, [missionScreen, syncActiveMission]);

  // 4. Lắng nghe realtime trạng thái SOS đang cứu hộ (vd: người dân báo SAFE, hủy hoặc hoàn thành)
  useEffect(() => {
    const activeMissionId = activeMission?.id;
    const activeRequestId = activeMission?.request_id;
    if (!isAuthenticated || !activeMissionId || !activeRequestId) return;

    const unsubscribe = subscribe(
      `/topic/rescue-requests/${activeRequestId}/status`,
      async (event: any) => {
        if (!event || typeof event !== "object") return;
        if (event.assignmentId && event.assignmentId !== activeMissionId) return;

        const status =
          typeof event.status === "string" ? event.status.toUpperCase() : "";
        const isSafe =
          status === "SAFE" ||
          (typeof event.reason === "string" &&
            event.reason.toLowerCase().includes("an toàn"));
        const isCompleted =
          status === "COMPLETED" || Boolean(event.completedAt);
        const isTerminated =
          isSafe ||
          isCompleted ||
          status === "CANCELED" ||
          Boolean(event.canceledAt);

        if (!isTerminated) return;
        if (handledTerminationRef.current === activeMissionId) return;
        handledTerminationRef.current = activeMissionId;

        await clearActiveMission();
        invalidateActiveMission();
        queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });

        Toast.show({
          type: "info",
          text1: isSafe
            ? "Người dân đã xác nhận an toàn"
            : isCompleted
              ? "Nhiệm vụ cứu hộ đã hoàn thành"
              : "Nhiệm vụ cứu hộ đã bị hủy",
          text2:
            typeof event.reason === "string" && event.reason.trim().length > 0
              ? event.reason
              : "Hệ thống đã tự động đóng lộ trình dẫn đường.",
          visibilityTime: 5000,
        });

        if (pathnameRef.current.endsWith("/mission-navigation")) {
          router.replace("/(app)/map");
        }
      },
    );

    return unsubscribe;
  }, [
    isAuthenticated,
    activeMission?.id,
    activeMission?.request_id,
    invalidateActiveMission,
    queryClient,
  ]);

  const points = activeMission?.route?.routes?.[0]?.overview_polyline?.points;
  const routeCoordinates = useMemo(() => points ? decodePolyline(points) : null, [points]);

  // 5. Logic tự động tìm lại đường khi xe đi chệch lộ trình (Off-Route Automatic Rerouting)
  const missionId = activeMission?.id;
  const [reroutingId, setReroutingId] = useState<string | null>(null);
  const offRouteCountRef = useRef(0);
  const lastSegment = useRef(0);
  const lastAttempt = useRef({ id: "", time: 0 });
  const inFlight = useRef<string | null>(null);
  useEffect(() => {
    offRouteCountRef.current = 0;
    lastSegment.current = 0;
  }, [missionId, routeCoordinates]);

  const triggerReroute = useCallback(async () => {
    const loc = effectiveLocationRef.current;
    if (!activeMission || loc.lat == null || loc.lng == null) return;
    const { id, request_id, updated_at } = activeMission;
    const now = Date.now();
    if (inFlight.current === id ||
        (lastAttempt.current.id === id && now - lastAttempt.current.time < REROUTE_COOLDOWN_MS)) return;
    if (!(await checkIsOnline())) {
      lastAttempt.current = { id, time: now };
      return;
    }
    inFlight.current = id;
    lastAttempt.current = { id, time: now };
    setReroutingId(id);
    try {
      const route = await getRoute(loc.lat, loc.lng, request_id);
      if (route?.routes?.length && await updateMissionRoute(id, updated_at, route)) {
        invalidateActiveMission();
      }
    } catch (error) {
      console.warn("[useActiveMission] Lỗi khi tính lại lộ trình:", error);
    } finally {
      if (inFlight.current === id) {
        inFlight.current = null;
        setReroutingId(null);
      }
    }
  }, [activeMission, invalidateActiveMission]);

  // Lắng nghe vị trí xe so với vạch đường để phát hiện đi chệch hướng
  useEffect(() => {
    if (
      !activeMission ||
      (teamId && activeMission.campaign_team_id && activeMission.campaign_team_id !== teamId) ||
      effectiveLat == null ||
      effectiveLng == null ||
      inFlight.current === activeMission.id
    ) {
      return;
    }

    // A restored or offline mission may get its first usable GPS fix after sync.
    if (!routeCoordinates?.length || !activeMission.route?.routes?.[0]?.legs?.length) {
      void triggerReroute();
      return;
    }
    if (routeCoordinates.length < 2) return;

    const targetLat = activeMission.target_latitude;
    const targetLng = activeMission.target_longitude;
    const distToTarget =
      typeof targetLat === "number" && typeof targetLng === "number"
        ? calculateDistanceMeters(
            effectiveLat,
            effectiveLng,
            targetLat,
            targetLng,
          )
        : Infinity;

    // Chỉ bỏ qua tự động tính lại đường nếu xe đã đến sát điểm đích của nạn nhân (<= 40m)
    if (distToTarget <= 40) {
      offRouteCountRef.current = 0;
      return;
    }

    const segment = findNearbySegment(effectiveLat, effectiveLng, routeCoordinates, OFF_ROUTE_MAX_DISTANCE_METERS, lastSegment.current);
    if (segment < 0) {
      offRouteCountRef.current += 1;
      if (offRouteCountRef.current >= OFF_ROUTE_CONSECUTIVE_COUNT) {
        offRouteCountRef.current = 0;
        void triggerReroute();
      }
    } else {
      lastSegment.current = segment;
      offRouteCountRef.current = 0;
    }
  }, [
    activeMission,
    teamId,
    routeCoordinates,
    effectiveLat,
    effectiveLng,
    triggerReroute,
  ]);

  const value = useMemo(() => ({
    activeMission: activeMission ?? null, teamId, routeCoordinates,
    isRerouting: Boolean(missionId && reroutingId === missionId),
  }), [activeMission, teamId, routeCoordinates, missionId, reroutingId]);

  return createElement(MissionContext.Provider, { value }, children);
}
