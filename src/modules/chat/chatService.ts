import AppError from "../../shared/utils/AppError.js";
import { emitToUser } from "../../lib/socket.js";
import * as chatRepository from "./chatRepository.js";
import { isUserOnline } from "./chatSocket.js";
import { ContactResponse, ConversationResponse } from "./chatTypes.js";
import {
  ConversationType,
  NotificationType,
  ParticipantRole,
} from "../../../generated/prisma/client.js";
import * as notificationService from "../notification/notificationService.js";
const MESSAGE_PAGE_SIZE = 100;
const USER_SEARCH_LIMIT = 8;
const MAX_GROUP_MEMBERS = 50;
const CONTACTS_LIMIT = 10;

type ConversationRecord = Awaited<
  ReturnType<typeof chatRepository.createConversation>
>;

type ConversationEvent = "conversation:updated" | "conversation:removed";

const toConversationResponse = (
  conversation: ConversationRecord,
  groupUnreadCount = 0,
): ConversationResponse => ({
  id: conversation.id,
  type: conversation.type,
  name: conversation.name,
  avatarUrl: conversation.avatar,
  onlyAdminsCanAddMembers: conversation.onlyAdminsCanAddMembers,
  isPrivate: conversation.isPrivate,
  participants: conversation.participants.map(({ user, role }) => ({
    id: user.id,
    username: user.username ?? user.name,
    avatarUrl: user.avatar ?? null,
    isOnline: isUserOnline(user.id),
    role,
  })),
  lastMessage: conversation.messages[0] ?? null,
  unreadCount:
    conversation.type === ConversationType.GROUP
      ? groupUnreadCount
      : conversation._count.messages,
  updatedAt: conversation.updatedAt,
});

const emitConversationEvent = (
  userIds: string[],
  event: ConversationEvent,
  conversationId: string,
) => userIds.forEach((id) => emitToUser(id, event, { conversationId }));

const assertParticipant = async (conversationId: string, userId: string) => {
  const participant = await chatRepository.findParticipant(
    conversationId,
    userId,
  );
  if (!participant) throw new AppError("Conversation not found", 404);
  return participant;
};

const assertGroupMember = async (conversationId: string, userId: string) => {
  const participant = await assertParticipant(conversationId, userId);
  if (participant.conversation.type !== ConversationType.GROUP) {
    throw new AppError("This is not a group conversation", 400);
  }
  return participant;
};

const assertGroupAdmin = async (conversationId: string, userId: string) => {
  const participant = await assertGroupMember(conversationId, userId);
  if (participant.role !== ParticipantRole.ADMIN) {
    throw new AppError("Only group admins can do this", 403);
  }
  return participant;
};

const assertActiveUsers = async (userIds: string[]) => {
  const activeIds = await chatRepository.findActiveUserIds(userIds);
  if (activeIds.length !== userIds.length) {
    throw new AppError("One or more users were not found", 404);
  }
};
const notifyGroupActivity = (
  userIds: string[],
  actorId: string,
  title: string,
  groupName: string | null,
  conversationId: string,
) =>
  Promise.all(
    userIds.map((recipientId) =>
      notificationService.notifyUser({
        userId: recipientId,
        actorId,
        type: NotificationType.GROUP_ACTIVITY,
        title,
        message: groupName ?? "Group chat",
        referenceId: conversationId,
        referenceType: "CONVERSATION",
      }),
    ),
  );
const getConversationResponse = async (
  conversationId: string,
  userId: string,
) => {
  const conversation = await chatRepository.findConversationById(
    conversationId,
    userId,
  );
  if (!conversation) throw new AppError("Conversation not found", 404);
  return toConversationResponse(conversation);
};

const getGroupUnreadCounts = async (
  conversations: ConversationRecord[],
  userId: string,
) => {
  const entries = await Promise.all(
    conversations
      .filter(({ type }) => type === ConversationType.GROUP)
      .map(async (conversation) => {
        const self = conversation.participants.find(
          (participant) => participant.userId === userId,
        );
        const count = await chatRepository.countUnreadGroupMessages(
          conversation.id,
          userId,
          self?.lastReadAt ?? new Date(0),
        );
        return [conversation.id, count] as const;
      }),
  );
  return new Map(entries);
};

export const getConversations = async (userId: string) => {
  const conversations = await chatRepository.findConversationsByUserId(userId);
  const groupUnreadCounts = await getGroupUnreadCounts(conversations, userId);
  return conversations.map((conversation) =>
    toConversationResponse(
      conversation,
      groupUnreadCounts.get(conversation.id),
    ),
  );
};
export const getCommunityGroups = async (userId: string) => {
  const groups = await chatRepository.findCommunityGroups(userId);
  return groups.map((group) => ({
    id: group.id,
    name: group.name ?? "Group chat",
    avatarUrl: group.avatar,
    isPrivate: group.isPrivate,
    memberCount: group._count.participants,
    isMember: group.participants.length > 0,
  }));
};

export const joinGroup = async (conversationId: string, userId: string) => {
  const conversation = await chatRepository.findConversationById(
    conversationId,
    userId,
  );
  if (
    !conversation ||
    conversation.type !== ConversationType.GROUP ||
    conversation.isPrivate
  ) {
    throw new AppError("Group not found", 404);
  }
  if (conversation.participants.some((member) => member.userId === userId)) {
    throw new AppError("You are already a member of this group", 409);
  }
  if (conversation.participants.length >= MAX_GROUP_MEMBERS) {
    throw new AppError(
      `A group can have at most ${MAX_GROUP_MEMBERS} members`,
      400,
    );
  }

  await chatRepository.addParticipants(conversationId, [userId]);
  const participantIds =
    await chatRepository.findParticipantIds(conversationId);
  emitConversationEvent(participantIds, "conversation:updated", conversationId);
  return getConversationResponse(conversationId, userId);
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

export const createGroup = async (
  userId: string,
  name: string,
  memberIds: string[],
  isPrivate: boolean,
  avatarUrl?: string,
) => {
  const uniqueMemberIds = [...new Set(memberIds)].filter((id) => id !== userId);
  if (uniqueMemberIds.length === 0) {
    throw new AppError("Select at least one other member", 400);
  }
  if (uniqueMemberIds.length + 1 > MAX_GROUP_MEMBERS) {
    throw new AppError(
      `A group can have at most ${MAX_GROUP_MEMBERS} members`,
      400,
    );
  }
  await assertActiveUsers(uniqueMemberIds);

  const conversation = await chatRepository.createGroupConversation(userId, {
    name,
    avatar: avatarUrl,
    isPrivate,
    memberIds: uniqueMemberIds,
  });
  emitConversationEvent(
    uniqueMemberIds,
    "conversation:updated",
    conversation.id,
  );
  await notifyGroupActivity(
    uniqueMemberIds,
    userId,
    "added you to a group",
    conversation.name,
    conversation.id,
  );
  return toConversationResponse(conversation);
};

export const updateGroup = async (
  conversationId: string,
  userId: string,
  updates: {
    name?: string;
    onlyAdminsCanAddMembers?: boolean;
    isPrivate?: boolean;
  },
  avatarUrl?: string,
) => {
  await assertGroupAdmin(conversationId, userId);

  const data = {
    ...(updates.name !== undefined ? { name: updates.name } : {}),
    ...(updates.onlyAdminsCanAddMembers !== undefined
      ? { onlyAdminsCanAddMembers: updates.onlyAdminsCanAddMembers }
      : {}),
    ...(updates.isPrivate !== undefined
      ? { isPrivate: updates.isPrivate }
      : {}),
    ...(avatarUrl ? { avatar: avatarUrl } : {}),
  };
  if (Object.keys(data).length === 0) {
    throw new AppError("Nothing to update", 400);
  }

  const conversation = await chatRepository.updateConversation(
    conversationId,
    userId,
    data,
  );
  const participantIds =
    await chatRepository.findParticipantIds(conversationId);
  emitConversationEvent(participantIds, "conversation:updated", conversationId);
  return toConversationResponse(conversation);
};

export const addMembers = async (
  conversationId: string,
  userId: string,
  memberIds: string[],
) => {
  const participant = await assertGroupMember(conversationId, userId);
  if (
    participant.conversation.onlyAdminsCanAddMembers &&
    participant.role !== ParticipantRole.ADMIN
  ) {
    throw new AppError("Only group admins can add members", 403);
  }

  const existingIds = await chatRepository.findParticipantIds(conversationId);
  const newIds = [...new Set(memberIds)].filter(
    (id) => !existingIds.includes(id),
  );
  if (newIds.length === 0) {
    throw new AppError("Selected users are already in this group", 400);
  }
  if (existingIds.length + newIds.length > MAX_GROUP_MEMBERS) {
    throw new AppError(
      `A group can have at most ${MAX_GROUP_MEMBERS} members`,
      400,
    );
  }
  await assertActiveUsers(newIds);

  await chatRepository.addParticipants(conversationId, newIds);
  emitConversationEvent(
    [...existingIds, ...newIds],
    "conversation:updated",
    conversationId,
  );
  const group = await getConversationResponse(conversationId, userId);
  await notifyGroupActivity(
    newIds,
    userId,
    "added you to a group",
    group.name,
    conversationId,
  );
  return group;
};
export const removeMember = async (
  conversationId: string,
  userId: string,
  targetId: string,
) => {
  await assertGroupAdmin(conversationId, userId);
  if (targetId === userId) {
    throw new AppError("Use leave group to remove yourself", 400);
  }

  const target = await chatRepository.findParticipant(conversationId, targetId);
  if (!target) throw new AppError("Member not found", 404);
  if (target.role === ParticipantRole.ADMIN) {
    throw new AppError("Demote this admin before removing them", 400);
  }

  await chatRepository.removeParticipant(conversationId, targetId);
  const remainingIds = await chatRepository.findParticipantIds(conversationId);
  emitConversationEvent([targetId], "conversation:removed", conversationId);
  emitConversationEvent(remainingIds, "conversation:updated", conversationId);
  return getConversationResponse(conversationId, userId);
};

export const leaveGroup = async (conversationId: string, userId: string) => {
  const participant = await assertGroupMember(conversationId, userId);
  const others = await chatRepository.findOtherParticipants(
    conversationId,
    userId,
  );

  if (others.length === 0) {
    await chatRepository.deleteConversation(conversationId);
    return;
  }

  const [successor] = others;
  const needsNewAdmin =
    participant.role === ParticipantRole.ADMIN &&
    !others.some(({ role }) => role === ParticipantRole.ADMIN);
  if (needsNewAdmin && successor) {
    await chatRepository.updateParticipantRole(
      conversationId,
      successor.userId,
      ParticipantRole.ADMIN,
    );
  }

  await chatRepository.removeParticipant(conversationId, userId);
  emitConversationEvent([userId], "conversation:removed", conversationId);
  emitConversationEvent(
    others.map((other) => other.userId),
    "conversation:updated",
    conversationId,
  );
};

export const updateMemberRole = async (
  conversationId: string,
  userId: string,
  targetId: string,
  role: ParticipantRole,
) => {
  await assertGroupAdmin(conversationId, userId);
  if (targetId === userId) {
    throw new AppError("You cannot change your own role", 400);
  }

  const target = await chatRepository.findParticipant(conversationId, targetId);
  if (!target) throw new AppError("Member not found", 404);

  await chatRepository.updateParticipantRole(conversationId, targetId, role);
  const participantIds =
    await chatRepository.findParticipantIds(conversationId);
  emitConversationEvent(participantIds, "conversation:updated", conversationId);
  const group = await getConversationResponse(conversationId, userId);
  if (role === ParticipantRole.ADMIN && target.role !== ParticipantRole.ADMIN) {
    await notifyGroupActivity(
      [targetId],
      userId,
      "made you a group admin",
      group.name,
      conversationId,
    );
  }
  return group;
};

export const deleteGroup = async (conversationId: string, userId: string) => {
  await assertGroupAdmin(conversationId, userId);
  const participantIds =
    await chatRepository.findParticipantIds(conversationId);
  await chatRepository.deleteConversation(conversationId);
  emitConversationEvent(participantIds, "conversation:removed", conversationId);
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
  const participant = await assertParticipant(conversationId, userId);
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

  if (
    isFirstMessage &&
    participant.conversation.type === ConversationType.DIRECT
  ) {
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

  const participant = await assertParticipant(message.conversationId, userId);
  if (participant.conversation.type === ConversationType.GROUP) {
    const result = await chatRepository.advanceLastRead(
      message.conversationId,
      userId,
      message.createdAt,
    );
    console.log("[group-read]", {
      conversationId: message.conversationId,
      userId,
      messageCreatedAt: message.createdAt,
      updatedRows: result.count,
    });
    return;
  }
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
interface ContactUser {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
}

const toContact = (
  user: ContactUser,
  conversationId: string | null,
  lastActivityAt: Date | null,
): ContactResponse => ({
  id: user.id,
  username: user.username ?? user.name,
  avatarUrl: user.avatar,
  isOnline: isUserOnline(user.id),
  conversationId,
  lastActivityAt,
});

export const getContacts = async (userId: string) => {
  const [conversations, followed] = await Promise.all([
    chatRepository.findDirectContactConversations(userId),
    chatRepository.findFollowingUsers(userId),
  ]);

  const contacts = new Map<string, ContactResponse>();
  conversations.forEach(({ id, updatedAt, participants }) => {
    const user = participants[0]?.user;
    if (user) contacts.set(user.id, toContact(user, id, updatedAt));
  });
  followed.forEach(({ following: user }) => {
    if (!contacts.has(user.id)) {
      contacts.set(user.id, toContact(user, null, null));
    }
  });

  return [...contacts.values()]
    .sort(
      (a, b) =>
        Number(b.isOnline) - Number(a.isOnline) ||
        (b.lastActivityAt?.getTime() ?? 0) -
          (a.lastActivityAt?.getTime() ?? 0) ||
        a.username.localeCompare(b.username),
    )
    .slice(0, CONTACTS_LIMIT);
};