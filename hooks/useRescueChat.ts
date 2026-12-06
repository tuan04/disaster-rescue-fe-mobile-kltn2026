import {
  getRescueChatMessages,
  sendRescueChatMessage,
} from "@/services/chat.service";
import { subscribe, websocketService } from "@/services/socket";
import type { RescueChatMessage } from "@/types/chat";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";

export const rescueChatQueryKey = (requestId?: string | null) =>
  ["rescueChat", requestId] as const;

function mergeUniqueMessages(
  base: RescueChatMessage[],
  incoming: RescueChatMessage[],
): RescueChatMessage[] {
  const byId = new Map<string, RescueChatMessage>();
  for (const msg of base) {
    if (msg?.id) byId.set(msg.id, msg);
  }
  for (const msg of incoming) {
    if (msg?.id) byId.set(msg.id, msg);
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

export function useRescueChat(requestId?: string | null) {
  const queryClient = useQueryClient();
  const [liveMessages, setLiveMessages] = useState<RescueChatMessage[]>([]);
  const [closedReason, setClosedReason] = useState<string | null>(null);
  const [isSocketConnected, setIsSocketConnected] = useState<boolean>(
    websocketService.isConnected(),
  );

  // Reset trạng thái cục bộ khi đổi ca cứu hộ
  useEffect(() => {
    setLiveMessages([]);
    setClosedReason(null);
  }, [requestId]);

  useEffect(() => {
    return websocketService.onConnectionChange(setIsSocketConnected);
  }, []);

  const {
    data: roomData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: rescueChatQueryKey(requestId),
    queryFn: async () => {
      if (!requestId) return null;
      const res = await getRescueChatMessages(requestId);
      return res.data ?? null;
    },
    enabled: Boolean(requestId),
    retry: 1,
    staleTime: 0,
  });

  // Lắng nghe tin nhắn mới realtime từ notification-service
  useEffect(() => {
    if (!requestId) return;

    return subscribe<RescueChatMessage>(
      `/topic/rescue-chat/${requestId}`,
      (incoming) => {
        if (!incoming?.id) return;
        setLiveMessages((prev) => mergeUniqueMessages(prev, [incoming]));
      },
    );
  }, [requestId]);

  // Lắng nghe trạng thái ca cứu hộ để tự khóa chat khi hoàn thành hoặc hủy
  useEffect(() => {
    if (!requestId) return;

    return subscribe<{ status?: string }>(
      `/topic/rescue-requests/${requestId}/status`,
      (event) => {
        const status = event?.status?.toUpperCase();
        if (status === "COMPLETED" || status === "SAFE") {
          setClosedReason("Ca cứu hộ đã hoàn thành. Đoạn chat đã được đóng.");
        } else if (status === "CANCELED" || status === "CANCELLED") {
          setClosedReason("Ca cứu hộ đã bị hủy. Đoạn chat đã được đóng.");
        }
      },
    );
  }, [requestId]);

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!requestId) {
        throw new Error("Không tìm thấy mã ca cứu hộ");
      }
      const res = await sendRescueChatMessage(requestId, { content });
      return res.data;
    },
    onSuccess: (created) => {
      if (created?.id) {
        setLiveMessages((prev) => mergeUniqueMessages(prev, [created]));
      }
    },
    onError: (err: any) => {
      const status = err?.response?.status ?? err?.status;
      if (status === 409 || status === 404) {
        setClosedReason(
          err?.message ||
            "Ca cứu hộ đã kết thúc hoặc bị hủy, không thể gửi thêm tin nhắn.",
        );
        void queryClient.invalidateQueries({
          queryKey: rescueChatQueryKey(requestId),
        });
      }
    },
  });

  const messages = useMemo(
    () => mergeUniqueMessages(roomData?.messages ?? [], liveMessages),
    [roomData?.messages, liveMessages],
  );

  const canSend = Boolean(roomData?.canSend && !closedReason && !isError);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || !canSend || sendMutation.isPending) return false;
      await sendMutation.mutateAsync(trimmed);
      return true;
    },
    [canSend, sendMutation],
  );

  const errorMessage =
    (error as any)?.message ||
    "Không thể tải cuộc trò chuyện. Ca cứu hộ có thể chưa được tiếp nhận hoặc đã kết thúc.";

  return {
    messages,
    mySenderKey: roomData?.mySenderKey ?? null,
    teamName: roomData?.teamName ?? null,
    canSend,
    closedReason,
    isLoading,
    isError,
    errorMessage,
    isSending: sendMutation.isPending,
    isSocketConnected,
    sendMessage,
    refetch,
  };
}
