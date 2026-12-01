import { prisma } from "../../lib/prisma.js";

const conversationInclude = (userId: string) => ({
  participants: {
    include: {
      user: { select: { id: true, name: true, username: true, avatar: true } },
    },
  },
  messages: { orderBy: { createdAt: "desc" as const }, take: 1 },
  _count: {
    select: {
      messages: { where: { senderId: { not: userId }, readAt: null } },
    },
  },
});

export const findConversationsByUserId = (userId: string) =>
  prisma.conversation.findMany({
    where: { participants: { some: { userId } } },
    include: conversationInclude(userId),
    orderBy: { updatedAt: "desc" as const },
  });

export const findDirectConversation = (userId: string, participantId: string) =>
  prisma.conversation.findFirst({
    where: {
      AND: [
        { participants: { some: { userId } } },
        { participants: { some: { userId: participantId } } },
      ],
    },
    include: conversationInclude(userId),
  });

export const createConversation = (userId: string, participantId: string) =>
  prisma.conversation.create({
    data: { participants: { create: [{ userId }, { userId: participantId }] } },
    include: conversationInclude(userId),
  });

export const userExists = async (id: string) =>
  (await prisma.user.count({ where: { id } })) > 0;

export const findParticipant = (conversationId: string, userId: string) =>
  prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });

export const findParticipantIds = async (conversationId: string) => {
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId },
    select: { userId: true },
  });
  return participants.map(({ userId }) => userId);
};

export const findConversationPartnerIds = async (userId: string) => {
  const partners = await prisma.conversationParticipant.findMany({
    where: {
      userId: { not: userId },
      conversation: { participants: { some: { userId } } },
    },
    select: { userId: true },
    distinct: ["userId"],
  });
  return partners.map(({ userId: partnerId }) => partnerId);
};

export const findMessagesByConversationId = (
  conversationId: string,
  take: number,
) =>
  prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" as const },
    take,
  });

export const findMessageById = (id: string) =>
  prisma.message.findUnique({ where: { id } });

export const createMessage = async (data: {
  conversationId: string;
  senderId: string;
  content: string;
  messageType?: "TEXT" | "IMAGE";
  attachmentUrl?: string;
}) => {
  const [message] = await prisma.$transaction([
    prisma.message.create({ data }),
    prisma.conversation.update({
      where: { id: data.conversationId },
      data: { updatedAt: new Date() },
    }),
  ]);
  return message;
};

export const markMessagesRead = (
  conversationId: string,
  readerId: string,
  upTo: Date,
  readAt: Date,
) =>
  prisma.message.updateMany({
    where: {
      conversationId,
      senderId: { not: readerId },
      readAt: null,
      createdAt: { lte: upTo },
    },
    data: { readAt },
  });

export const searchChatUsers = (
  userId: string,
  query: string,
  take: number,
) =>
  prisma.user.findMany({
    where: {
      id: { not: userId },
      status: "ACTIVE",
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { username: { contains: query, mode: "insensitive" } },
        { email: { equals: query, mode: "insensitive" } },
      ],
    },
    select: { id: true, name: true, username: true, avatar: true },
    take,
    orderBy: { createdAt: "desc" as const },
  });

  export const countMessages = (conversationId: string) =>
  prisma.message.count({ where: { conversationId } });