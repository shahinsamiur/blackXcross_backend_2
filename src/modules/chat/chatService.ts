import AppError from "../../shared/utils/AppError.js";
import { emitToUser } from "../../lib/socket.js";
import * as chatRepository from "./chatRepository.js";
import { isUserOnline } from "./chatSocket.js";
import { ConversationResponse } from "./chatTypes.js";
import { NotificationType } from "../../../generated/prisma/client.js";
import * as notificationService from "../notification/notificationService.js";
const MESSAGE_PAGE_SIZE = 100;
const USER_SEARCH_LIMIT = 8;

type ConversationRecord = Awaited<
  ReturnType<typeof chatRepository.createConversation>
>;

const toConversationResponse = (
  conversation: ConversationRecord,
): ConversationResponse => ({
  id: conversation.id,
  participants: conversation.participants.map(({ user }) => ({
    id: user.id,
    username: user.username ?? user.name,
    avatarUrl: user.avatar ?? null,
    isOnline: isUserOnline(user.id),
  })),
  lastMessage: conversation.messages[0] ?? null,
  unreadCount: conversation._count.messages,
  updatedAt: conversation.updatedAt,
});

const assertParticipant = async (conversationId: string, userId: string) => {
  const participant = await chatRepository.findParticipant(
    conversationId,
    userId,
  );
  if (!participant) throw new AppError("Conversation not found", 404);
};

export const getConversations = async (userId: string) => {
  const conversations = await chatRepository.findConversationsByUserId(userId);
  return conversations.map(toConversationResponse);
};

export const createConversation = async (
  userId: string,
  participantId: string,
) => {
  if (participantId === userId) {
    throw new AppError("You cannot start a conversation with yourself", 400);
  }
  if (!(await chatRepository.userExists(participantId))) {
    throw new AppError("User not found", 404);
  }

  const existing = await chatRepository.findDirectConversation(
    userId,
    participantId,
  );
  const conversation =
    existing ??
    (await chatRepository.createConversation(userId, participantId));
  return toConversationResponse(conversation);
};

export const getMessages = async (conversationId: string, userId: string) => {
  await assertParticipant(conversationId, userId);
  const messages = await chatRepository.findMessagesByConversationId(
    conversationId,
    MESSAGE_PAGE_SIZE,
  );
  return messages.reverse();
};

export const sendMessage = async (
  conversationId: string,
  userId: string,
  content: string,
  attachmentUrl?: string,
) => {
  await assertParticipant(conversationId, userId);
  if (!content && !attachmentUrl) {
    throw new AppError("Message cannot be empty", 400);
  }

  const isFirstMessage =
    (await chatRepository.countMessages(conversationId)) === 0;

  const message = await chatRepository.createMessage({
    conversationId,
    senderId: userId,
    content,
    ...(attachmentUrl ? { messageType: "IMAGE" as const, attachmentUrl } : {}),
  });

  const participantIds =
    await chatRepository.findParticipantIds(conversationId);
  participantIds.forEach((participantId) =>
    emitToUser(participantId, "message:new", message),
  );

  if (isFirstMessage) {
    await Promise.all(
      participantIds
        .filter((participantId) => participantId !== userId)
        .map((recipientId) =>
          notificationService.notifyUser({
            userId: recipientId,
            actorId: userId,
            type: NotificationType.MESSAGE,
            title: "sent you a message",
            referenceId: conversationId,
            referenceType: "CONVERSATION",
          }),
        ),
    );
  }

  return message;
};

export const markAsRead = async (messageId: string, userId: string) => {
  const message = await chatRepository.findMessageById(messageId);
  if (!message) throw new AppError("Message not found", 404);

  await assertParticipant(message.conversationId, userId);
  if (message.senderId === userId) {
    throw new AppError("You cannot mark your own message as read", 400);
  }

  const readAt = new Date();
  const { count } = await chatRepository.markMessagesRead(
    message.conversationId,
    userId,
    message.createdAt,
    readAt,
  );
  if (count === 0) return;

  emitToUser(message.senderId, "message:read", {
    conversationId: message.conversationId,
    messageId,
    readerId: userId,
    readAt,
  });
};

export const searchUsers = async (userId: string, query: string) => {
  const users = await chatRepository.searchChatUsers(
    userId,
    query,
    USER_SEARCH_LIMIT,
  );
  return users.map((user) => ({
    id: user.id,
    name: user.name,
    username: user.username ?? user.name,
    avatar: user.avatar,
  }));
};
