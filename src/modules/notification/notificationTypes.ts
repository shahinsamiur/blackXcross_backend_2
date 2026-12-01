import { NotificationType } from "../../../generated/prisma/client.js";

export interface NotificationSearchQuery {
  page: number;
  limit: number;
  isRead?: boolean;
}

export interface CreateNotificationInput {
  userId: string;
  actorId?: string;
  type: NotificationType;
  title: string;
  message?: string;
  referenceId?: string;
  referenceType?: string;
}