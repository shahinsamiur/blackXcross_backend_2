import { prisma } from "../../lib/prisma.js";
import { Prisma, ContentVisibility } from "../../../generated/prisma/client.js";

const theoryWithRelations = {
  user: { select: { id: true, name: true, username: true, avatar: true } },
  _count: {
    select: {
      upvotes: true,
      comments: { where: { visibility: ContentVisibility.VISIBLE } },
    },
  },
};

export const createTheory = (data: {
  title: string;
  content?: string;
  userId: string;
  caseId: string;
  visibility?: ContentVisibility;
}) =>
  prisma.theory.create({
    data,
    include: theoryWithRelations,
  });

export const findTheoryById = (id: string) =>
  prisma.theory.findUnique({
    where: { id },
    include: theoryWithRelations,
  });

export const findTheoriesByCaseId = (caseId: string, userId?: string) =>
  prisma.theory.findMany({
    where: {
      caseId,
      OR: [{ visibility: ContentVisibility.VISIBLE }, { userId: userId ?? "" }],
    },
    include: {
      ...theoryWithRelations,
      upvotes: { where: { userId: userId ?? "" }, select: { id: true } },
    },
    orderBy: { createdAt: "desc" as const },
  });
export const findAllTheories = (
  where: Prisma.TheoryWhereInput,
  skip: number,
  take: number,
) =>
  prisma.theory.findMany({
    where,
    include: {
      ...theoryWithRelations,
      case: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" as const },
    skip,
    take,
  });

export const countAllTheories = (where: Prisma.TheoryWhereInput) =>
  prisma.theory.count({ where });

export const updateTheory = (
  id: string,
  data: { title?: string; content?: string },
) =>
  prisma.theory.update({
    where: { id },
    data,
    include: theoryWithRelations,
  });

export const deleteTheory = (id: string) =>
  prisma.theory.delete({ where: { id } });

export const upvoteTheory = (userId: string, theoryId: string) =>
  prisma.theoryUpvote.create({
    data: { userId, theoryId },
  });

export const removeUpvote = (userId: string, theoryId: string) =>
  prisma.theoryUpvote.deleteMany({
    where: { userId, theoryId },
  });

export const findUpvote = (userId: string, theoryId: string) =>
  prisma.theoryUpvote.findUnique({
    where: {
      userId_theoryId: { userId, theoryId },
    },
  });
