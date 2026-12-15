import * as authRepository from "../auth/authRepository.js";
import * as caseRepository from "../case/caseRepository.js";
import * as theoryRepository from "../theory/theoryRepository.js";
import * as commentRepository from "../comment/commentRepository.js";
import * as mailer from "../../lib/mailer.js";
import { ModerationTargetType } from "../../../generated/prisma/client.js";

type EmailSender = (to: string, name: string) => Promise<void>;

const safely = async (task: () => Promise<void>): Promise<void> => {
  try {
    await task();
  } catch (error) {
    console.error("Failed to send notification email:", error);
  }
};

const sendToUser = (userId: string, send: EmailSender): Promise<void> =>
  safely(async () => {
    const user = await authRepository.findUserById(userId);
    if (!user) return;
    await send(user.email, user.name);
  });

export const accountSuspended = (userId: string) =>
  sendToUser(userId, (to, name) => mailer.sendAccountSuspendedEmail(to, name));

export const accountBanned = (userId: string) =>
  sendToUser(userId, (to, name) => mailer.sendAccountBannedEmail(to, name));

export const accountReactivated = (userId: string) =>
  sendToUser(userId, (to, name) =>
    mailer.sendAccountReactivatedEmail(to, name),
  );

export const caseUnderReview = (userId: string, caseTitle: string) =>
  sendToUser(userId, (to, name) =>
    mailer.sendCaseUnderReviewEmail(to, name, caseTitle),
  );

export const casePublished = (
  userId: string,
  caseId: string,
  caseTitle: string,
) =>
  sendToUser(userId, (to, name) =>
    mailer.sendCasePublishedEmail(to, name, caseId, caseTitle),
  );

export const caseRejected = (userId: string, caseTitle: string) =>
  sendToUser(userId, (to, name) =>
    mailer.sendCaseRejectedEmail(to, name, caseTitle),
  );

export const contentRemoved = (userId: string, contentType: string) =>
  sendToUser(userId, (to, name) =>
    mailer.sendContentRemovedEmail(to, name, contentType),
  );

export const moderationRejected = (
  targetType: ModerationTargetType,
  targetId: string,
): Promise<void> =>
  safely(async () => {
    if (targetType === ModerationTargetType.CASE) {
      const found = await caseRepository.findCaseById(targetId);
      if (found) await caseRejected(found.userId, found.title);
      return;
    }
    if (targetType === ModerationTargetType.THEORY) {
      const found = await theoryRepository.findTheoryById(targetId);
      if (found) await contentRemoved(found.userId, "theory");
      return;
    }
    if (targetType === ModerationTargetType.COMMENT) {
      const found = await commentRepository.findCommentById(targetId);
      if (found) await contentRemoved(found.userId, "comment");
    }
  });