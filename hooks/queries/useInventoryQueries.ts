import {
  createTeamInventories,
  deleteTeamInventory,
  getItems,
  getTeamInventories,
  updateTeamInventories,
} from "@/services/inventory.service";
import type {
  CreateTeamMobileInventoryRequest,
  TeamMobileInventoryResponse,
  UpdateTeamMobileInventoryRequest,
} from "@/types/inventory";
import type { ItemFilterParams, ItemResponse } from "@/types/item";
import type { PageResponse } from "@/types/response";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const inventoryQueryKeys = {
  teamInventories: (teamId?: string) =>
    ["inventory", "team", teamId] as const,
  items: (params?: ItemFilterParams) =>
    ["inventory", "items", params] as const,
};

/**
 * Hook lấy danh sách vật phẩm trong kho lưu động của đội cứu hộ
 */
export function useTeamInventoriesQuery(
  teamId?: string,
  options?: { enabled?: boolean },
) {
  return useQuery<TeamMobileInventoryResponse[]>({
    queryKey: inventoryQueryKeys.teamInventories(teamId),
    queryFn: async () => {
      if (!teamId) return [];
      const res = await getTeamInventories(teamId);
      return res.data ?? [];
    },
    enabled: Boolean(teamId) && (options?.enabled ?? true),
    staleTime: 1000 * 30, // 30 giây
  });
}

/**
 * Hook lấy danh mục vật phẩm chung của hệ thống (phục vụ chọn thêm vật tư tự túc)
 */
export function useItemsQuery(
  params?: ItemFilterParams,
  options?: { enabled?: boolean },
) {
  return useQuery<PageResponse<ItemResponse>>({
    queryKey: inventoryQueryKeys.items(params),
    queryFn: async () => {
      const res = await getItems(params);
      return res.data;
    },
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 5, // 5 phút (danh mục ít thay đổi)
  });
}

/**
 * Hook mutation bổ sung danh sách vật tư vào kho lưu động của đội (hàng loạt)
 */
export function useCreateTeamInventoryMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateTeamMobileInventoryRequest) =>
      createTeamInventories(payload),
    onSuccess: () => {
      if (teamId) {
        queryClient.invalidateQueries({
          queryKey: inventoryQueryKeys.teamInventories(teamId),
        });
      }
    },
  });
}

/**
 * Hook mutation cập nhật số lượng vật tư kho đội hàng loạt
 */
export function useUpdateTeamInventoryMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateTeamMobileInventoryRequest[]) =>
      updateTeamInventories(payload),
    onSuccess: () => {
      if (teamId) {
        queryClient.invalidateQueries({
          queryKey: inventoryQueryKeys.teamInventories(teamId),
        });
      }
    },
  });
}

/**
 * Hook mutation xóa vật tư khỏi kho lưu động của đội
 */
export function useDeleteTeamInventoryMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteTeamInventory(id),
    onSuccess: () => {
      if (teamId) {
        queryClient.invalidateQueries({
          queryKey: inventoryQueryKeys.teamInventories(teamId),
        });
      }
    },
  });
}
