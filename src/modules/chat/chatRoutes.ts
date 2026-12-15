import { Router } from "express";
import * as chatController from "./chatController.js";
import authMiddleware from "../../shared/middleware/authMiddleware.js";
import validate from "../../shared/middleware/validate.js";
import { avatarUpload, chatImageUpload } from "../../shared/utils/upload.js";
import {
  addMembersSchema,
  createConversationSchema,
  createGroupSchema,
  sendMessageSchema,
  updateGroupSchema,
  updateMemberRoleSchema,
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
 * /api/conversations/groups:
 *   post:
 *     tags: [Chat]
 *     summary: Create a group chat (multipart - name, memberIds, optional avatar)
 */
router.post(
  "/conversations/groups",
  authMiddleware,
  avatarUpload.single("avatar"),
  validate(createGroupSchema),
  chatController.createGroup,
);

/**
 * @openapi
 * /api/conversations/{id}:
 *   patch:
 *     tags: [Chat]
 *     summary: Update a group's name, picture or add-members setting (admin only)
 */
router.patch(
  "/conversations/:id",
  authMiddleware,
  avatarUpload.single("avatar"),
  validate(updateGroupSchema),
  chatController.updateGroup,
);

/**
 * @openapi
 * /api/conversations/{id}:
 *   delete:
 *     tags: [Chat]
 *     summary: Delete a group (admin only)
 */
router.delete("/conversations/:id", authMiddleware, chatController.deleteGroup);

/**
 * @openapi
 * /api/conversations/{id}/members:
 *   post:
 *     tags: [Chat]
 *     summary: Add members to a group
 */
router.post(
  "/conversations/:id/members",
  authMiddleware,
  validate(addMembersSchema),
  chatController.addMembers,
);

/**
 * @openapi
 * /api/conversations/{id}/members/{userId}:
 *   patch:
 *     tags: [Chat]
 *     summary: Change a member's role (admin only)
 */
router.patch(
  "/conversations/:id/members/:userId",
  authMiddleware,
  validate(updateMemberRoleSchema),
  chatController.updateMemberRole,
);

/**
 * @openapi
 * /api/conversations/{id}/members/{userId}:
 *   delete:
 *     tags: [Chat]
 *     summary: Remove a member from a group (admin only)
 */
router.delete(
  "/conversations/:id/members/:userId",
  authMiddleware,
  chatController.removeMember,
);

/**
 * @openapi
 * /api/conversations/{id}/leave:
 *   post:
 *     tags: [Chat]
 *     summary: Leave a group
 */
router.post(
  "/conversations/:id/leave",
  authMiddleware,
  chatController.leaveGroup,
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

/**
 * @openapi
 * /api/conversations/contacts:
 *   get:
 *     tags: [Chat]
 *     summary: Get up to 10 contacts (direct chat partners and followed users), online first
 */
router.get("/conversations/contacts", authMiddleware, chatController.getContacts);

router.get(
  "/conversations/community-groups",
  authMiddleware,
  chatController.getCommunityGroups,
);

router.post(
  "/conversations/:id/join",
  authMiddleware,
  chatController.joinGroup,
);

export default router;