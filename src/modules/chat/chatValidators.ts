import * as yup from "yup";

const MAX_GROUP_NAME_LENGTH = 60;

const memberIdsSchema = yup
  .array()
  .transform((value, originalValue) =>
    typeof originalValue === "string" && !Array.isArray(value)
      ? [originalValue]
      : value,
  )
  .of(yup.string().trim().required())
  .min(1, "Select at least one member")
  .required("Select at least one member");

export const createConversationSchema = yup.object({
  participantId: yup.string().trim().required("Participant is required"),
});

export const sendMessageSchema = yup.object({
  content: yup.string().trim().max(2000, "Message is too long").default(""),
});

export const createGroupSchema = yup.object({
  name: yup
    .string()
    .trim()
    .max(MAX_GROUP_NAME_LENGTH, "Group name must be under 60 characters")
    .required("Group name is required"),
  memberIds: memberIdsSchema,
  isPrivate: yup.boolean().required("Choose public or private"),
});

export const updateGroupSchema = yup.object({
  name: yup
    .string()
    .trim()
    .min(1, "Group name cannot be empty")
    .max(MAX_GROUP_NAME_LENGTH, "Group name must be under 60 characters"),
  onlyAdminsCanAddMembers: yup.boolean(),
  isPrivate: yup.boolean(),
});

export const addMembersSchema = yup.object({
  memberIds: memberIdsSchema,
});

export const updateMemberRoleSchema = yup.object({
  role: yup
    .string()
    .oneOf(["MEMBER", "ADMIN"], "Invalid role")
    .required("Role is required"),
});
