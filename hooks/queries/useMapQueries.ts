import { createHazardReports } from "@/services/dispatch.service";
import {
  getAllMapPoints,
  getMapPointDetail,
  resolveHazardReport,
  voteHazardResolved,
} from "@/services/map.service";
import type {
  CreateHazardReportPayload,
  HazardDetailRes,
  MapPointDetailRes,
  MapPointFilterRequest,
  MapPointRes,
} from "@/types/map";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const mapQueryKeys = {
  all: ["mapPoints"] as const,
  list: (filter?: MapPointFilterRequest) => ["mapPoints", filter] as const,
  detail: (pointId?: string | null) => ["mapPointDetail", pointId] as const,
};

export interface UseMapPointsOptions {
  enabled?: boolean;
  staleTime?: number;
  refetchInterval?: number | false;
}

/**
 * Hook truy vấn danh sách điểm bản đồ (SOS, Hazard, SafePoint, Warehouse) theo bộ lọc
 */
export function useMapPointsQuery(
  filter?: MapPointFilterRequest,
  options?: UseMapPointsOptions,
) {
  return useQuery<MapPointRes[]>({
    queryKey: mapQueryKeys.list(filter),
    queryFn: () => getAllMapPoints(filter),
    staleTime: options?.staleTime ?? 1000 * 60 * 5,
    refetchInterval: options?.refetchInterval ?? 1000 * 60 * 5,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook truy vấn chi tiết một điểm bản đồ theo ID
 */
export function useMapPointDetailQuery(
  pointId?: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery<MapPointDetailRes | null>({
    queryKey: mapQueryKeys.detail(pointId),
    queryFn: async () => {
      if (!pointId) return null;
      return await getMapPointDetail(pointId);
    },
    enabled: Boolean(pointId) && (options?.enabled ?? true),
    staleTime: 30_000,
  });
}

/**
 * Mutation báo cáo điểm nguy hiểm (Hazard Report)
 */
export function useCreateHazardReportMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateHazardReportPayload | FormData) => {
      return await createHazardReports(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mapQueryKeys.all });
    },
  });
}

/**
 * Mutation xác nhận điểm nguy hiểm đã hết nguy hiểm (hỗ trợ cả người đã đăng nhập và khách vãng lai)
 */
export function useVoteHazardResolvedMutation() {
  const queryClient = useQueryClient();

  return useMutation<HazardDetailRes, Error, string>({
    mutationFn: async (hazardId: string) => {
      return await voteHazardResolved(hazardId);
    },
    onSuccess: (updatedHazard, hazardId) => {
      queryClient.setQueryData<MapPointDetailRes | null>(
        mapQueryKeys.detail(hazardId),
        (prev) => {
          if (!prev || prev.pointType !== "HAZARD") return prev;
          return {
            ...prev,
            detail: {
              ...prev.detail,
              ...updatedHazard,
              hasVotedResolved: true,
            },
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: mapQueryKeys.detail(hazardId) });
    },
  });
}

/**
 * Mutation xác nhận đã khắc phục điểm nguy hiểm (dành cho Đội trưởng ở gần hiện trường)
 */
export function useResolveHazardReportMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    HazardDetailRes,
    Error,
    { hazardId: string; latitude: number; longitude: number }
  >({
    mutationFn: async ({ hazardId, latitude, longitude }) => {
      return await resolveHazardReport(hazardId, { latitude, longitude });
    },
    onSuccess: (updatedHazard, { hazardId }) => {
      queryClient.setQueryData<MapPointDetailRes | null>(
        mapQueryKeys.detail(hazardId),
        (prev) => {
          if (!prev || prev.pointType !== "HAZARD") return prev;
          return {
            ...prev,
            detail: {
              ...prev.detail,
              ...updatedHazard,
            },
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: mapQueryKeys.detail(hazardId) });
      queryClient.invalidateQueries({ queryKey: mapQueryKeys.all });
    },
  });
}
