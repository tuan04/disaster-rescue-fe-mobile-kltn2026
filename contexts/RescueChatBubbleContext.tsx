import { getDeviceId } from "@/helpers/deviceId";
import { useActiveSyncedSOSQuery } from "@/hooks/queries";
import { useActiveMission } from "@/hooks/useActiveMission";
import { subscribe } from "@/services/socket";
import type { RootState } from "@/store";
import type { RescueChatMessage } from "@/types/chat";
import { router, usePathname } from "expo-router";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSelector } from "react-redux";

interface ActiveCitizenChatSession {
  requestId: string;
  peerTitle: string;
}

interface RescueChatBubbleContextValue {
  activeSession: ActiveCitizenChatSession | null;
  isDismissed: boolean;
  unreadCount: number;
  isOnChatScreen: boolean;
  dismissBubble: () => void;
  clearUnread: () => void;
  activateAndOpenChat: (requestId: string, peerTitle?: string) => void;
  syncActiveSessionTitle: (requestId: string, peerTitle: string) => void;
}

const RescueChatBubbleContext =
  createContext<RescueChatBubbleContextValue | null>(null);

export function useRescueChatBubble() {
  const ctx = useContext(RescueChatBubbleContext);
  if (!ctx) {
    throw new Error(
      "useRescueChatBubble must be used inside RescueChatBubbleProvider",
    );
  }
  return ctx;
}

export function RescueChatBubbleProvider({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const isOnChatScreen = pathname.includes("rescue-chat");
  const userId = useSelector((state: RootState) => state.auth?.user?.id);
  const { activeMission } = useActiveMission();
  const { data: activeSOSList } = useActiveSyncedSOSQuery();

  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [manualSession, setManualSession] =
    useState<ActiveCitizenChatSession | null>(null);
  const [dismissedRequestId, setDismissedRequestId] = useState<string | null>(
    null,
  );
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    getDeviceId()
      .then((id) => {
        if (mounted) setDeviceId(id);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Tìm ca SOS đang ở trạng thái ACCEPTED của thiết bị (phía người bị nạn)
  const acceptedCitizenSOS = useMemo(() => {
    const list = activeSOSList ?? [];
    return (
      list.find(
        (item) =>
          item.server_id &&
          item.rescue_status === "ACCEPTED" &&
          item.server_id !== activeMission?.request_id,
      ) ?? null
    );
  }, [activeSOSList, activeMission?.request_id]);

  // Ưu tiên session khớp ca ACCEPTED hiện tại; nếu user vừa mở từ rescue-team-tracking thì giữ peerTitle
  const activeSession = useMemo<ActiveCitizenChatSession | null>(() => {
    if (acceptedCitizenSOS?.server_id) {
      const serverId = acceptedCitizenSOS.server_id;
      const peerTitle =
        manualSession?.requestId === serverId && manualSession.peerTitle
          ? manualSession.peerTitle
          : "Đội cứu hộ";
      return { requestId: serverId, peerTitle };
    }
    if (
      manualSession &&
      manualSession.requestId !== activeMission?.request_id
    ) {
      return manualSession;
    }
    return null;
  }, [acceptedCitizenSOS, manualSession, activeMission?.request_id]);

  const activeRequestId = activeSession?.requestId ?? null;
  const mySenderKeyRef = useRef<string | null>(null);
  mySenderKeyRef.current = userId
    ? `user:${userId}`
    : deviceId
      ? `device:${deviceId}`
      : null;

  // Khi vào trang chat -> xóa số tin chưa đọc
  useEffect(() => {
    if (isOnChatScreen) {
      setUnreadCount(0);
    }
  }, [isOnChatScreen]);

  // Reset trạng thái khi đổi ca hoặc hết ca
  useEffect(() => {
    if (!activeRequestId) {
      setUnreadCount(0);
      setDismissedRequestId(null);
    }
  }, [activeRequestId]);

  // Lắng nghe tin nhắn mới realtime: nếu người dùng đã kéo xóa bong bóng thì tự kích hoạt lại
  useEffect(() => {
    if (!activeRequestId) return;

    return subscribe<RescueChatMessage>(
      `/topic/rescue-chat/${activeRequestId}`,
      (incoming) => {
        if (!incoming?.id) return;
        const myKey = mySenderKeyRef.current;
        if (myKey && incoming.senderKey === myKey) {
          return;
        }
        if (!pathnameRef.current.includes("rescue-chat")) {
          setUnreadCount((prev) => prev + 1);
          setDismissedRequestId((prev) =>
            prev === activeRequestId ? null : prev,
          );
        }
      },
    );
  }, [activeRequestId]);

  // Lắng nghe trạng thái ca cứu hộ để tự gỡ bong bóng khi hoàn thành hoặc hủy
  useEffect(() => {
    if (!activeRequestId) return;

    return subscribe<{ status?: string }>(
      `/topic/rescue-requests/${activeRequestId}/status`,
      (event) => {
        const status = event?.status?.toUpperCase();
        if (
          status === "COMPLETED" ||
          status === "SAFE" ||
          status === "CANCELED" ||
          status === "CANCELLED"
        ) {
          setManualSession((prev) =>
            prev?.requestId === activeRequestId ? null : prev,
          );
          setUnreadCount(0);
          setDismissedRequestId(null);
        }
      },
    );
  }, [activeRequestId]);

  const dismissBubble = useCallback(() => {
    if (activeRequestId) {
      setDismissedRequestId(activeRequestId);
    }
  }, [activeRequestId]);

  const clearUnread = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const syncActiveSessionTitle = useCallback(
    (requestId: string, peerTitle: string) => {
      if (!requestId || !peerTitle) return;
      setManualSession((prev) => {
        if (prev?.requestId === requestId && prev.peerTitle === peerTitle) {
          return prev;
        }
        return { requestId, peerTitle };
      });
    },
    [],
  );

  const activateAndOpenChat = useCallback(
    (requestId: string, peerTitle = "Đội cứu hộ") => {
      if (!requestId) return;
      setManualSession({ requestId, peerTitle });
      setDismissedRequestId(null);
      setUnreadCount(0);
      router.push({
        pathname: "/(pages)/rescue-chat",
        params: {
          requestId,
          peerTitle,
        },
      });
    },
    [],
  );

  const isDismissed =
    Boolean(activeRequestId) && dismissedRequestId === activeRequestId;

  const value = useMemo(
    () => ({
      activeSession,
      isDismissed,
      unreadCount,
      isOnChatScreen,
      dismissBubble,
      clearUnread,
      activateAndOpenChat,
      syncActiveSessionTitle,
    }),
    [
      activeSession,
      isDismissed,
      unreadCount,
      isOnChatScreen,
      dismissBubble,
      clearUnread,
      activateAndOpenChat,
      syncActiveSessionTitle,
    ],
  );

  return (
    <RescueChatBubbleContext.Provider value={value}>
      {children}
    </RescueChatBubbleContext.Provider>
  );
}
