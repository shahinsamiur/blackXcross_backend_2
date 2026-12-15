import AppError from "../../shared/utils/AppError.js";
import * as caseRepository from "./caseRepository.js";
import * as notificationService from "../notification/notificationService.js";
import * as userRepository from "../user/userRepository.js";
import * as moderationService from "../moderation/moderationService.js";
import * as emailNotificationService from "../notification/emailNotificationService.js";

import {
  ModerationStatus,
  ModerationTargetType,
  NotificationType,
  PublishState,
  Role,
  Prisma,
} from "../../../generated/prisma/client.js";
import {
  CreateCaseInput,
  UpdateCaseInput,
  CaseSearchQuery,
  CaseFileInput,
} from "./caseTypes.js";

const assertOwner = (
  caseRecord: { userId: string },
  requesterId: string,
  requesterRole: Role,
): void => {
  if (caseRecord.userId !== requesterId && requesterRole !== Role.ADMIN) {
    throw new AppError("You do not have permission to modify this case", 403);
  }
};
const assertEditable = (
  caseRecord: { publishState: PublishState },
  requesterRole: Role,
): void => {
  if (
    caseRecord.publishState === PublishState.PUBLISHED &&
    requesterRole !== Role.ADMIN
  ) {
    throw new AppError("Published cases can no longer be edited", 403);
  }
};

type NotifiableCase = { id: string; userId: string; title: string };

const notifyCaseAuthor = (
  caseRecord: NotifiableCase,
  type: NotificationType,
  title: string,
) =>
  notificationService.notifyUser({
    userId: caseRecord.userId,
    type,
    title,
    message: caseRecord.title,
    referenceId: caseRecord.id,
    referenceType: "CASE",
  });

const notifyCaseSubmitted = async (caseRecord: NotifiableCase) => {
  const admins = await userRepository.findAdminIds();

  await Promise.all([
    notifyCaseAuthor(
      caseRecord,
      NotificationType.CASE_SUBMITTED,
      "received your case and it is awaiting review",
    ),
    ...admins.map((admin) =>
      notificationService.notifyUser({
        userId: admin.id,
        actorId: caseRecord.userId,
        type: NotificationType.CASE_SUBMITTED,
        title: "submitted a new case for review",
        message: caseRecord.title,
        referenceId: caseRecord.id,
        referenceType: "CASE",
      }),
    ),
  ]);
};
export const createCase = async (userId: string, data: CreateCaseInput) => {
  const { flagged, reason } = await moderationService.screenContent(
    `${data.title} ${data.description ?? ""} ${data.narrative ?? ""}`,
  );
  const created = await caseRepository.createCase({ ...data, userId });

  if (flagged) {
    await moderationService.queueForReview(
      ModerationTargetType.CASE,
      created.id,
      reason,
    );
    void emailNotificationService.caseUnderReview(userId, created.title);
  }
  await notifyCaseSubmitted(created);
  return created;
};
export const getCaseById = async (
  id: string,
  requesterId?: string,
  requesterRole?: Role,
) => {
  const found = await caseRepository.findCaseById(id);
  if (!found) {
    throw new AppError("Case not found", 404);
  }

  const isOwner = requesterId === found.userId;
  const isAdmin = requesterRole === Role.ADMIN;

  if (found.publishState === PublishState.DRAFT && !isOwner && !isAdmin) {
    throw new AppError("Case not found", 404);
  }

  return found;
};

export const updateCase = async (
  id: string,
  requesterId: string,
  requesterRole: Role,
  data: UpdateCaseInput,
) => {
  const found = await caseRepository.findCaseById(id);
  if (!found) {
    throw new AppError("Case not found", 404);
  }
  assertOwner(found, requesterId, requesterRole);

  return caseRepository.updateCase(id, data);
};

export const deleteCase = async (
  id: string,
  requesterId: string,
  requesterRole: Role,
) => {
  const found = await caseRepository.findCaseById(id);
  if (!found) {
    throw new AppError("Case not found", 404);
  }
  assertOwner(found, requesterId, requesterRole);
  assertEditable(found, requesterRole);
  await caseRepository.deleteCase(id);

  if (requesterRole === Role.ADMIN && found.userId !== requesterId) {
    void emailNotificationService.contentRemoved(found.userId, "case");
  }
};
type ScreenableCase = NotifiableCase & {
  description: string | null;
  narrative: string | null;
  updatedAt: Date;
};

const assertOwnerCanPublish = async (
  caseRecord: ScreenableCase,
): Promise<void> => {
  const latest = await moderationService.getLatestCaseReview(caseRecord.id);

  if (latest?.status === ModerationStatus.PENDING) {
    throw new AppError(
      "Your case is under review and will be published once a moderator approves it",
      403,
    );
  }
  if (
    latest?.status === ModerationStatus.REJECTED &&
    caseRecord.updatedAt.getTime() <= latest.updatedAt.getTime()
  ) {
    throw new AppError(
      "A moderator rejected this case. Edit it before submitting again",
      403,
    );
  }

  const { flagged, reason } = await moderationService.screenContent(
    `${caseRecord.title} ${caseRecord.description ?? ""} ${caseRecord.narrative ?? ""}`,
  );
  if (flagged) {
    await moderationService.queueForReview(
      ModerationTargetType.CASE,
      caseRecord.id,
      reason,
    );
    void emailNotificationService.caseUnderReview(
      caseRecord.userId,
      caseRecord.title,
    );
    throw new AppError(
      "Your case was sent for review and will be published once a moderator approves it",
      403,
    );
  }
};

export const publishCase = async (
  id: string,
  requesterId: string,
  requesterRole: Role,
) => {
  const found = await caseRepository.findCaseById(id);
  if (!found) {
    throw new AppError("Case not found", 404);
  }
  assertOwner(found, requesterId, requesterRole);

  if (requesterRole !== Role.ADMIN) {
    await assertOwnerCanPublish(found);
  }

  const published = await caseRepository.setPublishState(
    id,
    PublishState.PUBLISHED,
  );

  if (
    requesterRole === Role.ADMIN &&
    found.publishState !== PublishState.PUBLISHED
  ) {
    await notifyCaseAuthor(
      found,
      NotificationType.CASE_APPROVED,
      "approved and published your case",
    );
    void emailNotificationService.casePublished(
      found.userId,
      found.id,
      found.title,
    );
  }

  return published;
};

export const draftCase = async (
  id: string,
  requesterId: string,
  requesterRole: Role,
) => {
  const found = await caseRepository.findCaseById(id);
  if (!found) {
    throw new AppError("Case not found", 404);
  }
  assertOwner(found, requesterId, requesterRole);
  if (
    found.publishState === PublishState.PUBLISHED &&
    requesterRole !== Role.ADMIN
  ) {
    throw new AppError("Published cases cannot be moved back to draft", 403);
  }

  const drafted = await caseRepository.setPublishState(id, PublishState.DRAFT);

  if (
    requesterRole === Role.ADMIN &&
    found.publishState === PublishState.PUBLISHED
  ) {
    await notifyCaseAuthor(
      found,
      NotificationType.CASE_REJECTED,
      "rejected your case and moved it back to draft",
    );
    void emailNotificationService.caseRejected(found.userId, found.title);
  }

  return drafted;
};

export const listCases = async (query: CaseSearchQuery) => {
  const where: Prisma.CaseWhereInput = { publishState: PublishState.PUBLISHED };

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: "insensitive" } },
      { description: { contains: query.search, mode: "insensitive" } },
    ];
  }
  if (query.category) where.category = query.category;
  if (query.status) where.investigationStatus = query.status;
  if (query.tag) where.tags = { some: { name: query.tag } };

  const orderBy: Prisma.CaseOrderByWithRelationInput =
    query.sort === "oldest" ? { createdAt: "asc" } : { createdAt: "desc" };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    caseRepository.findCases(where, orderBy, skip, query.limit),
    caseRepository.countCases(where),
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

export const getCaseTheories = async (
  caseId: string,
  requesterId?: string,
  requesterRole?: Role,
) => {
  await getCaseById(caseId, requesterId, requesterRole);
  return caseRepository.findTheoriesByCaseId(caseId);
};

export const getCaseFiles = async (
  caseId: string,
  requesterId?: string,
  requesterRole?: Role,
) => {
  await getCaseById(caseId, requesterId, requesterRole);
  return caseRepository.findFilesByCaseId(caseId);
};

export const addCaseFile = async (
  caseId: string,
  requesterId: string,
  requesterRole: Role,
  file: CaseFileInput,
) => {
  const found = await caseRepository.findCaseById(caseId);
  if (!found) {
    throw new AppError("Case not found", 404);
  }
  assertOwner(found, requesterId, requesterRole);

  return caseRepository.createCaseFile({ caseId, ...file });
};

export const removeCaseFile = async (
  caseId: string,
  fileId: string,
  requesterId: string,
  requesterRole: Role,
) => {
  const found = await caseRepository.findCaseById(caseId);
  if (!found) {
    throw new AppError("Case not found", 404);
  }
  assertOwner(found, requesterId, requesterRole);

  const file = await caseRepository.findCaseFileById(fileId);
  if (!file || file.caseId !== caseId) {
    throw new AppError("File not found", 404);
  }

  await caseRepository.deleteCaseFile(fileId);
};
