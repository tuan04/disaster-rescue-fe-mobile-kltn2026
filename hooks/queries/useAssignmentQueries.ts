import {
  getActiveMission as getLocalActiveMission,
  type ActiveMissionParsed,
} from "@/database";
import {
  acceptRescueRequest,
  cancelAssignment,
  completeAssignment,
  getActiveAssignmentByRequestId,
  getActiveMission,
  getAssignmentTrack,
  getTeamAssignmentHistory,
  getTeamStatistics,
} from "@/services/assignment.service";
import type {
  AssignmentRes,
  AssignmentStatus,
  AssignmentTrack,
  TeamAssignmentHistoryItem,
  TeamRescueStatistics,
} from "@/types/assignment";
import type { PageResponse } from "@/types/response";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const assignmentQueryKeys = {
  all: ["assignments"] as const,
  byRequest: (requestId?: string | null) =>
    ["activeAssignmentByRequest", requestId] as const,
  activeByTeam: (teamId?: string | null) =>
    ["activeMissionByTeam", teamId] as const,
  localActive: ["activeMission"] as const,
  teamStatistics: (teamId?: string | null) =>
    ["assignments", "teamStatistics", teamId] as const,
  teamHistory: (
    teamId?: string | null,
    status?: AssignmentStatus | null,
    page = 0,
    size = 10,
  ) => ["assignments", "teamHistory", teamId, status ?? "ALL", page, size] as const,
  track: (assignmentId?: string | null) =>
    ["assignments", "track", assignmentId] as const,
};

export interface UseActiveAssignmentOptions {
  enabled?: boolean;
  refetchInterval?: number;
}

/**
 * Hook truy vấn ca cứu hộ đang hoạt động theo requestId (Citizen xem thông tin đội cứu hộ)
 */
export function useActiveAssignmentByRequest(
  requestId?: string | null,
  options?: UseActiveAssignmentOptions,
) {
  return useQuery<AssignmentRes | null>({
    queryKey: assignmentQueryKeys.byRequest(requestId),
    queryFn: async () => {
      if (!requestId) return null;
      const res = await getActiveAssignmentByRequestId(requestId);
      return res.data ?? null;
    },
    enabled: Boolean(requestId) && (options?.enabled ?? true),
    refetchInterval: options?.refetchInterval ?? 30000,
  });
}

export function useActiveMissionByTeam(
  teamId?: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery<AssignmentRes | null>({
    queryKey: assignmentQueryKeys.activeByTeam(teamId),
    queryFn: async () => {
      if (!teamId) return null;
      const res = await getActiveMission(teamId);
      return res.data ?? null;
    },
    enabled: Boolean(teamId) && (options?.enabled ?? true),
  });
}

/**
 * Hook truy vấn ca cứu hộ đang hoạt động được lưu trong SQLite (Offline-First)
 */
export function useLocalActiveMissionQuery(options?: { enabled?: boolean }) {
  return useQuery<ActiveMissionParsed | null>({
    queryKey: assignmentQueryKeys.localActive,
    queryFn: getLocalActiveMission,
    staleTime: 1000 * 60,
    enabled: options?.enabled ?? true,
  });
}

export function useTeamStatisticsQuery(
  teamId?: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery<TeamRescueStatistics>({
    queryKey: assignmentQueryKeys.teamStatistics(teamId),
    queryFn: async () => {
      const res = await getTeamStatistics(teamId!);
      return res.data;
    },
    enabled: Boolean(teamId) && (options?.enabled ?? true),
    staleTime: 1000 * 30,
  });
}

export function useTeamAssignmentHistoryQuery(
  teamId?: string | null,
  params?: { status?: AssignmentStatus; page?: number; size?: number },
  options?: { enabled?: boolean },
) {
  const page = params?.page ?? 0;
  const size = params?.size ?? 10;
  return useQuery<PageResponse<TeamAssignmentHistoryItem>>({
    queryKey: assignmentQueryKeys.teamHistory(teamId, params?.status, page, size),
    queryFn: async () => {
      const res = await getTeamAssignmentHistory(teamId!, {
        status: params?.status,
        page,
        size,
      });
      return res.data;
    },
    enabled: Boolean(teamId) && (options?.enabled ?? true),
    staleTime: 1000 * 30,
  });
}

export function useAssignmentTrackQuery(
  assignmentId?: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery<AssignmentTrack>({
    queryKey: assignmentQueryKeys.track(assignmentId),
    queryFn: async () => {
      const res = await getAssignmentTrack(assignmentId!);
      return res.data;
    },
    enabled: Boolean(assignmentId) && (options?.enabled ?? true),
    staleTime: 1000 * 60 * 5,
  });
}

export function useAcceptAssignmentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      requestId,
      leaderId,
      note,
    }: {
      requestId: string;
      leaderId: string;
      note?: string;
    }) => {
      return await acceptRescueRequest(requestId, leaderId, note);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: assignmentQueryKeys.byRequest(variables.requestId),
      });
      queryClient.invalidateQueries({ queryKey: ["mapPoints"] });
    },
  });
}

export function useCompleteAssignmentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      return await completeAssignment(assignmentId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: ["mapPoints"] });
    },
  });
}

/**
 * Mutation: Hủy tiếp nhận ca cứu hộ
 */
export function useCancelAssignmentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      assignmentId,
      reason,
    }: {
      assignmentId: string;
      reason: string;
    }) => {
      return await cancelAssignment(assignmentId, reason);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: ["mapPoints"] });
    },
  });
}
