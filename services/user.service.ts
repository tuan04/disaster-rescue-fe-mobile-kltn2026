import { ApiResponse, PageResponse } from "@/types/response";
import type {
  ChangePasswordRequest,
  RescuerCccdFile,
  UpdateMyProfileRequest,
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

/**
 * Cập nhật thông tin tài khoản cá nhân (họ tên, giới tính, ngày sinh, ảnh đại diện)
 * Phù hợp với:
 * @PatchMapping(value = "/me", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
 */
export const updateMyProfile = async (
  payload: UpdateMyProfileRequest,
): Promise<ApiResponse<UserProfileResponse>> => {
  const formData = new FormData();

  if (payload.fullName !== undefined && payload.fullName !== null) {
    formData.append("fullName", payload.fullName.trim());
  }
  if (payload.sex) {
    formData.append("sex", payload.sex);
  }
  if (payload.birthDate) {
    formData.append("birthDate", payload.birthDate);
  }
  if (payload.avatar?.uri) {
    formData.append("avatar", {
      uri: payload.avatar.uri,
      name: payload.avatar.name || `avatar_${Date.now()}.jpg`,
      type: payload.avatar.type || "image/jpeg",
    } as any);
  }

  return await patch<UserProfileResponse>("/users/me", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
    timeout: 30000,
  });
};

/**
 * Đổi mật khẩu tài khoản hiện tại
 * Phù hợp với:
 * @PatchMapping("/me/password")
 */
export const changePassword = async (
  payload: ChangePasswordRequest,
): Promise<ApiResponse<string>> => {
  return await patch<string>("/users/me/password", payload);
};

/**
 * Gửi yêu cầu nâng cấp lên Cứu hộ viên bằng cách tải lên ảnh CCCD (multipart/form-data)
 * Phù hợp với Controller Backend:
 * @PatchMapping(value = "/upgrade-rescuer-request/{userId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
 */
export const upgradeToRescuer = async (
  userIdOrPayload: string | UpgradeRescuerRequest,
  optionalFile?: RescuerCccdFile,
): Promise<ApiResponse<boolean>> => {
  let userId: string;
  let file: RescuerCccdFile | undefined;

  if (typeof userIdOrPayload === "string") {
    userId = userIdOrPayload;
    file = optionalFile;
  } else {
    userId = userIdOrPayload.id;
    file = userIdOrPayload.file;
  }

  if (!file?.uri) {
    throw new Error("Vui lòng cung cấp hình ảnh CCCD để tiếp tục.");
  }

  const formData = new FormData();
  formData.append("cccdImage", {
    uri: file.uri,
    name: file.name || `cccd_${Date.now()}.jpg`,
    type: file.type || "image/jpeg",
  } as any);

  const data = await patch<boolean>(
    `/users/upgrade-rescuer-request/${userId}`,
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 30000,
    },
  );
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

