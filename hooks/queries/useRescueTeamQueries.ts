import {
  acceptTeamInvitation,
  addTeamMembers,
  approveJoinRequest,
  cancelJoinRequest,
  declineTeamInvitation,
  disbandTeam,
  getActiveCampaigns,
  getActiveTeams,
  getMyActiveTeam,
  getMyInvitations,
  getTeamMembers,
  rejectJoinRequest,
  removeTeamMember,
  requestCreateTeam,
  requestToJoinTeam,
  transferLeader,
  updateTeam,
  updateTeamProfile,
  updateTeamStatus,
} from "@/services/resources-management.service";
import type {
  AddMembersRequest,
  CampaignResponse,
  CreateTeamByLeaderRequest,
  JoinTeamRequest,
  MemberResponse,
  MembershipStatus,
  TeamInvitationResponse,
  TeamResponse,
  TeamSummaryResponse,
  TransferLeaderRequest,
  UpdateTeamProfileRequest,
  UpdateTeamRequest,
  UpdateTeamStatusRequest,
} from "@/types/rescueTeam";
import type { PageResponse } from "@/types/response";
import type { UserListResponse } from "@/types/user";
import { searchRescuers } from "@/services/user.service";
import { ApiError } from "@/services/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const teamQueryKeys = {
  activeCampaigns: ["campaigns", "active"] as const,
  myActiveTeam: ["rescueTeam", "myActive"] as const,
  activeTeams: (keyword?: string, page = 0, size = 20) =>
    ["rescueTeam", "activeList", { keyword, page, size }] as const,
  myInvitations: ["rescueTeam", "myInvitations"] as const,
};

/**
 * Hook lấy danh sách chiến dịch cứu hộ đang hoạt động (ACTIVE)
 */
export function useActiveCampaignsQuery(options?: { enabled?: boolean }) {
  return useQuery<CampaignResponse[]>({
    queryKey: teamQueryKeys.activeCampaigns,
    queryFn: async () => {
      const res = await getActiveCampaigns();
      return res.data ?? [];
    },
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 2, // 2 phút
  });
}

/**
 * Hook lấy thông tin đội cứu hộ đang hoạt động của user hiện tại
 */
export function useMyActiveTeamQuery(options?: { enabled?: boolean }) {
  return useQuery<TeamResponse | null, ApiError>({
    queryKey: teamQueryKeys.myActiveTeam,
    queryFn: async () => {
      try {
        const res = await getMyActiveTeam();
        return res.data ?? null;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return null;
        }
        throw error;
      }
    },
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 30, // 30s
  });
}

/**
 * Hook lấy danh sách các đội cứu hộ đang hoạt động trong chiến dịch hiện tại (Dành cho Người dùng / Mobile)
 */
export function useActiveTeamsQuery(
  keyword?: string,
  page = 0,
  size = 20,
  options?: { enabled?: boolean },
) {
  return useQuery<PageResponse<TeamSummaryResponse>>({
    queryKey: teamQueryKeys.activeTeams(keyword, page, size),
    queryFn: async () => {
      const res = await getActiveTeams(keyword, page, size);
      return res.data;
    },
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 30, // 30s
  });
}

/**
 * Hook gửi yêu cầu thành lập đội cứu hộ
 */
export function useRequestCreateTeamMutation() {
  const queryClient = useQueryClient();

  return useMutation<TeamResponse, ApiError, CreateTeamByLeaderRequest>({
    mutationFn: async (payload: CreateTeamByLeaderRequest) => {
      const res = await requestCreateTeam(payload);
      return res.data;
    },
    onSuccess: (data) => {
      // Invalidate my active team query để cập nhật ngay trạng thái PENDING
      queryClient.setQueryData(teamQueryKeys.myActiveTeam, data);
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
    },
  });
}

/**
 * Hook lấy danh sách thành viên của một đội cứu hộ
 */
export function useTeamMembersQuery(
  teamId?: string,
  options?: { status?: MembershipStatus; enabled?: boolean },
) {
  return useQuery<MemberResponse[]>({
    queryKey: ["rescueTeam", "members", teamId, options?.status] as const,
    queryFn: async () => {
      if (!teamId) return [];
      const res = await getTeamMembers(teamId, options?.status);
      return res.data ?? [];
    },
    enabled: Boolean(teamId) && (options?.enabled ?? true),
    staleTime: 1000 * 30,
  });
}

/**
 * Hook giải tán đội cứu hộ (hoặc hủy yêu cầu tạo đội)
 */
export function useDisbandTeamMutation() {
  const queryClient = useQueryClient();

  return useMutation<TeamResponse, ApiError, string>({
    mutationFn: async (teamId: string) => {
      const res = await disbandTeam(teamId);
      return res.data;
    },
    onSuccess: () => {
      queryClient.setQueryData(teamQueryKeys.myActiveTeam, null);
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
    },
  });
}

/**
 * Hook cập nhật thông tin đội cứu hộ (tên đội, phương tiện...)
 */
export function useTransferLeaderMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    TeamResponse,
    ApiError,
    { teamId: string; payload: TransferLeaderRequest }
  >({
    mutationFn: async ({ teamId, payload }) => {
      const res = await transferLeader(teamId, payload);
      return res.data;
    },
    onSuccess: (data, variables) => {
      queryClient.setQueryData(teamQueryKeys.myActiveTeam, data);
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      if (variables.teamId) {
        queryClient.invalidateQueries({
          queryKey: ["rescueTeam", "members", variables.teamId],
        });
      }
    },
  });
}

export function useUpdateTeamMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    TeamResponse,
    ApiError,
    { teamId: string; payload: UpdateTeamRequest }
  >({
    mutationFn: async ({ teamId, payload }) => {
      const res = await updateTeam(teamId, payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(teamQueryKeys.myActiveTeam, data);
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
    },
  });
}

export function useUpdateTeamProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    TeamResponse,
    ApiError,
    { teamId: string; payload: UpdateTeamProfileRequest }
  >({
    mutationFn: async ({ teamId, payload }) => {
      const res = await updateTeamProfile(teamId, payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(teamQueryKeys.myActiveTeam, data);
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
    },
  });
}

/** Hook bật/tắt nhận nhiệm vụ của đội trưởng qua API trạng thái riêng. */
export function useUpdateTeamStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    TeamResponse,
    ApiError,
    { teamId: string; payload: UpdateTeamStatusRequest }
  >({
    mutationFn: async ({ teamId, payload }) => {
      const res = await updateTeamStatus(teamId, payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(teamQueryKeys.myActiveTeam, data);
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
    },
  });
}

/**
 * Hook thêm danh sách thành viên vào đội cứu hộ (do Đội trưởng thực hiện)
 */
export function useAddTeamMembersMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation<
    MemberResponse[],
    ApiError,
    { teamId: string; payload: AddMembersRequest }
  >({
    mutationFn: async ({ teamId: tId, payload }) => {
      const res = await addTeamMembers(tId, payload);
      return res.data;
    },
    onSuccess: (_, variables) => {
      const targetId = variables.teamId || teamId;
      if (targetId) {
        queryClient.invalidateQueries({
          queryKey: ["rescueTeam", "members", targetId],
        });
      }
    },
  });
}

/**
 * Hook xóa thành viên khỏi đội cứu hộ (do Đội trưởng thực hiện)
 */
export function useRemoveTeamMemberMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation<
    void,
    ApiError,
    { teamId: string; memberId: string }
  >({
    mutationFn: async ({ teamId: tId, memberId }) => {
      await removeTeamMember(tId, memberId);
    },
    onSuccess: (_, variables) => {
      const targetId = variables.teamId || teamId;
      if (targetId) {
        queryClient.invalidateQueries({
          queryKey: ["rescueTeam", "members", targetId],
        });
      }
    },
  });
}

/**
 * Hook tìm kiếm cứu hộ viên trong hệ thống (theo Tên hoặc Số điện thoại trên cùng keyword)
 */
export function useSearchRescuersQuery(
  keyword?: string,
  options?: { enabled?: boolean },
) {
  return useQuery<UserListResponse[]>({
    queryKey: ["rescuers", "search", keyword?.trim()] as const,
    queryFn: async () => {
      const res = await searchRescuers(keyword);
      return res.data?.content ?? [];
    },
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 10,
  });
}

/**
 * Hook lấy danh sách lời mời gia nhập đội của người dùng hiện tại
 */
export function useMyInvitationsQuery(options?: { enabled?: boolean }) {
  return useQuery<TeamInvitationResponse[]>({
    queryKey: teamQueryKeys.myInvitations,
    queryFn: async () => {
      const res = await getMyInvitations();
      return res.data ?? [];
    },
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 30, // 30s
  });
}

/**
 * Hook chấp nhận lời mời tham gia đội cứu hộ
 */
export function useAcceptTeamInvitationMutation() {
  const queryClient = useQueryClient();

  return useMutation<MemberResponse, ApiError, string>({
    mutationFn: async (membershipId: string) => {
      const res = await acceptTeamInvitation(membershipId);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myInvitations });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
    },
  });
}

/**
 * Hook từ chối lời mời tham gia đội cứu hộ
 */
export function useDeclineTeamInvitationMutation() {
  const queryClient = useQueryClient();

  return useMutation<MemberResponse, ApiError, string>({
    mutationFn: async (membershipId: string) => {
      const res = await declineTeamInvitation(membershipId);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myInvitations });
    },
  });
}

/**
 * Hook cứu hộ viên gửi yêu cầu xin gia nhập đội cứu hộ
 */
export function useRequestJoinTeamMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    MemberResponse,
    ApiError,
    { teamId: string; payload?: JoinTeamRequest }
  >({
    mutationFn: async ({ teamId, payload }) => {
      const res = await requestToJoinTeam(teamId, payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myInvitations });
    },
  });
}

/**
 * Hook cứu hộ viên hủy yêu cầu xin gia nhập đội
 */
export function useCancelJoinRequestMutation() {
  const queryClient = useQueryClient();

  return useMutation<MemberResponse, ApiError, string>({
    mutationFn: async (membershipId: string) => {
      const res = await cancelJoinRequest(membershipId);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myInvitations });
    },
  });
}

/**
 * Hook đội trưởng phê duyệt yêu cầu gia nhập
 */
export function useApproveJoinRequestMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation<MemberResponse, ApiError, string>({
    mutationFn: async (membershipId: string) => {
      const res = await approveJoinRequest(membershipId);
      return res.data;
    },
    onSuccess: () => {
      if (teamId) {
        queryClient.invalidateQueries({
          queryKey: ["rescueTeam", "members", teamId],
        });
      }
    },
  });
}

/**
 * Hook đội trưởng từ chối yêu cầu gia nhập
 */
export function useRejectJoinRequestMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation<MemberResponse, ApiError, string>({
    mutationFn: async (membershipId: string) => {
      const res = await rejectJoinRequest(membershipId);
      return res.data;
    },
    onSuccess: () => {
      if (teamId) {
        queryClient.invalidateQueries({
          queryKey: ["rescueTeam", "members", teamId],
        });
      }
    },
  });
}



