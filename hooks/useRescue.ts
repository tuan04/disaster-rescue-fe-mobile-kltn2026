import {
  clearActiveMission,
  removeCompletedMission,
  markMissionCompleted,
  type ActiveMissionParsed,
  getActiveMission,
  saveActiveMission,
} from "@/database";
import { assignmentQueryKeys, teamQueryKeys, useLocalActiveMissionQuery, useMyActiveTeamQuery } from "@/hooks/queries";
import {
  acceptRescueRequest,
  cancelAssignment,
  completeAssignment,
} from "@/services/assignment.service";
import { getRoute } from "@/services/map.service";
import { store, type RootState } from "@/store";
import type { MapPointDetailRes } from "@/types/map";
import type { TeamResponse } from "@/types/rescueTeam";
import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { Alert, Linking } from "react-native";
import Toast from "react-native-toast-message";
import { useLocation } from "@/hooks/useLocation";
import { useSelector } from "react-redux";

export interface UseRescueProps {
  isRealLocation?: boolean;
  permissionDenied?: boolean;
  refreshLocation?: () => Promise<boolean>;
  currentLat?: number;
  currentLng?: number;
  detailSheetRef?: React.RefObject<BottomSheetModal | null>;
}

export function useRescue(props: UseRescueProps = {}) {
  const sharedLoc = useLocation();

  const isRealLocation = props.isRealLocation ?? sharedLoc.isRealLocation;
  const permissionDenied = props.permissionDenied ?? sharedLoc.permissionDenied;
  const refreshLocation = props.refreshLocation ?? sharedLoc.refresh;
  const currentLat =
    props.currentLat ??
    (sharedLoc.isRealLocation ? sharedLoc.coords.latitude : 0);
  const currentLng =
    props.currentLng ??
    (sharedLoc.isRealLocation ? sharedLoc.coords.longitude : 0);
  const detailSheetRef = props.detailSheetRef;

  const queryClient = useQueryClient();
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth?.user);
  const isAuthenticated = useSelector((state: RootState) => state.auth?.isAuthenticated);
  const canQueryTeam = Boolean(isAuthenticated);
  const { data: myTeam } = useMyActiveTeamQuery({ enabled: canQueryTeam });
  const { data: activeMission } = useLocalActiveMissionQuery();

  const acceptRescueMutation = useMutation({
    mutationFn: ({
      requestId,
      leaderId,
    }: {
      requestId: string;
      pointId: string;
      leaderId: string;
      detail: MapPointDetailRes;
    }) => {
      return acceptRescueRequest(requestId, leaderId);
    },
    onSuccess: async (res, { requestId, pointId, leaderId, detail }) => {
      const cachedTeam = queryClient.getQueryData<TeamResponse | null>(teamQueryKeys.myActiveTeam);
      if (cachedTeam?.id !== res.data.campaignTeamId) {
        queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      }
      Toast.show({
        type: "success",
        text1: "Thành công",
        text2: "Đã tiếp nhận ca cứu hộ thành công!",
      });
      queryClient.invalidateQueries({ queryKey: ["mapPoints"] });
      queryClient.invalidateQueries({ queryKey: ["mapPointDetail", pointId] });
      detailSheetRef?.current?.dismiss();

      // Đọc tọa độ GPS mới nhất trực tiếp từ store để tránh stale closure sau refreshLocation()
      const latestLoc = store.getState().location;
      const routeLat =
        latestLoc.isRealLocation && latestLoc.coords?.latitude
          ? latestLoc.coords.latitude
          : currentLat;
      const routeLng =
        latestLoc.isRealLocation && latestLoc.coords?.longitude
          ? latestLoc.coords.longitude
          : currentLng;

      let routeData = null;
      if (routeLat && routeLng) {
        try {
          routeData = await getRoute(routeLat, routeLng, requestId);
        } catch (routeErr) {
          console.warn("[useRescue] Lỗi tính lộ trình:", routeErr);
        }
      }

      // Lưu trạng thái và tuyến đường vào SQLite + cập nhật ngay React Query cache trước khi mở màn hình dẫn đường
      try {
        const savedMission = await saveActiveMission({
          id: res?.data?.id,
          campaignTeamId: res.data.campaignTeamId,
          requestId,
          targetLatitude: detail.latitude,
          targetLongitude: detail.longitude,
          address: detail.address,
          reporterPhone:
            detail.pointType === "SOS" ? detail.detail.reporterPhone : null,
          routeData,
        });
        if (savedMission) {
          queryClient.setQueryData<ActiveMissionParsed | null>(
            assignmentQueryKeys.localActive,
            savedMission,
          );
        }
        await queryClient.invalidateQueries({
          queryKey: assignmentQueryKeys.localActive,
        });
      } catch (e) {
        console.warn("[useRescue] Lỗi khi lưu SQLite active mission:", e);
      }

      // Tự động chuyển hướng sang màn hình dẫn đường chuyên dụng
      router.push("/(pages)/mission-navigation");
    },
    onError: (error: any) => {
      console.log(error);
      Toast.show({
        type: "error",
        text1: "Lỗi tiếp nhận",
        text2:
          error?.message ||
          "Không thể tiếp nhận ca cứu hộ. Vui lòng thử lại sau.",
      });
    },
  });

  const handleRescue = useCallback(
    async (detail: MapPointDetailRes) => {
      if (detail.pointType !== "SOS") return;

      if (!myTeam || myTeam.leaderId !== user?.id || myTeam.approvalStatus !== "APPROVED") {
        Toast.show({
          type: "warning",
          text1: "Không có quyền tiếp nhận",
          text2: "Chỉ Đội trưởng của đội cứu hộ đã được duyệt mới có thể nhận nhiệm vụ.",
        });
        return;
      }

      if (myTeam.status === "OFFLINE") {
        Alert.alert(
          "Đội đang nghỉ ngơi",
          "Đội của bạn đang ở trạng thái Nghỉ ngơi. Vui lòng chuyển sang trạng thái Hoạt động trong mục Quản lý đội cứu hộ trước khi nhận nhiệm vụ.",
        );
        return;
      }

      if (activeMission) {
        Alert.alert(
          "Đội đang trong ca cứu hộ",
          "Đội của bạn hiện đang thực hiện một ca cứu hộ khác. Bạn cần hoàn thành hoặc hủy ca hiện tại trước khi tiếp nhận ca mới.",
          [
            { text: "Đóng", style: "cancel" },
            {
              text: "Xem ca hiện tại",
              onPress: () => router.push("/(pages)/mission-navigation"),
            },
          ],
        );
        return;
      }

      const gpsEnabled = await Location.hasServicesEnabledAsync().catch(() => false);
      let success = gpsEnabled && isRealLocation;
      if (gpsEnabled && !success && refreshLocation) {
        success = await refreshLocation();
      }

      if (!gpsEnabled || !success || permissionDenied) {
        Alert.alert(
          "Yêu cầu bật GPS",
          "Đội trưởng bắt buộc phải bật GPS và cấp quyền vị trí để nhận nhiệm vụ cứu hộ và tính lộ trình an toàn.",
          [
            { text: "Đóng", style: "cancel" },
            {
              text: "Mở cài đặt",
              onPress: () => void Linking.openSettings(),
            },
          ],
        );
        return;
      }

      Alert.alert(
        "Xác nhận nhận cứu hộ",
        "Bạn có chắc chắn muốn nhận ca cứu hộ này không?",
        [
          { text: "Hủy", style: "cancel" },
          {
            text: "Nhận ca",
            style: "destructive",
            onPress: () =>
              acceptRescueMutation.mutate({
                requestId: detail.detail.id,
                pointId: detail.id,
                leaderId: user?.id || "",
                detail,
              }),
          },
        ],
      );
    },
    [
      acceptRescueMutation,
      activeMission,
      myTeam,
      router,
      user?.id,
      isRealLocation,
      permissionDenied,
      refreshLocation,
    ],
  );

  // Hủy ca cứu hộ
  const handleCancelMission = useCallback(
    (onBeforeLeave?: (() => Promise<void> | void) | unknown) => {
      Alert.alert(
        "Xác nhận hủy dẫn đường",
        "Bạn có chắc chắn muốn hủy ca cứu hộ này và quay về bản đồ không?",
        [
          { text: "Không", style: "cancel" },
          {
            text: "Đồng ý hủy",
            style: "destructive",
            onPress: async () => {
              const queryKey = assignmentQueryKeys.localActive;
              const currentCache = queryClient.getQueryData<ActiveMissionParsed | null>(queryKey);
              if (currentCache?.id) markMissionCompleted(currentCache.id, currentCache.request_id);

              await queryClient.cancelQueries({ queryKey, exact: true });
              queryClient.setQueryData<ActiveMissionParsed | null>(queryKey, null);

              try {
                await clearActiveMission();
              } catch (err) {
                console.warn("[useRescue] Lỗi xóa ca cứu hộ:", err);
              }

              if (typeof onBeforeLeave === "function") {
                await onBeforeLeave();
              }
              queryClient.invalidateQueries({
                queryKey: assignmentQueryKeys.localActive,
                refetchType: "none",
              });
              Toast.show({
                type: "info",
                text1: "Đã hủy ca cứu hộ",
                text2: "Đã kết thúc lộ trình dẫn đường.",
              });
              router.replace("/(app)/map");
            },
          },
        ],
      );
    },
    [queryClient, router],
  );

  const completeRescueMutation = useMutation({
    mutationFn: ({
      assignmentId,
    }: {
      assignmentId: string;
      onBeforeLeave?: () => Promise<void> | void;
    }) => completeAssignment(assignmentId),
    onSuccess: async (_, { assignmentId, onBeforeLeave }) => {
      const queryKey = assignmentQueryKeys.localActive;
      const currentCache = queryClient.getQueryData<ActiveMissionParsed | null>(queryKey);

      // Đánh dấu ca đã hoàn thành để sync ngầm không bao giờ hồi sinh
      markMissionCompleted(assignmentId, currentCache?.request_id);

      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData<ActiveMissionParsed | null>(queryKey, null);

      try {
        await removeCompletedMission(assignmentId, currentCache?.request_id);
        await clearActiveMission();
      } catch (err) {
        console.warn("[useRescue] Lỗi dọn dẹp active mission:", err);
      }

      if (typeof onBeforeLeave === "function") {
        try {
          await onBeforeLeave();
        } catch (e) {
          console.warn("[useRescue] Lỗi onBeforeLeave:", e);
        }
      }

      queryClient.invalidateQueries({
        queryKey: assignmentQueryKeys.localActive,
        refetchType: "none",
      });
      queryClient.invalidateQueries({
        queryKey: ["mapPoints"],
      });
      queryClient.invalidateQueries({
        queryKey: ["mapPointDetail"],
      });

      Toast.show({
        type: "success",
        text1: "Đã hoàn thành ca cứu hộ",
      });

      router.replace("/(app)/map");
    },
    onError: (error: any) => {
      Toast.show({
        type: "error",
        text1: "Lỗi hoàn thành",
        text2:
          error?.message ||
          "Không thể hoàn thành ca cứu hộ. Vui lòng thử lại sau.",
      });
    },
  });

  // Hoàn thành ca cứu hộ
  const handleCompleteMission = useCallback(
    (
      assignmentIdOrFn?: string | ((...args: any[]) => any) | unknown,
      maybeOnBeforeLeave?: (() => Promise<void> | void) | unknown,
      distanceMeters?: number,
    ) => {
      let customAssignmentId: string | undefined;
      let onBeforeLeave: (() => Promise<void> | void) | undefined;

      if (typeof assignmentIdOrFn === "string") {
        customAssignmentId = assignmentIdOrFn;
        if (typeof maybeOnBeforeLeave === "function") {
          onBeforeLeave = maybeOnBeforeLeave as () => Promise<void> | void;
        }
      } else if (typeof assignmentIdOrFn === "function") {
        onBeforeLeave = assignmentIdOrFn as () => Promise<void> | void;
      }

      const isBufferZone =
        typeof distanceMeters === "number" &&
        Number.isFinite(distanceMeters) &&
        distanceMeters > 100;

      Alert.alert(
        isBufferZone ? "Xác nhận hoàn thành ở khoảng cách xa" : "Hoàn thành ca cứu hộ",
        isBufferZone
          ? `Đội hiện còn cách tọa độ người bị nạn khoảng ${Math.round(distanceMeters)} m. Bạn có chắc chắn đã tiếp cận nạn nhân và hoàn thành cứu hộ chưa?`
          : "Xác nhận đội cứu hộ đã tiếp cận và hoàn thành nhiệm vụ này?",
        [
          { text: "Chưa", style: "cancel" },
          {
            text: "Xác nhận hoàn thành",
            style: "default",
            onPress: async () => {
              let targetId = customAssignmentId;
              if (!targetId) {
                const localMission = await getActiveMission();
                targetId = localMission?.id;
              }

              if (!targetId) {
                Toast.show({
                  type: "error",
                  text1: "Lỗi",
                  text2: "Không tìm thấy thông tin ca cứu hộ để hoàn thành.",
                });
                return;
              }

              completeRescueMutation.mutate({
                assignmentId: targetId,
                onBeforeLeave,
              });
            },
          },
        ],
      );
    },
    [completeRescueMutation],
  );

  const cancelRescueMutation = useMutation({
    mutationFn: ({
      assignmentId,
      reason,
    }: {
      assignmentId: string;
      reason: string;
      onBeforeLeave?: () => Promise<void> | void;
    }) => cancelAssignment(assignmentId, reason),
    onSuccess: async (_, { assignmentId, onBeforeLeave }) => {
      const queryKey = assignmentQueryKeys.localActive;
      const currentCache = queryClient.getQueryData<ActiveMissionParsed | null>(queryKey);

      // Đánh dấu ca đã hủy để sync ngầm không hồi sinh lại
      markMissionCompleted(assignmentId, currentCache?.request_id);

      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData<ActiveMissionParsed | null>(queryKey, null);

      try {
        await removeCompletedMission(assignmentId, currentCache?.request_id);
        await clearActiveMission();
      } catch (err) {
        console.warn("[useRescue] Lỗi dọn dẹp active mission:", err);
      }

      if (typeof onBeforeLeave === "function") {
        try {
          await onBeforeLeave();
        } catch (e) {
          console.warn("[useRescue] Lỗi onBeforeLeave:", e);
        }
      }

      queryClient.invalidateQueries({
        queryKey: assignmentQueryKeys.localActive,
        refetchType: "none",
      });
      queryClient.invalidateQueries({
        queryKey: ["mapPoints"],
      });
      queryClient.invalidateQueries({
        queryKey: ["mapPointDetail"],
      });

      Toast.show({
        type: "info",
        text1: "Đã hủy ca cứu hộ",
        text2: "Ca cứu hộ đã được đưa về danh sách chờ.",
      });

      router.replace("/(app)/map");
    },
    onError: (error: any) => {
      Toast.show({
        type: "error",
        text1: "Lỗi hủy ca cứu hộ",
        text2:
          error?.response?.data?.message ||
          error?.message ||
          "Không thể hủy ca cứu hộ lúc này.",
      });
    },
  });

  return {
    handleRescue,
    handleCancelMission,
    handleCompleteMission,
    acceptRescueMutation,
    completeRescueMutation,
    cancelRescueMutation,
    isAccepting: acceptRescueMutation.isPending,
    isCompleting: completeRescueMutation.isPending,
    isCanceling: cancelRescueMutation.isPending,
  };
}
