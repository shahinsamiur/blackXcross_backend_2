import * as yup from "yup";

export const createConversationSchema = yup.object({
  participantId: yup.string().trim().required("Participant is required"),
});

export const sendMessageSchema = yup.object({
  content: yup.string().trim().max(2000, "Message is too long").default(""),
});