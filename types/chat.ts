export type ChatSenderRole = "CITIZEN" | "RESCUER_TEAM";

export interface RescueChatMessage {
  id: string;
  rescueRequestId: string;
  assignmentId: string | null;
  senderKey: string;
  senderName: string;
  senderRole: ChatSenderRole;
  content: string;
  createdAt: string;
}

export interface RescueChatRoomResponse {
  rescueRequestId: string;
  assignmentId: string | null;
  teamName: string | null;
  mySenderKey: string;
  canSend: boolean;
  messages: RescueChatMessage[];
}

export interface SendRescueChatPayload {
  content: string;
}
