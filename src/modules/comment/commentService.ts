import AppError from "../../shared/utils/AppError.js";
import {
  Role,
  Prisma,
  NotificationType,
  ModerationTargetType,
} from "../../../generated/prisma/client.js";
import * as commentRepository from "./commentRepository.js";
import { UpdateCommentInput, AdminCommentQuery } from "./commentTypes.js";
import * as theoryRepository from "../theory/theoryRepository.js";
import * as notificationService from "../notification/notificationService.js";
import * as moderationService from "../moderation/moderationService.js";
import * as emailNotificationService from "../notification/emailNotificationService.js";
const assertOwner = (
  comment: { userId: string },
  requesterId: string,
  requesterRole: Role,
) => {
  if (comment.userId !== requesterId && requesterRole !== Role.ADMIN) {
    throw new AppError(
      "You do not have permission to modify this comment",
      403,
    );
  }
};

type WithLikes = { _count: { likes: number }; likes: { id: string }[] };

const withLikeState = <T extends WithLikes>(comment: T) => {
  const { likes, _count, ...rest } = comment;
  return { ...rest, likeCount: _count.likes, likedByMe: likes.length > 0 };
};
const notifyCommentActivity = async (
  actorId: string,
  theoryId: string,
  parentAuthorId?: string,
) => {
  const theory = await theoryRepository.findTheoryById(theoryId);
  if (!theory) return;

  if (parentAuthorId) {
    await notificationService.notifyUser({
      userId: parentAuthorId,
      actorId,
      type: NotificationType.REPLY,
      title: "replied to your comment",
      message: theory.title,
      referenceId: theory.caseId,
      referenceType: "CASE",
    });
    return;
  }

  await notificationService.notifyUser({
    userId: theory.userId,
    actorId,
    type: NotificationType.COMMENT,
    title: "commented on your theory",
    message: theory.title,
    referenceId: theory.caseId,
    referenceType: "CASE",
  });
};
export const createComment = async (data: {
  content: string;
  userId: string;
  theoryId: string;
  parentId?: string;
}) => {
  let parentAuthorId: string | undefined;
  if (data.parentId) {
    const parent = await commentRepository.findCommentById(data.parentId);
    if (!parent) {
      throw new AppError("Parent comment not found", 404);
    }
    if (parent.theoryId !== data.theoryId) {
      throw new AppError("Parent comment does not belong to this theory", 400);
    }
    parentAuthorId = parent.userId;
  }

  const { visibility, flagged, reason } = await moderationService.screenContent(
    data.content,
  );
  const comment = await commentRepository.createComment({ ...data, visibility });

  if (flagged) {
    await moderationService.queueForReview(
      ModerationTargetType.COMMENT,
      comment.id,
      reason,
    );
    return comment;
  }

  await notifyCommentActivity(data.userId, data.theoryId, parentAuthorId);
  return comment;
};


export const createReply = async (
  parentId: string,
  userId: string,
  content: string,
) => {
  const parent = await commentRepository.findCommentById(parentId);
  if (!parent) {
    throw new AppError("Parent comment not found", 404);
  }

  const { visibility, flagged, reason } =
    await moderationService.screenContent(content);
  const comment = await commentRepository.createComment({
    content,
    userId,
    theoryId: parent.theoryId,
    parentId: parent.id,
    visibility,
  });

  if (flagged) {
    await moderationService.queueForReview(
      ModerationTargetType.COMMENT,
      comment.id,
      reason,
    );
    return comment;
  }

  await notifyCommentActivity(userId, parent.theoryId, parent.userId);
  return comment;
};

export const likeComment = async (id: string, userId: string) => {
  const comment = await commentRepository.findCommentById(id);
  if (!comment) {
    throw new AppError("Comment not found", 404);
  }

  let created = true;
  try {
    await commentRepository.likeComment(userId, id);
  } catch (error: any) {
    if (error.code !== "P2002") throw error;
    created = false;
  }

  if (!created) return;

  const theory = await theoryRepository.findTheoryById(comment.theoryId);
  if (!theory) return;

  await notificationService.notifyUser({
    userId: comment.userId,
    actorId: userId,
    type: NotificationType.UPVOTE,
    title: "liked your comment",
    message: theory.title,
    referenceId: theory.caseId,
    referenceType: "CASE",
  });
};

export const getCommentsByTheoryId = async (
  theoryId: string,
  page: number,
  limit: number,
  userId?: string,
) => {
  const skip = (page - 1) * limit;
  const [rawItems, total] = await Promise.all([
    commentRepository.findCommentsByTheoryId(theoryId, skip, limit, userId),
    commentRepository.countCommentsByTheoryId(theoryId, userId),
  ]);

  const items = rawItems.map((item) => ({
    ...withLikeState(item),
    replies: item.replies.map(withLikeState),
  }));

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getAllComments = async (
  requesterRole: Role | undefined,
  query: AdminCommentQuery,
) => {
  if (requesterRole !== Role.ADMIN) {
    throw new AppError("Forbidden: Admin access required", 403);
  }

  const where: Prisma.CommentWhereInput = {};
  if (query.search) {
    where.content = { contains: query.search, mode: "insensitive" };
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    commentRepository.findAllComments(where, skip, query.limit),
    commentRepository.countAllComments(where),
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

export const updateComment = async (
  id: string,
  requesterId: string,
  requesterRole: Role,
  data: UpdateCommentInput,
) => {
  const comment = await commentRepository.findCommentById(id);
  if (!comment) {
    throw new AppError("Comment not found", 404);
  }
  assertOwner(comment, requesterId, requesterRole);
  return commentRepository.updateComment(id, data);
};

export const deleteComment = async (
  id: string,
  requesterId: string,
  requesterRole: Role,
) => {
  const comment = await commentRepository.findCommentById(id);
  if (!comment) {
    throw new AppError("Comment not found", 404);
  }
  assertOwner(comment, requesterId, requesterRole);
  await commentRepository.deleteComment(id);

  if (requesterRole === Role.ADMIN && comment.userId !== requesterId) {
    void emailNotificationService.contentRemoved(comment.userId, "comment");
  }
};

export const unlikeComment = async (id: string, userId: string) => {
  const comment = await commentRepository.findCommentById(id);
  if (!comment) {
    throw new AppError("Comment not found", 404);
  }

  await commentRepository.unlikeComment(userId, id);
};
