import { Router } from "express";
import * as chatController from "./chatController.js";
import authMiddleware from "../../shared/middleware/authMiddleware.js";
import validate from "../../shared/middleware/validate.js";
import { chatImageUpload } from "../../shared/utils/upload.js";
import {
  createConversationSchema,
  sendMessageSchema,
} from "./chatValidators.js";

const router = Router();

/**
 * @openapi
 * /api/conversations:
 *   get:
 *     tags: [Chat]
 *     summary: Get current user's conversations
 */
router.get("/conversations", authMiddleware, chatController.getConversations);

/**
 * @openapi
 * /api/conversations:
 *   post:
 *     tags: [Chat]
 *     summary: Start a conversation, or return the existing one
 */
router.post(
  "/conversations",
  authMiddleware,
  validate(createConversationSchema),
  chatController.createConversation,
);

/**
 * @openapi
 * /api/conversations/{id}/messages:
 *   get:
 *     tags: [Chat]
 *     summary: Get the latest messages of a conversation
 */
router.get(
  "/conversations/:id/messages",
  authMiddleware,
  chatController.getMessages,
);

/**
 * @openapi
 * /api/conversations/{id}/messages:
 *   post:
 *     tags: [Chat]
 *     summary: Send a message
 */
router.post("/conversations/:id/messages", authMiddleware, chatImageUpload.single("image"), validate(sendMessageSchema), chatController.sendMessage);

/**
 * @openapi
 * /api/messages/{id}/read:
 *   post:
 *     tags: [Chat]
 *     summary: Mark a message and all earlier ones as read
 */
router.post("/messages/:id/read", authMiddleware, chatController.markAsRead);

/**
 * @openapi
 * /api/conversations/search-users:
 *   get:
 *     tags: [Chat]
 *     summary: Search members to message by name, username, or exact email
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 */
router.get(
  "/conversations/search-users",
  authMiddleware,
  chatController.searchUsers,
);

export default router;
