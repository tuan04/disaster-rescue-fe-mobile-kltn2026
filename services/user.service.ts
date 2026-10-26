import { ApiResponse, PageResponse } from "@/types/response";
import type {
  UpgradeRescuerRequest,
  UserListResponse,
  UserProfileResponse,
} from "@/types/user";
import { get, patch } from "./api";

export const getMyProfile = async (): Promise<
  ApiResponse<UserProfileResponse>
> => {
  const data = await get<UserProfileResponse>("/users/me");
  return data;
};

export const upgradeToRescuer = async (
  payload: UpgradeRescuerRequest,
): Promise<ApiResponse<unknown>> => {
  const data = await patch<unknown>("/users/upgrade-rescuer-request", payload);
  return data;
};

/**
 * Tìm kiếm cứu hộ viên trong hệ thống (hỗ trợ tìm kiếm theo Tên hoặc Số điện thoại trên cùng keyword)
 */
export const searchRescuers = async (
  keyword?: string,
  page = 0,
  size = 20,
): Promise<ApiResponse<PageResponse<UserListResponse>>> => {
  const params: Record<string, any> = {
    currentRoleInTeam: "RESCUER",
    page,
    size,
  };
  if (keyword && keyword.trim()) {
    params.keyword = keyword.trim();
  }
  return await get<PageResponse<UserListResponse>>("/users", { params });
};

