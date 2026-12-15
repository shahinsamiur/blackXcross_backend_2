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

export const findConversationById = (id: string, userId: string) =>
  prisma.conversation.findUnique({
    where: { id },
    include: conversationInclude(userId),
  });

export const findDirectConversation = (userId: string, participantId: string) =>
  prisma.conversation.findFirst({
    where: {
      AND: [
        { type: "DIRECT" },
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

export const createGroupConversation = (
  creatorId: string,
  data: {
    name: string;
    avatar?: string;
    isPrivate: boolean;
    memberIds: string[];
  },
) =>
  prisma.conversation.create({
    data: {
      type: "GROUP",
      name: data.name,
      avatar: data.avatar,
      isPrivate: data.isPrivate,
      participants: {
        create: [
          { userId: creatorId, role: "ADMIN" },
          ...data.memberIds.map((userId) => ({
            userId,
            role: "MEMBER" as const,
          })),
        ],
      },
    },
    include: conversationInclude(creatorId),
  });

export const updateConversation = (
  id: string,
  userId: string,
  data: {
    name?: string;
    avatar?: string;
    onlyAdminsCanAddMembers?: boolean;
    isPrivate?: boolean;
  },
) =>
  prisma.conversation.update({
    where: { id },
    data,
    include: conversationInclude(userId),
  });

export const findCommunityGroups = (userId: string) =>
  prisma.conversation.findMany({
    where: {
      type: "GROUP",
      OR: [{ isPrivate: false }, { participants: { some: { userId } } }],
    },
    orderBy: { updatedAt: "desc" as const },
    select: {
      id: true,
      name: true,
      avatar: true,
      isPrivate: true,
      _count: { select: { participants: true } },
      participants: { where: { userId }, select: { userId: true } },
    },
  });

export const deleteConversation = (id: string) =>
  prisma.conversation.delete({ where: { id } });

export const userExists = async (id: string) =>
  (await prisma.user.count({ where: { id } })) > 0;

export const findActiveUserIds = async (ids: string[]) => {
  const users = await prisma.user.findMany({
    where: { id: { in: ids }, status: "ACTIVE" },
    select: { id: true },
  });
  return users.map(({ id }) => id);
};

export const findParticipant = (conversationId: string, userId: string) =>
  prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    include: {
      conversation: { select: { type: true, onlyAdminsCanAddMembers: true } },
    },
  });

export const findParticipantIds = async (conversationId: string) => {
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId },
    select: { userId: true },
  });
  return participants.map(({ userId }) => userId);
};

export const findOtherParticipants = (
  conversationId: string,
  excludedUserId: string,
) =>
  prisma.conversationParticipant.findMany({
    where: { conversationId, userId: { not: excludedUserId } },
    orderBy: { joinedAt: "asc" as const },
    select: { userId: true, role: true },
  });

export const addParticipants = (conversationId: string, userIds: string[]) =>
  prisma.conversationParticipant.createMany({
    data: userIds.map((userId) => ({ conversationId, userId })),
    skipDuplicates: true,
  });

export const removeParticipant = (conversationId: string, userId: string) =>
  prisma.conversationParticipant.delete({
    where: { conversationId_userId: { conversationId, userId } },
  });

export const updateParticipantRole = (
  conversationId: string,
  userId: string,
  role: "MEMBER" | "ADMIN",
) =>
  prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { role },
  });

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

export const searchChatUsers = (userId: string, query: string, take: number) =>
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
export const countUnreadGroupMessages = (
  conversationId: string,
  userId: string,
  since: Date,
) =>
  prisma.message.count({
    where: {
      conversationId,
      senderId: { not: userId },
      createdAt: { gt: since },
    },
  });

export const advanceLastRead = (
  conversationId: string,
  userId: string,
  upTo: Date,
) =>
  prisma.conversationParticipant.updateMany({
    where: { conversationId, userId, lastReadAt: { lt: upTo } },
    data: { lastReadAt: upTo },
  });


  const contactUserSelect = {
  id: true,
  name: true,
  username: true,
  avatar: true,
};

export const findDirectContactConversations = (userId: string) =>
  prisma.conversation.findMany({
    where: { type: "DIRECT", participants: { some: { userId } } },
    select: {
      id: true,
      updatedAt: true,
      participants: {
        where: { userId: { not: userId }, user: { status: "ACTIVE" } },
        select: { user: { select: contactUserSelect } },
      },
    },
  });

export const findFollowingUsers = (userId: string) =>
  prisma.follow.findMany({
    where: { followerId: userId, following: { status: "ACTIVE" } },
    select: { following: { select: contactUserSelect } },
  });