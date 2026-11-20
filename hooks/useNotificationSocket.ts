import { websocketService } from "@/services/socket";
import type { AppDispatch, RootState } from "@/store";
import { addNotification } from "@/store/notificationSlice";
import type { NotificationSocketMessage } from "@/types/notification";
import { handleTeamSocketNotification } from "@/hooks/handlers/teamNotificationHandler";
import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { Alert } from "react-native";
import Toast from "react-native-toast-message";
import { useDispatch, useSelector } from "react-redux";

export function useNotificationSocket() {
  const dispatch = useDispatch<AppDispatch>();
  const queryClient = useQueryClient();

  const user = useSelector((state: RootState) => state.auth?.user);



  // Lấy danh sách thông báo, số lượng chưa đọc, cảnh báo hiện tại và trạng thái kết nối từ notificationSlice
  const { notifications, unreadCount, currentAlert } = useSelector(
    (state: RootState) => state.notification,
  );

  useEffect(() => {
    void websocketService.connect();
  }, [user?.id]);

  useEffect(() => {
    const handleIncomingNotification = async (
      message: NotificationSocketMessage,
      sourceTopic: string,
    ) => {
      if (__DEV__) {
        console.log(
          `[STOMP WS] 📥 Notification from ${sourceTopic}:`,
          message?.title,
        );
      }

      dispatch(addNotification(message));
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });

      Toast.show({
        type: message.type === "SOS_ALERT" ? "warning" : "info",
        text1: message.title || "Thông báo mới",
        text2: message.content,
        position: "top",
        visibilityTime: 6000,
      });

      try {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning,
        );
      } catch {
        // Bỏ qua lỗi nếu chạy trên nền tảng không hỗ trợ rung
      }

      // 1. Chuyển giao xử lý các sự kiện chuyên biệt của Đội cứu hộ
      handleTeamSocketNotification(message, queryClient);

      // 2. Cập nhật vào danh sách thông báo chung
      dispatch(addNotification(message));
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };

    const unsubs: (() => void)[] = [];


    if (user?.id) {
      const destination = `/topic/notifications/${user.id}`;

      unsubs.push(
        websocketService.subscribe<NotificationSocketMessage>(
          destination,
          (message) => {
            void handleIncomingNotification(message, destination);
          },
        ),
      );
    }

    if (user?.teamId) {
      unsubs.push(
        websocketService.subscribe<NotificationSocketMessage>(
          `/topic/notifications/${user.teamId}`,
          (message) => {
            void handleIncomingNotification(
              message,
              `/topic/notifications/${user.teamId}`,
            );
          },
        ),
      );
    }

    unsubs.push(
      websocketService.subscribe<NotificationSocketMessage>(
        "/topic/sos-alerts",
        (message) => handleIncomingNotification(message, "/topic/sos-alerts"),
      ),
    );

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [dispatch, queryClient, user?.teamId, user?.id]);

  // Trả về các giá trị cần thiết cho các component giao diện sử dụng
  return {
    notifications, // Danh sách thông báo
    unreadCount, // Số thông báo chưa đọc
    currentAlert, // Cảnh báo khẩn cấp đang nổi bật (nếu có)
  };
}
