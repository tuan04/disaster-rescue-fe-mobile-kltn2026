import type {
  CreateTeamMobileInventoryRequest,
  TeamMobileInventoryResponse,
  UpdateTeamMobileInventoryRequest,
} from "@/types/inventory";
import type { ItemFilterParams, ItemResponse } from "@/types/item";
import type { ApiResponse, PageResponse } from "@/types/response";
import { del, get, patch, post } from "./api";

/**
 * Lấy danh sách toàn bộ vật phẩm trong kho lưu động của một đội cứu hộ
 */
export const getTeamInventories = async (
  teamId: string,
): Promise<ApiResponse<TeamMobileInventoryResponse[]>> => {
  return await get<TeamMobileInventoryResponse[]>(`/inventories/teams/${teamId}`);
};

/**
 * Bổ sung danh sách vật phẩm vào kho lưu động của đội (hỗ trợ additive upsert ở backend)
 */
export const createTeamInventories = async (
  payload: CreateTeamMobileInventoryRequest,
): Promise<ApiResponse<TeamMobileInventoryResponse[]>> => {
  return await post<TeamMobileInventoryResponse[]>("/inventories/teams", payload);
};

/**
 * Cập nhật số lượng vật phẩm trong kho lưu động hàng loạt
 */
export const updateTeamInventories = async (
  payload: UpdateTeamMobileInventoryRequest[],
): Promise<ApiResponse<TeamMobileInventoryResponse[]>> => {
  return await patch<TeamMobileInventoryResponse[]>("/inventories/teams", payload);
};

/**
 * Xóa mềm vật phẩm khỏi kho lưu động của đội
 */
export const deleteTeamInventory = async (
  id: string,
): Promise<ApiResponse<void>> => {
  return await del<void>(`/inventories/teams/${id}`);
};

/**
 * Lấy danh mục vật phẩm cứu trợ chung của hệ thống (hỗ trợ tìm kiếm theo tên và phân trang)
 */
export const getItems = async (
  params?: ItemFilterParams,
): Promise<ApiResponse<PageResponse<ItemResponse>>> => {
  return await get<PageResponse<ItemResponse>>("/items", { params });
};
