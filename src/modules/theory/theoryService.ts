import AppError from "../../shared/utils/AppError.js";
import {
  Role,
  PublishState,
  Prisma,
  NotificationType,
  ModerationTargetType,
  ContentVisibility,
} from "../../../generated/prisma/client.js";
import * as notificationService from "../notification/notificationService.js";
import * as caseRepository from "../case/caseRepository.js";
import { AdminTheoryQuery } from "./theoryTypes.js";
import * as theoryRepository from "./theoryRepository.js";
import * as moderationService from "../moderation/moderationService.js";
import * as emailNotificationService from "../notification/emailNotificationService.js";
const assertOwner = (
  theory: { userId: string },
  requesterId: string,
  requesterRole: Role,
) => {
  if (theory.userId !== requesterId && requesterRole !== Role.ADMIN) {
    throw new AppError("You do not have permission to modify this theory", 403);
  }
};

export const createTheory = async (
  caseId: string,
  userId: string,
  data: { title: string; content?: string },
) => {
  const caseRecord = await caseRepository.findCaseById(caseId);
  if (!caseRecord) {
    throw new AppError("Case not found", 404);
  }

  const { visibility, flagged, reason } = await moderationService.screenContent(
    `${data.title} ${data.content ?? ""}`,
  );
  const created = await theoryRepository.createTheory({
    ...data,
    userId,
    caseId,
    visibility,
  });

  if (flagged) {
    await moderationService.queueForReview(
      ModerationTargetType.THEORY,
      created.id,
      reason,
    );
  }
  return created;
};

export const getTheoriesByCaseId = async (
  caseId: string,
  requesterId?: string,
  requesterRole?: Role,
) => {
  const caseRecord = await caseRepository.findCaseById(caseId);
  if (!caseRecord) {
    throw new AppError("Case not found", 404);
  }

  if (
    caseRecord.publishState === PublishState.DRAFT &&
    caseRecord.userId !== requesterId &&
    requesterRole !== Role.ADMIN
  ) {
    throw new AppError("Case not found", 404);
  }

  const theories = await theoryRepository.findTheoriesByCaseId(
    caseId,
    requesterId,
  );
  return theories.map(({ upvotes, ...theory }) => ({
    ...theory,
    upvotedByMe: upvotes.length > 0,
  }));
};

export const getTheoryById = async (
  id: string,
  requesterId?: string,
  requesterRole?: Role,
) => {
  const theory = await theoryRepository.findTheoryById(id);
  if (!theory) {
    throw new AppError("Theory not found", 404);
  }
  if (
    theory.visibility === ContentVisibility.HIDDEN &&
    theory.userId !== requesterId &&
    requesterRole !== Role.ADMIN
  ) {
    throw new AppError("Theory not found", 404);
  }
  const caseRecord = await caseRepository.findCaseById(theory.caseId);
  if (
    caseRecord &&
    caseRecord.publishState === PublishState.DRAFT &&
    caseRecord.userId !== requesterId &&
    requesterRole !== Role.ADMIN
  ) {
    throw new AppError("Theory not found", 404);
  }

  return theory;
};

export const getAllTheories = async (
  requesterRole: Role | undefined,
  query: AdminTheoryQuery,
) => {
  if (requesterRole !== Role.ADMIN) {
    throw new AppError("Forbidden: Admin access required", 403);
  }

  const where: Prisma.TheoryWhereInput = {};
  if (query.search) {
    where.title = { contains: query.search, mode: "insensitive" };
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    theoryRepository.findAllTheories(where, skip, query.limit),
    theoryRepository.countAllTheories(where),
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

export const updateTheory = async (
  id: string,
  requesterId: string,
  requesterRole: Role,
  data: { title?: string; content?: string },
) => {
  const theory = await theoryRepository.findTheoryById(id);

  if (!theory) {
    throw new AppError("Theory not found", 404);
  }

  assertOwner(theory, requesterId, requesterRole);

  if (data.title === undefined && data.content === undefined) {
    throw new AppError("Nothing to update", 400);
  }

  return theoryRepository.updateTheory(id, data);
};
export const upvoteTheory = async (theoryId: string, userId: string) => {
  const theory = await theoryRepository.findTheoryById(theoryId);

  if (!theory) {
    throw new AppError("Theory not found", 404);
  }

  const existingUpvote = await theoryRepository.findUpvote(userId, theoryId);

  if (existingUpvote) {
    await theoryRepository.removeUpvote(userId, theoryId);

    return {
      theoryId,
      upvoted: false,
    };
  }

  await theoryRepository.upvoteTheory(userId, theoryId);

  await notificationService.notifyUser({
    userId: theory.userId,
    actorId: userId,
    type: NotificationType.UPVOTE,
    title: "upvoted your theory",
    message: theory.title,
    referenceId: theory.caseId,
    referenceType: "CASE",
  });

  return {
    theoryId,
    upvoted: true,
  };
};
export const deleteTheory = async (
  id: string,
  requesterId: string,
  requesterRole: Role,
) => {
  const theory = await theoryRepository.findTheoryById(id);
  if (!theory) {
    throw new AppError("Theory not found", 404);
  }
  assertOwner(theory, requesterId, requesterRole);

  await theoryRepository.deleteTheory(id);

  if (requesterRole === Role.ADMIN && theory.userId !== requesterId) {
    void emailNotificationService.contentRemoved(theory.userId, "theory");
  }
};

export const removeUpvote = async (id: string, userId: string) => {
  const theory = await theoryRepository.findTheoryById(id);
  if (!theory) {
    throw new AppError("Theory not found", 404);
  }

  await theoryRepository.removeUpvote(userId, id);
};
