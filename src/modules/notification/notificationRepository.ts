import { prisma } from "../../lib/prisma.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { CreateNotificationInput } from "./notificationTypes.js";

const notificationInclude = {
  actor: { select: { id: true, name: true, username: true, avatar: true } },
};

export const findNotificationsByUserId = (userId: string, where: Prisma.NotificationWhereInput, skip: number, take: number) =>
  prisma.notification.findMany({
    where: { userId, ...where },
    include: notificationInclude,
    orderBy: { createdAt: "desc" as const },
    skip,
    take,
  });

export const countNotificationsByUserId = (userId: string, where: Prisma.NotificationWhereInput) =>
  prisma.notification.count({ where: { userId, ...where } });

export const findNotificationById = (id: string) =>
  prisma.notification.findUnique({ where: { id } });

export const markAsRead = (id: string) =>
  prisma.notification.update({ where: { id }, data: { isRead: true } });

export const markAllAsRead = (userId: string) =>
  prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } });

export const deleteNotification = (id: string) =>
  prisma.notification.delete({ where: { id } });

export const createNotification = (data: CreateNotificationInput) =>
  prisma.notification.create({ data, include: notificationInclude });

export const findDuplicateNotification = (data: CreateNotificationInput) =>
  prisma.notification.findFirst({
    where: {
      userId: data.userId,
      actorId: data.actorId,
      type: data.type,
      title: data.title,
      referenceId: data.referenceId,
    },
    select: { id: true },
  });