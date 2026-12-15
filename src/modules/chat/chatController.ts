import { Request, Response, NextFunction } from "express";
import * as chatService from "./chatService.js";
import sendResponse from "../../shared/utils/response.js";
import AppError from "../../shared/utils/AppError.js";
import fs from "fs";

const getUploadedAvatarUrl = (req: Request): string | undefined =>
  req.file
    ? `${req.protocol}://${req.get("host")}/uploads/avatars/${req.file.filename}`
    : undefined;

const removeUploadedFile = async (req: Request): Promise<void> => {
  if (req.file) await fs.promises.unlink(req.file.path).catch(() => undefined);
};

export const getConversations = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const items = await chatService.getConversations(userId);
    sendResponse(res, 200, true, "Conversations fetched successfully", {
      items,
    });
  } catch (error) {
    next(error);
  }
};

export const createConversation = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const conversation = await chatService.createConversation(
      userId,
      req.body.participantId,
    );
    sendResponse(res, 200, true, "Conversation ready", conversation);
  } catch (error) {
    next(error);
  }
};

export const createGroup = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const group = await chatService.createGroup(
      userId,
      req.body.name,
      req.body.memberIds,
      req.body.isPrivate,
      getUploadedAvatarUrl(req),
    );
    sendResponse(res, 201, true, "Group created successfully", group);
  } catch (error) {
    await removeUploadedFile(req);
    next(error);
  }
};

export const updateGroup = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const group = await chatService.updateGroup(
      req.params.id as string,
      userId,
      req.body,
      getUploadedAvatarUrl(req),
    );
    sendResponse(res, 200, true, "Group updated successfully", group);
  } catch (error) {
    await removeUploadedFile(req);
    next(error);
  }
};

export const deleteGroup = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    await chatService.deleteGroup(req.params.id as string, userId);
    sendResponse(res, 200, true, "Group deleted successfully", null);
  } catch (error) {
    next(error);
  }
};

export const addMembers = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const group = await chatService.addMembers(
      req.params.id as string,
      userId,
      req.body.memberIds,
    );
    sendResponse(res, 200, true, "Members added successfully", group);
  } catch (error) {
    next(error);
  }
};

export const removeMember = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const group = await chatService.removeMember(
      req.params.id as string,
      userId,
      req.params.userId as string,
    );
    sendResponse(res, 200, true, "Member removed successfully", group);
  } catch (error) {
    next(error);
  }
};

export const updateMemberRole = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const group = await chatService.updateMemberRole(
      req.params.id as string,
      userId,
      req.params.userId as string,
      req.body.role,
    );
    sendResponse(res, 200, true, "Member role updated successfully", group);
  } catch (error) {
    next(error);
  }
};

export const leaveGroup = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    await chatService.leaveGroup(req.params.id as string, userId);
    sendResponse(res, 200, true, "You left the group", null);
  } catch (error) {
    next(error);
  }
};

export const getMessages = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const items = await chatService.getMessages(
      req.params.id as string,
      userId,
    );
    sendResponse(res, 200, true, "Messages fetched successfully", { items });
  } catch (error) {
    next(error);
  }
};

export const sendMessage = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const attachmentUrl = req.file
      ? `${req.protocol}://${req.get("host")}/uploads/chat/${req.file.filename}`
      : undefined;
    const message = await chatService.sendMessage(
      req.params.id as string,
      userId,
      req.body.content,
      attachmentUrl,
    );
    sendResponse(res, 201, true, "Message sent successfully", message);
  } catch (error) {
    if (req.file)
      await fs.promises.unlink(req.file.path).catch(() => undefined);
    next(error);
  }
};

export const markAsRead = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    await chatService.markAsRead(req.params.id as string, userId);
    sendResponse(res, 200, true, "Message marked as read", null);
  } catch (error) {
    next(error);
  }
};

export const searchUsers = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!query) {
      throw new AppError("Search query 'q' is required", 400);
    }
    const items = await chatService.searchUsers(userId, query.slice(0, 100));
    sendResponse(res, 200, true, "Users fetched successfully", { items });
  } catch (error) {
    next(error);
  }
};

export const getCommunityGroups = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const items = await chatService.getCommunityGroups(userId);
    sendResponse(res, 200, true, "Groups fetched successfully", { items });
  } catch (error) {
    next(error);
  }
};

export const joinGroup = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const group = await chatService.joinGroup(req.params.id as string, userId);
    sendResponse(res, 200, true, "Joined group successfully", group);
  } catch (error) {
    next(error);
  }
};


export const getContacts = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const items = await chatService.getContacts(userId);
    sendResponse(res, 200, true, "Contacts fetched successfully", { items });
  } catch (error) {
    next(error);
  }
};