import type { UpdateTeamLocationRequest } from "@/types/assignment";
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
import type { ApiResponse, PageResponse } from "@/types/response";
import { del, get, patch, post } from "./api";

/**
 * Gửi cập nhật vị trí thời gian thực của đội cứu hộ
 **/
export const updateTeamLocation = async <T = unknown>(
  payload: UpdateTeamLocationRequest,
): Promise<ApiResponse<T>> => {
  return await post<T>("/campaign-teams/location", payload);
};

/**
 * Lấy danh sách các chiến dịch cứu trợ đang hoạt động (ACTIVE)
 **/
export const getActiveCampaigns = async (): Promise<ApiResponse<CampaignResponse[]>> => {
  return await get<CampaignResponse[]>("/campaigns/active");
};

/**
 * Gửi yêu cầu xin thành lập đội cứu hộ (do Cứu hộ viên yêu cầu)
 **/
export const requestCreateTeam = async (
  payload: CreateTeamByLeaderRequest,
): Promise<ApiResponse<TeamResponse>> => {
  return await post<TeamResponse>("/campaign-teams", payload);
};

/**
 * Lấy thông tin đội cứu hộ đang hoạt động của người dùng hiện tại (Đội trưởng hoặc Thành viên)
 **/
export const getMyActiveTeam = async (): Promise<ApiResponse<TeamResponse>> => {
  return await get<TeamResponse>("/campaign-teams/my-active");
};

/**
 * Lấy danh sách các đội cứu hộ đang hoạt động trong các chiến dịch hiện tại (Dành cho Người dùng / Mobile)
 **/
export const getActiveTeams = async (
  keyword?: string,
  page = 0,
  size = 20,
): Promise<ApiResponse<PageResponse<TeamSummaryResponse>>> => {
  const params: Record<string, any> = { page, size };
  if (keyword && keyword.trim()) {
    params.keyword = keyword.trim();
  }
  return await get<PageResponse<TeamSummaryResponse>>("/campaign-teams/active", { params });
};

/**
 * Giải tán / kết thúc hoạt động đội cứu hộ
 **/
export const disbandTeam = async (
  teamId: string,
): Promise<ApiResponse<TeamResponse>> => {
  return await post<TeamResponse>(`/campaign-teams/${teamId}/disband`);
};

/**
 * Cập nhật thông tin đội cứu hộ (tên đội, phương tiện)
 **/
export const transferLeader = async (
  teamId: string,
  payload: TransferLeaderRequest,
): Promise<ApiResponse<TeamResponse>> => {
  return await patch<TeamResponse>(`/campaign-teams/${teamId}/leader`, payload);
};

export const updateTeam = async (
  teamId: string,
  payload: UpdateTeamRequest,
): Promise<ApiResponse<TeamResponse>> => {
  return await patch<TeamResponse>(`/campaign-teams/${teamId}`, payload);
};

/**
 * Cập nhật thông tin đội cứu hộ kèm ảnh đại diện (tên đội, phương tiện, ảnh)
 **/
export const updateTeamProfile = async (
  teamId: string,
  payload: UpdateTeamProfileRequest,
): Promise<ApiResponse<TeamResponse>> => {
  const formData = new FormData();

  if (payload.teamName !== undefined) {
    formData.append("teamName", payload.teamName.trim());
  }
  if (payload.vehicles !== undefined) {
    payload.vehicles.forEach((vehicle) => {
      formData.append("vehicles", vehicle);
    });
  }
  if (payload.image?.uri) {
    formData.append("image", {
      uri: payload.image.uri,
      name: payload.image.name || `team_${Date.now()}.jpg`,
      type: payload.image.type || "image/jpeg",
    } as any);
  }

  return await patch<TeamResponse>(`/campaign-teams/${teamId}/profile`, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

/** Cập nhật READY/OFFLINE qua endpoint riêng, giữ nguyên lớp HTTP dùng chung. */
export const updateTeamStatus = async (
  teamId: string,
  payload: UpdateTeamStatusRequest,
): Promise<ApiResponse<TeamResponse>> => {
  return await patch<TeamResponse>(`/campaign-teams/${teamId}/status`, payload);
};

/**
 * Lấy danh sách thành viên của đội cứu hộ
 **/
export const getTeamMembers = async (
  teamId: string,
  status?: MembershipStatus,
): Promise<ApiResponse<MemberResponse[]>> => {
  const params = status ? { status } : undefined;
  return await get<MemberResponse[]>(`/campaign-members/team/${teamId}`, {
    params,
  });
};

/**
 * Thêm danh sách thành viên vào đội cứu hộ (do Đội trưởng thực hiện)
 **/
export const addTeamMembers = async (
  teamId: string,
  payload: AddMembersRequest,
): Promise<ApiResponse<MemberResponse[]>> => {
  return await post<MemberResponse[]>(`/campaign-members/team/${teamId}`, payload);
};

/**
 * Xóa thành viên khỏi đội cứu hộ (do Đội trưởng thực hiện)
 **/
export const removeTeamMember = async (
  teamId: string,
  memberId: string,
): Promise<ApiResponse<void>> => {
  return await del<void>(`/campaign-members/team/${teamId}/${memberId}`);
};

/**
 * Cứu hộ viên xem danh sách các lời mời tham gia đội của mình
 **/
export const getMyInvitations = async (): Promise<
  ApiResponse<TeamInvitationResponse[]>
> => {
  return await get<TeamInvitationResponse[]>("/campaign-members/my-invitations");
};

/**
 * Cứu hộ viên chấp nhận lời mời tham gia đội
 **/
export const acceptTeamInvitation = async (
  membershipId: string,
): Promise<ApiResponse<MemberResponse>> => {
  return await post<MemberResponse>(
    `/campaign-members/invitations/${membershipId}/accept`,
  );
};

/**
 * Cứu hộ viên từ chối lời mời tham gia đội
 **/
export const declineTeamInvitation = async (
  membershipId: string,
): Promise<ApiResponse<MemberResponse>> => {
  return await post<MemberResponse>(
    `/campaign-members/invitations/${membershipId}/decline`,
  );
};

/**
 * Cứu hộ viên gửi yêu cầu xin gia nhập đội cứu hộ
 **/
export const requestToJoinTeam = async (
  teamId: string,
  payload?: JoinTeamRequest,
): Promise<ApiResponse<MemberResponse>> => {
  return await post<MemberResponse>(
    `/campaign-members/team/${teamId}/join-request`,
    payload ?? { roleInTeam: "MEMBER" },
  );
};

/**
 * Cứu hộ viên hủy yêu cầu xin gia nhập đội
 **/
export const cancelJoinRequest = async (
  membershipId: string,
): Promise<ApiResponse<MemberResponse>> => {
  return await post<MemberResponse>(
    `/campaign-members/join-requests/${membershipId}/cancel`,
  );
};

/**
 * Đội trưởng duyệt yêu cầu xin gia nhập đội
 **/
export const approveJoinRequest = async (
  membershipId: string,
): Promise<ApiResponse<MemberResponse>> => {
  return await post<MemberResponse>(
    `/campaign-members/join-requests/${membershipId}/approve`,
  );
};

/**
 * Đội trưởng từ chối yêu cầu xin gia nhập đội
 **/
export const rejectJoinRequest = async (
  membershipId: string,
): Promise<ApiResponse<MemberResponse>> => {
  return await post<MemberResponse>(
    `/campaign-members/join-requests/${membershipId}/reject`,
  );
};

