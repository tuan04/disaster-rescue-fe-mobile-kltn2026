import { ApiResponse } from "@/types/response";
import type {
  RescuerCccdFile,
  UpgradeRescuerRequest,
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

