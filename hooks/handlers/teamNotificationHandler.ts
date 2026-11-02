import { teamQueryKeys } from "@/hooks/queries/useRescueTeamQueries";
import type { QueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";

/**
 * Handler chuyên biệt xử lý các sự kiện thời gian thực liên quan đến Đội cứu hộ
 */
export function handleTeamSocketNotification(
  message: any,
  queryClient: QueryClient,
) {
  if (!message?.type) return;

  if (message.type === "TEAM_APPROVED") {
    Toast.show({
      type: "success",
      text1: message?.title || "Đội cứu hộ đã được phê duyệt!",
      text2:
        message?.content ||
        "Đội cứu hộ của bạn đã được Ban quản lý duyệt và sẵn sàng hoạt động.",
    });
    queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
    queryClient.invalidateQueries({
      queryKey: ["rescueTeam", "activeList"],
    });
  } else if (message.type === "TEAM_REJECTED") {
    Toast.show({
      type: "error",
      text1: message?.title || "Yêu cầu tạo đội bị từ chối",
      text2: message?.content,
    });
    queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
  }
}
