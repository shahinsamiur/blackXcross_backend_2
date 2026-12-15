import {
  BRAND_NAME,
  EmailTemplate,
  escapeHtml,
  infoPanel,
  paragraph,
  renderEmailLayout,
  supportLine,
} from "./emailLayout.js";

interface AccountSuspendedEmailInput {
  name: string;
  reason?: string;
  supportEmail: string;
}

export const buildAccountSuspendedEmail = ({
  name,
  reason,
  supportEmail,
}: AccountSuspendedEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      "Your account has been suspended by our moderation team. While your account is suspended, you cannot log in, submit cases, post theories, comment or send messages.",
    ),
    ...(reason
      ? [infoPanel("Reason", [escapeHtml(reason)])]
      : []),
    paragraph(
      `If you believe this was a mistake, ${supportLine(supportEmail)} and include the email address of your account.`,
    ),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Your account has been suspended.",
    eyebrow: "Case file / Account notice",
    heading: "Your account has been suspended",
    name,
    content,
    note: `This decision was made under the ${BRAND_NAME} community guidelines.`,
  });

  const text = [
    `Hi ${name},`,
    "Your account has been suspended by our moderation team. You cannot log in or post while it is suspended.",
    ...(reason ? [`Reason: ${reason}`] : []),
    supportEmail
      ? `If you believe this was a mistake, contact us at ${supportEmail}.`
      : "If you believe this was a mistake, contact the support team.",
  ].join("\n\n");

  return { subject: `Your account has been suspended - ${BRAND_NAME}`, html, text };
};