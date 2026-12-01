export interface MessageResponse {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  messageType: "TEXT" | "IMAGE" | "DOCUMENT" | "VIDEO" | "CASE_LINK";
  attachmentUrl: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface ConversationParticipantResponse {
  id: string;
  username: string;
  avatarUrl: string | null;
  isOnline: boolean;
}

export interface ConversationResponse {
  id: string;
  participants: ConversationParticipantResponse[];
  lastMessage: MessageResponse | null;
  unreadCount: number;
  updatedAt: Date;
}