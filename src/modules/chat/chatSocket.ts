import { Server, Socket } from "socket.io";
import { emitToUser } from "../../lib/socket.js";
import logger from "../../shared/logger/logger.js";
import * as chatRepository from "./chatRepository.js";

type TypingEvent = "typing:start" | "typing:stop";
type PresenceEvent = "presence:online" | "presence:offline";

const connectionCounts = new Map<string, number>();

export const isUserOnline = (userId: string) => connectionCounts.has(userId);

const announcePresence = (userId: string, event: PresenceEvent) => {
  chatRepository
    .findConversationPartnerIds(userId)
    .then((partnerIds) =>
      partnerIds.forEach((partnerId) =>
        emitToUser(partnerId, event, { userId }),
      ),
    )
    .catch((error) => logger.error("Failed to announce presence", error));
};

const relayTyping = async (
  socket: Socket,
  event: TypingEvent,
  payload?: { conversationId?: unknown },
) => {
  const conversationId = payload?.conversationId;
  if (typeof conversationId !== "string") return;

  const userId = socket.data.userId as string;
  const participantIds =
    await chatRepository.findParticipantIds(conversationId);
  if (!participantIds.includes(userId)) return;

  participantIds
    .filter((participantId) => participantId !== userId)
    .forEach((participantId) =>
      emitToUser(participantId, event, { conversationId, userId }),
    );
};

export const registerChatSocketHandlers = (io: Server) => {
  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;
    // logger.info(`Socket connected for user ${userId}`);
    (["typing:start", "typing:stop"] as const).forEach((event) => {
      socket.on(event, (payload) => {
        relayTyping(socket, event, payload).catch((error) =>
          logger.error("Failed to relay typing event", error),
        );
      });
    });

    const connections = (connectionCounts.get(userId) ?? 0) + 1;
    connectionCounts.set(userId, connections);
    if (connections === 1) announcePresence(userId, "presence:online");

    socket.on("disconnect", () => {
      const remaining = (connectionCounts.get(userId) ?? 1) - 1;
      if (remaining > 0) {
        connectionCounts.set(userId, remaining);
        return;
      }
      connectionCounts.delete(userId);
      announcePresence(userId, "presence:offline");
    });
  });
};
