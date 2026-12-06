import type {
  RescueChatMessage,
  RescueChatRoomResponse,
  SendRescueChatPayload,
} from "@/types/chat";
import type { ApiResponse } from "@/types/response";
import { get, post } from "./api";

export const getRescueChatMessages = async (
  requestId: string,
): Promise<ApiResponse<RescueChatRoomResponse>> => {
  return await get<RescueChatRoomResponse>(
    `/notifications/rescue-chats/${requestId}/messages`,
  );
};

export const sendRescueChatMessage = async (
  requestId: string,
  payload: SendRescueChatPayload,
): Promise<ApiResponse<RescueChatMessage>> => {
  return await post<RescueChatMessage>(
    `/notifications/rescue-chats/${requestId}/messages`,
    payload,
  );
};
