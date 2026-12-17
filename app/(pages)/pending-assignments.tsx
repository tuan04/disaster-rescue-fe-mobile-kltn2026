import AppModal from "@/components/common/AppModal";
import Button from "@/components/common/Button";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import PendingAssignmentCard from "@/components/pending-assignment/PendingAssignmentCard";
import { PendingAssignmentDetailBottomSheet } from "@/components/pending-assignment/PendingAssignmentDetailBottomSheet";
import RejectAssignmentModal from "@/components/pending-assignment/RejectAssignmentModal";
import { useAppTheme } from "@/constants/theme";
import { saveActiveMission } from "@/database";
import { makePhoneCall } from "@/helpers/phone";
import { calculateDistanceKm } from "@/helpers/route";
import { useActiveMission } from "@/hooks/useActiveMission";
import { assignmentQueryKeys, useMyActiveTeamQuery } from "@/hooks/queries";
import { useLocation } from "@/hooks/useLocation";
import * as Location from "expo-location";
import {
  acceptAssignedRescue,
  getPendingAssignmentsByTeamId,
  rejectAssignedRescue,
} from "@/services/assignment.service";
import { getRoute } from "@/services/map.service";
import { store, type RootState } from "@/store";
import type { EmergencyLevel, MapPointDetailRes } from "@/types/map";
import { Ionicons } from "@expo/vector-icons";
import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

type FilterLevel = EmergencyLevel | "ALL";

export default function PendingAssignmentsScreen() {
  const theme = useAppTheme();
  const params = useLocalSearchParams<{ requestId?: string }>();
  const autoOpenedRequestIdRef = useRef<string | null>(null);
  const {
    coords,
    isRealLocation,
    permissionDenied,
    refresh: refreshLocation,
  } = useLocation();
  const { activeMission, teamId } = useActiveMission();

  const auth = useSelector((state: RootState) => state.auth);
  const { data: myTeam } = useMyActiveTeamQuery({
    enabled: Boolean(auth?.isAuthenticated),
  });
  const isTeamLeader = Boolean(
    auth?.user?.id &&
    myTeam &&
    myTeam.leaderId === auth.user.id &&
    myTeam.approvalStatus === "APPROVED" &&
    myTeam.status !== "DISBANDED",
  );

  const [levelFilter, setLevelFilter] = useState<FilterLevel>("ALL");
  const [selectedItem, setSelectedItem] = useState<MapPointDetailRes | null>(
    null,
  );
  const [rescueModal, setRescueModal] = useState<{
    title: string;
    description: string;
    confirmText?: string;
    onConfirm?: () => void;
  } | null>(null);

  const detailSheetRef = useRef<BottomSheetModal>(null);

  // Gọi API lấy danh sách nhiệm vụ được phân công cho đội
  const {
    data: assignments = [],
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<MapPointDetailRes[]>({
    queryKey: ["pendingAssignments", teamId],
    queryFn: () => getPendingAssignmentsByTeamId(teamId!),
    enabled: !!teamId,
    staleTime: 1000 * 30, // 30s
  });

  // Tự động làm mới dữ liệu khi người dùng focus vào màn hình
  useFocusEffect(
    useCallback(() => {
      if (teamId) {
        refetch();
      }
    }, [teamId, refetch]),
  );

  // Tính khoảng cách GPS và lọc danh sách
  const filteredAssignments = useMemo(() => {
    return assignments
      .map((pt) => {
        const distanceKm =
          isRealLocation && coords && pt.latitude && pt.longitude
            ? calculateDistanceKm(
              coords.latitude,
              coords.longitude,
              pt.latitude,
              pt.longitude,
            )
            : undefined;
        return { ...pt, distanceKm };
      })
      .filter((pt) => {
        const emergencyLevel =
          pt.pointType === "SOS" ? pt.detail.emergencyLevel : "MEDIUM";
        // Lọc theo mức độ khẩn cấp
        if (levelFilter !== "ALL" && emergencyLevel !== levelFilter) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const levelA = a.pointType === "SOS" ? a.detail.emergencyLevel : "LOW";
        const levelB = b.pointType === "SOS" ? b.detail.emergencyLevel : "LOW";

        // Ưu tiên HIGH trước
        if (levelA === "HIGH" && levelB !== "HIGH") return -1;
        if (levelB === "HIGH" && levelA !== "HIGH") return 1;

        // Sau đó sắp xếp theo khoảng cách gần nhất
        if (a.distanceKm !== undefined && b.distanceKm !== undefined) {
          return a.distanceKm - b.distanceKm;
        }
        return 0;
      });
  }, [isRealLocation,assignments, coords, levelFilter]);

  const handleOpenDetail = useCallback((item: MapPointDetailRes) => {
    setSelectedItem(item);
    detailSheetRef.current?.present();
  }, []);

  const handleCallPhone = useCallback((phone?: string) => {
    makePhoneCall(phone);
  }, []);

  const queryClient = useQueryClient();
  const [rejectingItem, setRejectingItem] = useState<MapPointDetailRes | null>(
    null,
  );

  // Mutation gọi API từ chối nhận nhiệm vụ
  const rejectMutation = useMutation({
    mutationFn: async ({
      teamId,
      requestId,
      reason,
    }: {
      teamId: string;
      requestId: string;
      reason?: string;
    }) => {
      await rejectAssignedRescue(teamId, requestId, reason);
    },
    onSuccess: () => {
      Toast.show({
        type: "success",
        text1: "Đã từ chối nhiệm vụ",
        text2: "Nhiệm vụ đã được gỡ khỏi danh sách chờ của đội",
      });
      setRejectingItem(null);
      detailSheetRef.current?.dismiss();
      queryClient.invalidateQueries({
        queryKey: ["pendingAssignments", teamId],
      });
    },
    onError: (error: any) => {
      const errorMsg =
        error?.message ||
        error?.response?.data?.message ||
        "Không thể từ chối nhiệm vụ. Vui lòng thử lại!";
      Toast.show({
        type: "error",
        text1: "Từ chối thất bại",
        text2: errorMsg,
      });
    },
  });

  const [rescuingItemId, setRescuingItemId] = useState<string | null>(null);

  // Mutation gọi API tiếp nhận nhiệm vụ cứu hộ
  const acceptMutation = useMutation({
    mutationFn: async (item: MapPointDetailRes) => {
      if (!teamId) {
        throw new Error("Không tìm thấy thông tin đội cứu hộ của bạn");
      }
      const { data: assignment } = await acceptAssignedRescue(teamId, item.id);
      return { item, assignment };
    },
    onSuccess: async ({ item, assignment }) => {
      Toast.show({
        type: "success",
        text1: "Tiếp nhận thành công!",
        text2: "Đã tiếp nhận ca cứu hộ. Đang mở dẫn đường...",
      });

      detailSheetRef.current?.dismiss();

      // Làm mới danh sách nhiệm vụ chờ và bản đồ
      queryClient.invalidateQueries({
        queryKey: ["pendingAssignments", teamId],
      });
      queryClient.invalidateQueries({
        queryKey: ["mapPoints"],
      });

      // Đọc tọa độ GPS mới nhất trực tiếp từ store (tránh stale closure sau refreshLocation)
      const latestLoc = store.getState().location;
      const routeLat =
        latestLoc.isRealLocation && latestLoc.coords?.latitude
          ? latestLoc.coords.latitude
          : isRealLocation
            ? coords?.latitude
            : 0;
      const routeLng =
        latestLoc.isRealLocation && latestLoc.coords?.longitude
          ? latestLoc.coords.longitude
          : isRealLocation
            ? coords?.longitude
            : 0;

      // Tính lộ trình dẫn đường đến hiện trường (chỉ dùng tọa độ GPS thật)
      let routeData = null;
      if (routeLat && routeLng) {
        try {
          routeData = await getRoute(routeLat, routeLng, assignment.requestId);
        } catch (routeErr) {
          console.warn("[pending-assignments] Lỗi tính lộ trình:", routeErr);
        }
      }

      // Lưu ca cứu hộ vào SQLite + cập nhật ngay React Query cache trước khi chuyển màn hình
      try {
        const savedMission = await saveActiveMission({
          id: assignment.id,
          requestId: assignment.requestId,
          campaignTeamId: assignment.campaignTeamId,
          targetLatitude: item.latitude,
          targetLongitude: item.longitude,
          address: item.address,
          reporterPhone:
            item.pointType === "SOS" ? item.detail.reporterPhone : null,
          routeData,
        });
        if (savedMission) {
          queryClient.setQueryData(assignmentQueryKeys.localActive, savedMission);
        }
        await queryClient.invalidateQueries({
          queryKey: assignmentQueryKeys.localActive,
        });
      } catch (e) {
        console.warn("[pending-assignments] Lỗi lưu SQLite active mission:", e);
      }

      setRescuingItemId(null);
      // Chuyển hướng ngay sang màn hình dẫn đường chuyên dụng
      router.push("/(pages)/mission-navigation");
    },
    onError: (error: any) => {
      setRescuingItemId(null);
      const errorMsg =
        error?.message ||
        error?.response?.data?.message ||
        "Không thể tiếp nhận ca cứu hộ. Vui lòng thử lại!";
      Toast.show({
        type: "error",
        text1: "Tiếp nhận thất bại",
        text2: errorMsg,
      });
      // Làm mới lại danh sách phòng trường hợp ca này đã có đội khác tiếp nhận
      queryClient.invalidateQueries({
        queryKey: ["pendingAssignments", teamId],
      });
    },
  });

  const handleRescue = useCallback(
    async (item: MapPointDetailRes) => {
      if (acceptMutation.isPending) return;

      if (!isTeamLeader) {
        Toast.show({
          type: "warning",
          text1: "Không có quyền tiếp nhận",
          text2: "Chỉ Đội trưởng của đội đã được duyệt mới có thể nhận nhiệm vụ.",
        });
        return;
      }

      if (myTeam?.status === "OFFLINE") {
        setRescueModal({
          title: "Đội đang nghỉ ngơi",
          description:
            "Đội của bạn đang ở trạng thái Nghỉ ngơi. Vui lòng chuyển sang trạng thái Hoạt động trước khi tiếp nhận nhiệm vụ.",
        });
        return;
      }

      // 1. Kiểm tra nếu đội đang có ca cứu hộ hoạt động dở
      if (activeMission) {
        setRescueModal({
          title: "Đội đang trong ca cứu hộ",
          description:
            "Đội của bạn hiện đang thực hiện một ca cứu hộ khác. Bạn cần hoàn thành hoặc hủy ca hiện tại trước khi tiếp nhận ca mới.",
          confirmText: "Xem ca hiện tại",
          onConfirm: () => router.push("/(pages)/mission-navigation"),
        });
        return;
      }

      // 2. Bắt buộc phải bật GPS và có tọa độ thật của thiết bị
      const gpsEnabled = await Location.hasServicesEnabledAsync().catch(() => false);
      let hasGps = gpsEnabled && isRealLocation;
      if (gpsEnabled && !hasGps && refreshLocation) {
        hasGps = await refreshLocation();
      }
      if (!gpsEnabled || !hasGps || permissionDenied) {
        setRescueModal({
          title: "Yêu cầu bật GPS",
          description:
            "Đội trưởng bắt buộc phải bật GPS và cấp quyền vị trí để nhận nhiệm vụ cứu hộ và tính lộ trình an toàn.",
          confirmText: "Mở cài đặt",
          onConfirm: () => void Linking.openSettings(),
        });
        return;
      }

      // 3. Xác nhận nhận cứu hộ
      const locationText =
        item.address ||
        `Tọa độ (${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)})`;

      setRescueModal({
        title: "Xác nhận nhận cứu hộ",
        description: `Bạn có chắc chắn đội sẽ tiếp nhận thực hiện ca cứu hộ này?\n\nĐịa điểm: ${locationText}`,
        confirmText: "Tiếp nhận ngay",
        onConfirm: () => {
          setRescuingItemId(item.id);
          acceptMutation.mutate(item);
        },
      });
    },
    [
      activeMission,
      acceptMutation,
      isRealLocation,
      isTeamLeader,
      myTeam?.status,
      permissionDenied,
      refreshLocation,
    ],
  );

  const handleReject = useCallback(
    (item: MapPointDetailRes) => {
      if (!isTeamLeader) {
        Toast.show({
          type: "warning",
          text1: "Không có quyền từ chối",
          text2: "Chỉ Đội trưởng mới có thể từ chối nhiệm vụ được phân công.",
        });
        return;
      }
      setRejectingItem(item);
    },
    [isTeamLeader],
  );

  const handleConfirmReject = useCallback(
    (reason?: string) => {
      if (!teamId || !rejectingItem) return;
      rejectMutation.mutate({
        teamId,
        requestId: rejectingItem.id,
        reason,
      });
    },
    [teamId, rejectingItem, rejectMutation],
  );

  const handleCancelRejectModal = useCallback(() => {
    if (rejectMutation.isPending) return;
    setRejectingItem(null);
  }, [rejectMutation.isPending]);


  return (
    <ScreenContainer
      scrollable={false}
      className="flex-1 bg-background"
      header={
        <Header
          title="Nhiệm vụ được gán"
          subtitle={
            teamId
              ? `${filteredAssignments.length} nhiệm vụ chờ tiếp nhận`
              : "Chưa liên kết đội"
          }
          right={
            <Pressable
              onPress={() => router.push("/(app)/map")}
              className="flex-row items-center rounded-xl bg-white/20 px-3 py-2 border border-white/30 active:opacity-70"
            >
              <Ionicons name="map-outline" size={18} color="#ffffff" />
              <Text className="ml-1.5 text-xs font-semibold text-white">
                Bản đồ
              </Text>
            </Pressable>
          }
        />
      }
    >
      {/* 1. Nếu chưa đăng nhập hoặc chưa tham gia đội cứu hộ */}
      {!teamId || !auth.isAuthenticated ? (
        <View className="flex-1 items-center justify-center p-6">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-amber-500/10 mb-4">
            <Ionicons
              name={!auth.isAuthenticated ? "lock-closed-outline" : "people-outline"}
              size={42}
              color={theme.colors.warning}
            />
          </View>
          <Text className="text-lg font-bold text-text text-center">
            {!auth.isAuthenticated
              ? "Yêu cầu đăng nhập"
              : "Chưa có thông tin đội cứu hộ"}
          </Text>
          <Text className="mt-2 text-center text-xs text-text-muted leading-5 px-4">
            {!auth.isAuthenticated
              ? "Danh sách nhiệm vụ nội bộ chỉ dành cho thành viên của đội cứu hộ đã đăng nhập vào hệ thống."
              : "Tài khoản của bạn hiện chưa được phân vào đội cứu hộ nào hoặc chưa kích hoạt vai trò cứu hộ viên để nhận nhiệm vụ phân công."}
          </Text>
          <Pressable
            onPress={() =>
              !auth.isAuthenticated
                ? router.push("/(auth)/login")
                : router.push("/(app)/setting")
            }
            className="mt-6 flex-row items-center rounded-xl bg-primary px-5 py-3 active:opacity-85"
          >
            <Ionicons
              name={!auth.isAuthenticated ? "log-in-outline" : "settings-outline"}
              size={18}
              color="#ffffff"
            />
            <Text className="ml-2 text-xs font-bold text-white">
              {!auth.isAuthenticated ? "Đăng nhập ngay" : "Xem cài đặt tài khoản"}
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* 2. Bộ lọc mức độ khẩn cấp */}
          <View className="mb-3">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingRight: 8 }}
            >
              <Pressable
                onPress={() => setLevelFilter("ALL")}
                className={`rounded-full px-3.5 py-1.5 ${levelFilter === "ALL" ? "bg-primary" : "bg-surface"
                  }`}
              >
                <Text
                  numberOfLines={1}
                  className={`text-xs font-medium ${levelFilter === "ALL"
                    ? "text-white font-semibold"
                    : "text-text-muted"
                    }`}
                >
                  Tất cả ({assignments.length})
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setLevelFilter("HIGH")}
                className={`rounded-full px-3.5 py-1.5 ${levelFilter === "HIGH" ? "bg-danger" : "bg-surface"
                  }`}
              >
                <Text
                  numberOfLines={1}
                  className={`text-xs font-medium ${levelFilter === "HIGH"
                    ? "text-white font-semibold"
                    : "text-text-muted"
                    }`}
                >
                  Khẩn cấp cao
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setLevelFilter("MEDIUM")}
                className={`rounded-full px-3.5 py-1.5 ${levelFilter === "MEDIUM" ? "bg-warning" : "bg-surface"
                  }`}
              >
                <Text
                  numberOfLines={1}
                  className={`text-xs font-medium ${levelFilter === "MEDIUM"
                    ? "text-white font-semibold"
                    : "text-text-muted"
                    }`}
                >
                  Trung bình
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setLevelFilter("LOW")}
                className={`rounded-full px-3.5 py-1.5 ${levelFilter === "LOW" ? "bg-success" : "bg-surface"
                  }`}
              >
                <Text
                  numberOfLines={1}
                  className={`text-xs font-medium ${levelFilter === "LOW"
                    ? "text-white font-semibold"
                    : "text-text-muted"
                    }`}
                >
                  Thấp
                </Text>
              </Pressable>
            </ScrollView>
          </View>

          {/* 4. Danh sách nhiệm vụ */}
          {isLoading ? (
            <View className="flex-1 items-center justify-center py-10">
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text className="mt-3 text-sm text-text-muted">
                Đang tải danh sách nhiệm vụ được gán...
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredAssignments}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <PendingAssignmentCard
                  item={item}
                  onPress={handleOpenDetail}
                  onCall={handleCallPhone}
                  onRescue={handleRescue}
                  onReject={handleReject}
                  canAct={isTeamLeader}
                  isRescuing={
                    acceptMutation.isPending && rescuingItemId === item.id
                  }
                />
              )}
              refreshControl={
                <RefreshControl
                  refreshing={isRefetching}
                  onRefresh={refetch}
                  colors={[theme.colors.primary]}
                  tintColor={theme.colors.primary}
                />
              }
              contentContainerStyle={{ paddingBottom: 40 }}
              ListEmptyComponent={
                <View className="items-center justify-center rounded-2xl bg-surface p-8 mt-6 border border-slate-100 dark:border-slate-800">
                  <View className="h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 mb-3">
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={36}
                      color="#059669"
                    />
                  </View>
                  <Text className="text-base font-bold text-text">
                    Không có nhiệm vụ chờ
                  </Text>
                  <Text className="mt-1 text-center text-xs text-text-muted leading-4">
                    Hiện tại chưa có yêu cầu cứu hộ nào được gán cho đội của bạn
                    hoặc các nhiệm vụ đã được xử lý xong.
                  </Text>
                </View>
              }
            />
          )}
        </>
      )}

      {/* 5. BottomSheet chi tiết nhiệm vụ */}
      <PendingAssignmentDetailBottomSheet
        ref={detailSheetRef}
        item={selectedItem}
        onCall={handleCallPhone}
        onViewOnMap={() => router.push("/(app)/map")}
        onReject={handleReject}
        onRescue={handleRescue}
        isRescuing={
          acceptMutation.isPending && rescuingItemId === selectedItem?.id
        }
      />

      {/* 6. Modal xác nhận từ chối nhiệm vụ */}
      <RejectAssignmentModal
        visible={!!rejectingItem}
        loading={rejectMutation.isPending}
        item={rejectingItem}
        onDismiss={handleCancelRejectModal}
        onConfirm={handleConfirmReject}
      />

      {/* 7. Modal thông báo / xác nhận tiếp nhận nhiệm vụ */}
      <AppModal
        visible={rescueModal !== null}
        title={rescueModal?.title || ""}
        description={rescueModal?.description}
        onClose={() => setRescueModal(null)}
      >
        <Button
          title={rescueModal?.onConfirm ? "Hủy" : "Đóng"}
          variant="outline"
          onPress={() => setRescueModal(null)}
          className="flex-1"
        />
        {rescueModal?.onConfirm && (
          <Button
            title={rescueModal.confirmText || "Xác nhận"}
            variant="primary"
            onPress={() => {
              const action = rescueModal.onConfirm;
              setRescueModal(null);
              action?.();
            }}
            className="flex-1"
          />
        )}
      </AppModal>
    </ScreenContainer>
  );
}
