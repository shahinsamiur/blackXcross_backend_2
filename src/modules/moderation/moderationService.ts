import AppError from "../../shared/utils/AppError.js";
import {
  ModerationTargetType,
  ModerationStatus,
  ContentVisibility,
  NotificationType,
  PublishState,
  Prisma,
} from "../../../generated/prisma/client.js";
import * as moderationRepository from "./moderationRepository.js";
import * as aiService from "./aiService.js";
import * as caseRepository from "../case/caseRepository.js";
import * as notificationService from "../notification/notificationService.js";
import * as emailNotificationService from "../notification/emailNotificationService.js";
import { ModerationQueueQuery } from "./moderationTypes.js";
export const checkCase = async (caseId: string) => {
  const caseRecord = await moderationRepository.findCaseById(caseId);
  if (!caseRecord) {
    throw new AppError("Case not found", 404);
  }

  const aiResult = await aiService.analyzeCaseContent(
    caseRecord.title,
    caseRecord.description ?? undefined,
  );

  const moderationItem = await moderationRepository.createModerationItem({
    targetType: ModerationTargetType.CASE,
    targetId: caseId,
    reason: aiResult.reason,
  });

  return {
    moderationItem,
    aiAnalysis: aiResult,
  };
};

export const checkImage = async (
  fileUrl: string,
  targetType: string,
  targetId: string,
) => {
  const aiResult = await aiService.analyzeImage(fileUrl);
  const moderationItem = await moderationRepository.createModerationItem({
    targetType: targetType as ModerationTargetType,
    targetId,
    fileUrl,
    reason: aiResult.reason,
  });

  return {
    moderationItem,
    aiAnalysis: aiResult,
  };
};

export const getModerationQueue = async (query: ModerationQueueQuery) => {
  const where: Prisma.ModerationItemWhereInput = {};

  if (
    query.status &&
    Object.values(ModerationStatus).includes(query.status as ModerationStatus)
  ) {
    where.status = query.status as ModerationStatus;
  }
  if (
    query.targetType &&
    Object.values(ModerationTargetType).includes(
      query.targetType as ModerationTargetType,
    )
  ) {
    where.targetType = query.targetType as ModerationTargetType;
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    moderationRepository.findModerationItems(where, skip, query.limit),
    moderationRepository.countModerationItems(where),
  ]);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};

export const getModerationItemById = async (id: string) => {
  const item = await moderationRepository.findModerationItemById(id);
  if (!item) {
    throw new AppError("Moderation item not found", 404);
  }
  const target = await moderationRepository.findTarget(
    item.targetType,
    item.targetId,
  );
  return { ...item, target };
};
export const getLatestCaseReview = (caseId: string) =>
  moderationRepository.findLatestItem(ModerationTargetType.CASE, caseId);

const publishApprovedCase = async (caseId: string): Promise<void> => {
  const found = await caseRepository.findCaseById(caseId);
  if (!found || found.publishState === PublishState.PUBLISHED) return;

  await caseRepository.setPublishState(caseId, PublishState.PUBLISHED);
  await notificationService.notifyUser({
    userId: found.userId,
    type: NotificationType.CASE_APPROVED,
    title: "approved and published your case",
    message: found.title,
    referenceId: found.id,
    referenceType: "CASE",
  });
  void emailNotificationService.casePublished(
    found.userId,
    found.id,
    found.title,
  );
};

const returnRejectedCaseToDraft = async (caseId: string): Promise<void> => {
  const found = await caseRepository.findCaseById(caseId);
  if (!found) return;

  await caseRepository.setPublishState(caseId, PublishState.DRAFT);
  await notificationService.notifyUser({
    userId: found.userId,
    type: NotificationType.CASE_REJECTED,
    title: "rejected your case and moved it back to draft",
    message: found.title,
    referenceId: found.id,
    referenceType: "CASE",
  });
};
export const approveModeration = async (id: string, adminId: string) => {
  const item = await moderationRepository.findModerationItemById(id);
  if (!item) {
    throw new AppError("Moderation item not found", 404);
  }
  if (item.status !== ModerationStatus.PENDING) {
    throw new AppError("This item has already been reviewed", 400);
  }

  const updated = await moderationRepository.updateModerationItem(id, {
    status: ModerationStatus.APPROVED,
    reviewedBy: adminId,
  });
  await moderationRepository.setContentVisibility(
    item.targetType,
    item.targetId,
    ContentVisibility.VISIBLE,
  );
  if (item.targetType === ModerationTargetType.CASE) {
    await publishApprovedCase(item.targetId);
  }
  return updated;
};

export const rejectModeration = async (id: string, adminId: string) => {
  const item = await moderationRepository.findModerationItemById(id);
  if (!item) {
    throw new AppError("Moderation item not found", 404);
  }
  if (item.status !== ModerationStatus.PENDING) {
    throw new AppError("This item has already been reviewed", 400);
  }

  if (item.targetType === ModerationTargetType.CASE) {
    await returnRejectedCaseToDraft(item.targetId);
  }
  const updated = await moderationRepository.updateModerationItem(id, {
    status: ModerationStatus.REJECTED,
    reviewedBy: adminId,
  });
  await moderationRepository.setContentVisibility(
    item.targetType,
    item.targetId,
    ContentVisibility.HIDDEN,
  );
  void emailNotificationService.moderationRejected(
    item.targetType,
    item.targetId,
  );
  return updated;
};

export const screenContent = async (text: string) => {
  const result = await aiService.analyzeText(text);

  if (result.verdict === "BLOCKED") {
    throw new AppError(
      "Your content violates our community guidelines and was not posted",
      422,
    );
  }

  const flagged = result.verdict === "FLAGGED";
  return {
    flagged,
    reason: result.reason,
    visibility: flagged ? ContentVisibility.HIDDEN : ContentVisibility.VISIBLE,
  };
};

export const queueForReview = (
  targetType: ModerationTargetType,
  targetId: string,
  reason?: string,
) =>
  moderationRepository.createModerationItem({ targetType, targetId, reason });
