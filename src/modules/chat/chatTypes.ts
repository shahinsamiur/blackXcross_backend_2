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

export interface CommunityGroupResponse {
  id: string;
  name: string;
  avatarUrl: string | null;
  isPrivate: boolean;
  memberCount: number;
  isMember: boolean;
}