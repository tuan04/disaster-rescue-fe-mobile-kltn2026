import {
  getActiveSyncedSOSRequests,
  getAllSOSRequests,
  type CreateSOSInput,
  type MySOSRequestEntity,
} from "@/database/sos-request.repository";
import {
  confirmSOSSafe,
  submitSOSRequest,
  submitSOSUpdate,
  type SubmitSOSResult,
  type SubmitSOSUpdateResult,
  type UpdateSOSInput,
} from "@/services/sos-sync.service";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const sosQueryKeys = {
  all: ["my-sos-requests"] as const,
  activeSynced: ["active-synced-sos"] as const,
};

export interface UseMySOSRequestsOptions {
  enabled?: boolean;
}

/**
 * Hook truy vấn toàn bộ lịch sử yêu cầu cứu hộ SOS của thiết bị (lưu trong SQLite offline-first)
 */
export function useMySOSRequestsQuery(options?: UseMySOSRequestsOptions) {
  return useQuery<MySOSRequestEntity[]>({
    queryKey: sosQueryKeys.all,
    queryFn: getAllSOSRequests,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook truy vấn danh sách các yêu cầu SOS đã đồng bộ máy chủ và đang active
 * Thường dùng cho polling/watcher theo dõi trạng thái ca cứu hộ
 */
export function useActiveSyncedSOSQuery(options?: {
  enabled?: boolean;
  refetchInterval?: number;
}) {
  return useQuery<MySOSRequestEntity[]>({
    queryKey: sosQueryKeys.activeSynced,
    queryFn: getActiveSyncedSOSRequests,
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval ?? 15000,
  });
}

export function useConfirmSOSSafeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: confirmSOSSafe,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sosQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: sosQueryKeys.activeSynced });
      queryClient.invalidateQueries({ queryKey: ["mapPoints"] });
    },
  });
}

/** Cập nhật số điện thoại và nội dung, hỗ trợ lưu ngoại tuyến. */
export function useUpdateSOSMutation() {
  const queryClient = useQueryClient();

  return useMutation<SubmitSOSUpdateResult, Error, UpdateSOSInput>({
    networkMode: "always",
    retry: false,
    mutationFn: async (input: UpdateSOSInput) => {
      return await submitSOSUpdate(input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sosQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: sosQueryKeys.activeSynced });
      queryClient.invalidateQueries({ queryKey: ["mapPoints"] });
    },
  });
}

/**
 * Mutation gửi yêu cầu cứu hộ khẩn cấp SOS (hỗ trợ cả Online và Offline)
 */
export function useSubmitSOSMutation() {
  const queryClient = useQueryClient();

  return useMutation<SubmitSOSResult, Error, CreateSOSInput>({
    networkMode: "always",
    mutationFn: submitSOSRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sosQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: sosQueryKeys.activeSynced });
      queryClient.invalidateQueries({ queryKey: ["mapPoints"] });
    },
  });
}

