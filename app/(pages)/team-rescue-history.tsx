import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import RoutePolyline from "@/components/map/RoutePolyline";
import TargetPointMarker from "@/components/map/TargetPointMarker";
import TeamRescueHistoryCard, {
  formatDateTimeShort,
} from "@/components/rescue-team/TeamRescueHistoryCard";
import { MAP_STYLE_URL } from "@/constants/mapConfig";
import { Spacing, useAppTheme } from "@/constants/theme";
import { formatRouteDistance, getCoordinatesBounds } from "@/helpers/route";
import {
  useAssignmentTrackQuery,
  useTeamAssignmentHistoryQuery,
  useTeamStatisticsQuery,
} from "@/hooks/queries/useAssignmentQueries";
import { useMyActiveTeamQuery } from "@/hooks/queries/useRescueTeamQueries";
import type { TeamAssignmentHistoryItem } from "@/types/assignment";
import { Ionicons } from "@expo/vector-icons";
import {
  Camera,
  type CameraRef,
  Map,
  Marker,
} from "@maplibre/maplibre-react-native";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type HistoryFilter = "ALL" | "COMPLETED" | "CANCELED" | "REJECTED";

const FILTER_OPTIONS: { key: HistoryFilter; label: string }[] = [
  { key: "ALL", label: "Tất cả" },
  { key: "COMPLETED", label: "Hoàn thành" },
  { key: "CANCELED", label: "Đã hủy" },
  { key: "REJECTED", label: "Từ chối" },
];

export default function TeamRescueHistoryScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    teamId?: string;
    teamName?: string;
    campaignName?: string;
  }>();

  const { data: myTeam } = useMyActiveTeamQuery();
  const effectiveTeamId = params.teamId || myTeam?.id;
  const effectiveTeamName = params.teamName || myTeam?.teamName || "Đội cứu hộ";
  const effectiveCampaignName = params.campaignName || myTeam?.campaignName || "";

  const [filter, setFilter] = useState<HistoryFilter>("ALL");
  const [page, setPage] = useState(0);
  const [selectedItem, setSelectedItem] =
    useState<TeamAssignmentHistoryItem | null>(null);

  const statusParam = filter === "ALL" ? undefined : filter;

  const {
    data: statistics,
    isLoading: isLoadingStats,
    isRefetching: isRefetchingStats,
    refetch: refetchStats,
  } = useTeamStatisticsQuery(effectiveTeamId);

  const {
    data: historyPage,
    isLoading: isLoadingHistory,
    isRefetching: isRefetchingHistory,
    refetch: refetchHistory,
  } = useTeamAssignmentHistoryQuery(effectiveTeamId, {
    status: statusParam,
    page,
    size: 10,
  });

  const handleSelectFilter = (nextFilter: HistoryFilter) => {
    setFilter(nextFilter);
    setPage(0);
  };

  const handleRefresh = useCallback(async () => {
    await Promise.all([refetchStats(), refetchHistory()]);
  }, [refetchStats, refetchHistory]);

  const items = historyPage?.content ?? [];
  const totalPages = historyPage?.totalPages ?? 0;
  const isRefreshing = isRefetchingStats || isRefetchingHistory;

  const cancelledTotal =
    (statistics?.totalCanceledCases ?? 0) + (statistics?.totalRejectedCases ?? 0);

  return (
    <ScreenContainer
      noPaddingHorizontal
      style={{ paddingTop: 0 }}
      className="bg-background flex-1"
      header={
        <Header
          title="Lịch sử & Hành trình cứu hộ"
          subtitle={
            effectiveCampaignName
              ? `${effectiveTeamName} • ${effectiveCampaignName}`
              : effectiveTeamName
          }
          showBackButton
          onBackPress={() => router.back()}
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32, gap: 5 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void handleRefresh()}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* Section 1: Thống kê tổng quan trong chiến dịch */}
        <Section title="Tổng kết chiến dịch của đội">
          {isLoadingStats && !statistics ? (
            <View className="py-6 items-center justify-center">
              <ActivityIndicator size="small" color={theme.colors.primary} />
            </View>
          ) : (
            <View className="gap-2.5">
              <View className="flex-row gap-2.5">
                <View
                  style={{
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.border,
                  }}
                  className="flex-1 rounded-xl border p-3"
                >
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <Ionicons
                      name="checkmark-done-circle-outline"
                      size={16}
                      color={theme.colors.success}
                    />
                    <Text className="text-[11px] font-medium text-text-muted">
                      Đã cứu thành công
                    </Text>
                  </View>
                  <Text className="text-lg font-extrabold text-text">
                    {statistics?.totalCompletedCases ?? 0}{" "}
                    <Text className="text-xs font-semibold text-text-muted">ca</Text>
                  </Text>
                </View>

                <View
                  style={{
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.border,
                  }}
                  className="flex-1 rounded-xl border p-3"
                >
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <Ionicons
                      name="navigate-outline"
                      size={16}
                      color={theme.colors.secondary}
                    />
                    <Text className="text-[11px] font-medium text-text-muted">
                      Quãng đường thực tế
                    </Text>
                  </View>
                  <Text className="text-lg font-extrabold text-text">
                    {statistics
                      ? formatRouteDistance(statistics.totalDistanceMeters)
                      : "0 m"}
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-2.5">
                <View
                  style={{
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.border,
                  }}
                  className="flex-1 rounded-xl border p-3"
                >
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <Ionicons
                      name="timer-outline"
                      size={16}
                      color={theme.colors.primary}
                    />
                    <Text className="text-[11px] font-medium text-text-muted">
                      Thời gian xử lý TB
                    </Text>
                  </View>
                  <Text className="text-lg font-extrabold text-text">
                    {statistics?.averageDurationMinutes != null
                      ? `${Math.round(statistics.averageDurationMinutes)} phút/ca`
                      : "--"}
                  </Text>
                </View>

                <View
                  style={{
                    backgroundColor: theme.colors.background,
                    borderColor: theme.colors.border,
                  }}
                  className="flex-1 rounded-xl border p-3"
                >
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <Ionicons
                      name="alert-circle-outline"
                      size={16}
                      color={theme.colors.warning}
                    />
                    <Text className="text-[11px] font-medium text-text-muted">
                      Đã hủy / Từ chối
                    </Text>
                  </View>
                  <Text className="text-lg font-extrabold text-text">
                    {cancelledTotal}{" "}
                    <Text className="text-xs font-semibold text-text-muted">ca</Text>
                  </Text>
                </View>
              </View>
            </View>
          )}
        </Section>

        {/* Section 2: Bộ lọc và Danh sách ca cứu hộ */}
        <Section
          title="Nhật ký ca cứu hộ"
          headerRight={
            historyPage ? (
              <Text className="text-xs font-medium text-text-muted">
                {historyPage.totalElements} nhiệm vụ
              </Text>
            ) : undefined
          }
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 14 }}
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => handleSelectFilter(opt.key)}
                  style={{
                    backgroundColor: active
                      ? theme.colors.primary
                      : theme.colors.background,
                    borderColor: active
                      ? theme.colors.primary
                      : theme.colors.border,
                  }}
                  className="flex-row items-center justify-center shrink-0 rounded-full border px-3.5 py-1.5 active:opacity-80"
                >
                  <Text
                    numberOfLines={1}
                    textBreakStrategy="simple"
                    style={{
                      color: active ? "#ffffff" : theme.colors.text,
                      includeFontPadding: false,
                    }}
                    className="text-xs font-semibold"
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View
            style={{ backgroundColor: theme.colors.border }}
            className="h-[1px] mb-1"
          />

          {isLoadingHistory && items.length === 0 ? (
            <View className="py-10 items-center justify-center">
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text className="mt-2 text-xs text-text-muted">
                Đang tải lịch sử cứu hộ...
              </Text>
            </View>
          ) : items.length === 0 ? (
            <View className="py-10 items-center justify-center">
              <Ionicons
                name="document-text-outline"
                size={36}
                color={theme.colors.textMuted}
              />
              <Text className="mt-2 text-sm font-semibold text-text">
                Chưa có ca cứu hộ nào
              </Text>
              <Text className="mt-1 text-xs text-text-muted text-center">
                Các nhiệm vụ đã hoàn thành, hủy hoặc từ chối sẽ được lưu lại tại đây.
              </Text>
            </View>
          ) : (
            <View>
              {items.map((item, idx) => (
                <React.Fragment key={item.assignmentId}>
                  {idx > 0 ? (
                    <View
                      style={{ backgroundColor: theme.colors.border }}
                      className="h-[1px]"
                    />
                  ) : null}
                  <TeamRescueHistoryCard
                    item={item}
                    onViewTrack={setSelectedItem}
                  />
                </React.Fragment>
              ))}
            </View>
          )}

          {/* Phân trang */}
          {totalPages > 1 ? (
            <View className="mt-4 flex-row items-center justify-between">
              <Pressable
                onPress={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                style={{
                  borderColor: theme.colors.border,
                  opacity: page === 0 ? 0.4 : 1,
                }}
                className="rounded-lg border px-3 py-1.5 active:opacity-75"
              >
                <Text className="text-xs font-semibold text-text">Trang trước</Text>
              </Pressable>
              <Text className="text-xs font-medium text-text-muted">
                Trang {page + 1} / {totalPages}
              </Text>
              <Pressable
                onPress={() => setPage((p) => (p + 1 < totalPages ? p + 1 : p))}
                disabled={page + 1 >= totalPages}
                style={{
                  borderColor: theme.colors.border,
                  opacity: page + 1 >= totalPages ? 0.4 : 1,
                }}
                className="rounded-lg border px-3 py-1.5 active:opacity-75"
              >
                <Text className="text-xs font-semibold text-text">Trang sau</Text>
              </Pressable>
            </View>
          ) : null}
        </Section>
      </ScrollView>

      {/* Modal bản đồ xem lại hành trình thực tế của ca cứu hộ */}
      {selectedItem ? (
        <TrackReplayModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
      ) : null}
    </ScreenContainer>
  );
}

function TrackReplayModal({
  item,
  onClose,
  topInset,
  bottomInset,
}: {
  item: TeamAssignmentHistoryItem;
  onClose: () => void;
  topInset: number;
  bottomInset: number;
}) {
  const theme = useAppTheme();
  const cameraRef = useRef<CameraRef>(null);

  const { data: track, isLoading } = useAssignmentTrackQuery(
    item.assignmentId,
    { enabled: Boolean(item.assignmentId) },
  );

  const trackGeoJSON = useMemo(() => {
    if (!track?.coordinates || track.coordinates.length < 2) {
      return null;
    }
    return {
      type: "Feature" as const,
      geometry: {
        type: "LineString" as const,
        coordinates: track.coordinates,
      },
      properties: {},
    };
  }, [track?.coordinates]);

  const startCoord =
    track?.coordinates && track.coordinates.length > 0
      ? track.coordinates[0]
      : null;

  const targetLng = track?.targetLongitude ?? item?.targetLongitude ?? null;
  const targetLat = track?.targetLatitude ?? item?.targetLatitude ?? null;

  useEffect(() => {
    if (!item || !cameraRef.current) return;

    const allPoints: number[][] = [];
    if (track?.coordinates) {
      allPoints.push(...track.coordinates);
    }
    if (
      targetLng != null &&
      targetLat != null &&
      Number.isFinite(targetLng) &&
      Number.isFinite(targetLat)
    ) {
      allPoints.push([targetLng, targetLat]);
    }

    if (allPoints.length === 0) return;

    const timer = setTimeout(() => {
      if (!cameraRef.current) return;
      const bounds = getCoordinatesBounds(allPoints);
      if (
        bounds &&
        (Math.abs(bounds[2] - bounds[0]) > 0.0002 ||
          Math.abs(bounds[3] - bounds[1]) > 0.0002)
      ) {
        cameraRef.current.setStop({
          bounds,
          pitch: 0,
          bearing: 0,
          padding: {
            top: topInset + 90,
            bottom: bottomInset + 190,
            left: 48,
            right: 48,
          },
          duration: 700,
        });
      } else {
        const [lng, lat] = allPoints[0];
        cameraRef.current.flyTo({
          center: [lng, lat],
          zoom: 15,
          pitch: 0,
          bearing: 0,
          duration: 600,
        });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [item, track, targetLng, targetLat, topInset, bottomInset]);

  return (
    <Modal
      visible={Boolean(item)}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-background">
        <Map
          style={StyleSheet.absoluteFillObject}
          mapStyle={MAP_STYLE_URL}
          attribution={false}
          logo={false}
        >
          <Camera
            ref={cameraRef}
            initialViewState={{
              center: [targetLng ?? 106.66, targetLat ?? 10.76],
              zoom: 13,
            }}
          />

          <RoutePolyline
            id="history-track"
            data={trackGeoJSON}
            lineColor={theme.colors.secondary}
            casingColor="#0284c7"
          />

          {startCoord ? (
            <Marker id="track-start-marker" lngLat={startCoord} anchor="bottom">
              <View className="items-center">
                <View className="bg-emerald-600 px-2 py-0.5 rounded-full mb-1">
                  <Text className="text-[10px] font-bold text-white">
                    Xuất phát
                  </Text>
                </View>
                <View className="h-4 w-4 rounded-full bg-emerald-500 border-2 border-white" />
              </View>
            </Marker>
          ) : null}

          {targetLat != null && targetLng != null ? (
            <TargetPointMarker
              id="track-target-marker"
              latitude={targetLat}
              longitude={targetLng}
              label="Điểm SOS"
            />
          ) : null}
        </Map>

        {/* Thanh tiêu đề nổi trên bản đồ */}
        <View
          style={{
            paddingTop: topInset + 10,
            paddingHorizontal: Spacing.screenHorizontal,
          }}
          className="flex-row items-center gap-3"
        >
          <Pressable
            onPress={onClose}
            style={{
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            }}
            className="h-10 w-10 items-center justify-center rounded-full border elevation-4 active:opacity-80"
          >
            <Ionicons name="close" size={20} color={theme.colors.text} />
          </Pressable>
          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            }}
            className="flex-1 rounded-xl border px-3.5 py-2 elevation-4"
          >
            <Text className="text-sm text-text" numberOfLines={1}>
              {track?.targetAddress || item?.address || "Chi tiết lộ trình di chuyển"}
            </Text>
          </View>
        </View>

        {/* Thẻ thông tin hành trình phía dưới */}
        <View
          style={{
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            paddingBottom: Math.max(bottomInset, 16),
          }}
          className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t px-4 pt-4 elevation-8"
        >
          {isLoading ? (
            <View className="py-4 flex-row items-center justify-center gap-2">
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text className="text-xs text-text-muted">
                Đang tải hành trình GPS...
              </Text>
            </View>
          ) : (
            <View className="gap-2">
              <View className="flex-row items-center gap-2">
                <Ionicons
                  name="navigate-circle-outline"
                  size={20}
                  color={theme.colors.secondary}
                />
                <Text className="text-sm font-bold text-text">
                  Quãng đường thực tế:{" "}
                  <Text className="text-primary">
                    {formatRouteDistance(
                      track?.totalDistanceMeters ?? item?.distanceMeters ?? 0,
                    )}
                  </Text>
                </Text>
              </View>

              {track?.startedAt || track?.endedAt ? (
                <Text className="text-xs text-text-muted">
                  Ghi nhận: {formatDateTimeShort(track?.startedAt)} →{" "}
                  {formatDateTimeShort(track?.endedAt)}
                </Text>
              ) : null}

              {!track || track.coordinates.length < 2 ? (
                <View
                  style={{
                    backgroundColor: `${theme.colors.warning}15`,
                    borderColor: `${theme.colors.warning}35`,
                  }}
                  className="rounded-lg border px-3 py-2"
                >
                  <Text className="text-xs text-text-muted">
                    Ca cứu hộ này chưa ghi nhận đủ điểm di chuyển (&gt; 20m) để vẽ
                    đường đi thực tế.
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
