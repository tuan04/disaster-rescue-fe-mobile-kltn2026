import { teamQueryKeys } from "@/hooks/queries/useRescueTeamQueries";
import { userQueryKeys } from "@/hooks/queries/useUserQueries";
import { refreshSessionTokens } from "@/services/api";
import type { NotificationSocketMessage } from "@/types/notification";
import type { QueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";

export function handleTeamSocketNotification(
  message: NotificationSocketMessage,
  queryClient: QueryClient,
) {
  if (!message?.type) return;

  switch (message.type) {
    case "RESCUE_ASSIGNED":
    case "RESCUE_ACCEPTED":
    case "RESCUE_REJECTED":
      // Toast và danh sách thông báo được cập nhật ở useNotificationSocket.
      // Các màn hình nhiệm vụ dùng nhiều query key riêng biệt.
      void queryClient.invalidateQueries({ queryKey: ["pendingAssignments"] });
      void queryClient.invalidateQueries({ queryKey: ["activeMissionByTeam"] });
      void queryClient.invalidateQueries({ queryKey: ["activeAssignmentByRequest"] });
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
      void queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      break;

    case "TEAM_APPROVED":
      Toast.show({
        type: "success",
        text1: message?.title || "Đội cứu hộ đã được phê duyệt!",
        text2: message?.content || "Đội cứu hộ của bạn đã được duyệt và sẵn sàng hoạt động.",
      });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: userQueryKeys.profile });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
      void refreshSessionTokens();
      break;

    case "TEAM_REJECTED":
      Toast.show({
        type: "error",
        text1: message?.title || "Yêu cầu tạo đội bị từ chối",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
      break;

    case "TEAM_INVITED":
      Toast.show({
        type: "info",
        text1: message?.title || "Lời mời tham gia đội cứu hộ",
        text2: message?.content || "Bạn vừa nhận được một lời mời tham gia đội cứu hộ mới.",
      });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myInvitations });
      break;

    case "TEAM_INVITATION_ACCEPTED":
      Toast.show({
        type: "success",
        text1: message?.title || "Thành viên đã gia nhập đội",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "members"] });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
      break;

    case "TEAM_INVITATION_DECLINED":
      Toast.show({
        type: "info",
        text1: message?.title || "Thành viên từ chối lời mời",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "members"] });
      break;

    case "TEAM_JOIN_REQUESTED":
      Toast.show({
        type: "info",
        text1: message?.title || "Yêu cầu gia nhập đội mới",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "members"] });
      break;

    case "TEAM_JOIN_APPROVED":
      Toast.show({
        type: "success",
        text1: message?.title || "Yêu cầu gia nhập đã được duyệt!",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myInvitations });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
      break;

    case "TEAM_JOIN_REJECTED":
      Toast.show({
        type: "error",
        text1: message?.title || "Yêu cầu gia nhập bị từ chối",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myInvitations });
      break;

    case "TEAM_MEMBER_REMOVED":
      Toast.show({
        type: "info",
        text1: message?.title || "Thông báo rời đội cứu hộ",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "members"] });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
      break;

    case "TEAM_LEADER_TRANSFERRED":
      Toast.show({
        type: "success",
        text1: message?.title || "Bổ nhiệm Đội trưởng mới",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: userQueryKeys.profile });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "members"] });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
      void refreshSessionTokens();
      break;

    case "TEAM_DISBANDED":
      Toast.show({
        type: "info",
        text1: message?.title || "Đội cứu hộ đã giải tán",
        text2: message?.content,
      });
      queryClient.invalidateQueries({ queryKey: teamQueryKeys.myActiveTeam });
      queryClient.invalidateQueries({ queryKey: userQueryKeys.profile });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "members"] });
      queryClient.invalidateQueries({ queryKey: ["rescueTeam", "activeList"] });
      void refreshSessionTokens();
      break;

    default:
      break;
  }
}
