import { Request, Response, NextFunction } from "express";
import * as chatService from "./chatService.js";
import sendResponse from "../../shared/utils/response.js";
import AppError from "../../shared/utils/AppError.js";
import fs from "fs";
export const getConversations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const items = await chatService.getConversations(userId);
    sendResponse(res, 200, true, "Conversations fetched successfully", { items });
  } catch (error) {
    next(error);
  }
};

export const createConversation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const conversation = await chatService.createConversation(userId, req.body.participantId);
    sendResponse(res, 200, true, "Conversation ready", conversation);
  } catch (error) {
    next(error);
  }
};

export const getMessages = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const items = await chatService.getMessages(req.params.id as string, userId);
    sendResponse(res, 200, true, "Messages fetched successfully", { items });
  } catch (error) {
    next(error);
  }
};

export const sendMessage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    const attachmentUrl = req.file
      ? `${req.protocol}://${req.get("host")}/uploads/chat/${req.file.filename}`
      : undefined;
    const message = await chatService.sendMessage(req.params.id as string, userId, req.body.content, attachmentUrl);
    sendResponse(res, 201, true, "Message sent successfully", message);
  } catch (error) {
    if (req.file) await fs.promises.unlink(req.file.path).catch(() => undefined);
    next(error);
  }
};

export const markAsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user.id;
    await chatService.markAsRead(req.params.id as string, userId);
    sendResponse(res, 200, true, "Message marked as read", null);
  } catch (error) {
    next(error);
  }
};

export const searchUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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