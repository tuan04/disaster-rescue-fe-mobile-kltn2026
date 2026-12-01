import type {
  AssignmentRes,
  AssignmentStatus,
  AssignmentTrack,
  TeamAssignmentHistoryItem,
  TeamRescueStatistics,
} from "../types/assignment";
import type { MapPointDetailRes } from "../types/map";
import type { ApiResponse, PageResponse } from "../types/response";
import { get, post } from "./api";

export const acceptRescueRequest = async (
  requestId: string,
  leaderId: string,
  note: string = " ",
): Promise<ApiResponse<AssignmentRes>> => {
  const response = await post<AssignmentRes>(
    `/assignments/rescue-requests/${requestId}/accept`,
    null,
    {
      params: {
        leaderId,
        note,
      },
    },
  );
  return response;
};

export const getActiveMission = async (
  teamId: string,
): Promise<ApiResponse<AssignmentRes | null>> => {
  return await get<AssignmentRes | null>(`/assignments/teams/${teamId}/active`);
};

export const getActiveAssignmentByRequestId = async (
  requestId: string,
): Promise<ApiResponse<AssignmentRes | null>> => {
  return await get<AssignmentRes | null>(
    `/assignments/rescue-requests/${requestId}/active`,
  );
};

export const completeAssignment = async (
  assignmentId: string,
): Promise<void> => {
  await post<void>(`/assignments/${assignmentId}/complete`);
};

export const cancelAssignment = async (
  assignmentId: string,
  reason: string,
): Promise<void> => {
  await post<void>(`/assignments/${assignmentId}/cancel`, { reason });
};

export const getPendingAssignmentsByTeamId = async (
  teamId: string,
): Promise<MapPointDetailRes[]> => {
  const response = await get<MapPointDetailRes[]>(
    `/assignments/teams/${teamId}/pending`,
  );
  return response.data || [];
};

export const acceptAssignedRescue = async (
  teamId: string,
  requestId: string,
  note?: string,
): Promise<ApiResponse<AssignmentRes>> => {
  return await post<AssignmentRes>(
    `/assignments/teams/${teamId}/rescue-requests/${requestId}/accept`,
    null,
    {
      params: note ? { note } : undefined,
    },
  );
};

export const rejectAssignedRescue = async (
  teamId: string,
  requestId: string,
  reason?: string,
): Promise<void> => {
  await post<void>(
    `/assignments/teams/${teamId}/rescue-requests/${requestId}/reject`,
    null,
    {
      params: reason ? { reason } : undefined,
    },
  );
};

export const getTeamStatistics = async (
  teamId: string,
): Promise<ApiResponse<TeamRescueStatistics>> => {
  return await get<TeamRescueStatistics>(`/assignments/teams/${teamId}/statistics`);
};

export const getTeamAssignmentHistory = async (
  teamId: string,
  params?: {
    status?: AssignmentStatus;
    page?: number;
    size?: number;
  },
): Promise<ApiResponse<PageResponse<TeamAssignmentHistoryItem>>> => {
  return await get<PageResponse<TeamAssignmentHistoryItem>>(
    `/assignments/teams/${teamId}/history`,
    {
      params: {
        ...(params?.status ? { status: params.status } : {}),
        page: params?.page ?? 0,
        size: params?.size ?? 10,
      },
    },
  );
};

export const getAssignmentTrack = async (
  assignmentId: string,
): Promise<ApiResponse<AssignmentTrack>> => {
  return await get<AssignmentTrack>(`/assignments/${assignmentId}/track`);
};

