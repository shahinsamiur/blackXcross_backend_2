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
  role: "MEMBER" | "ADMIN";
}

export interface ConversationResponse {
  id: string;
  type: "DIRECT" | "GROUP";
  name: string | null;
  avatarUrl: string | null;
  onlyAdminsCanAddMembers: boolean;
  participants: ConversationParticipantResponse[];
  lastMessage: MessageResponse | null;
  unreadCount: number;
  updatedAt: Date;
}