import {
  BRAND_NAME,
  EmailTemplate,
  escapeHtml,
  infoPanel,
  paragraph,
  renderEmailLayout,
  supportLine,
} from "./emailLayout.js";

interface AccountBannedEmailInput {
  name: string;
  reason?: string;
  supportEmail: string;
}

export const buildAccountBannedEmail = ({
  name,
  reason,
  supportEmail,
}: AccountBannedEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      "Your account has been permanently banned for violating our community guidelines. You can no longer log in or use the platform.",
    ),
    ...(reason
      ? [infoPanel("Reason", [escapeHtml(reason)])]
      : []),
    paragraph(
      `If you believe this decision was made in error, ${supportLine(supportEmail)} and include the email address of your account.`,
    ),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Your account has been banned.",
    eyebrow: "Case file / Account notice",
    heading: "Your account has been banned",
    name,
    content,
    note: `This decision was made under the ${BRAND_NAME} community guidelines.`,
  });

  const text = [
    `Hi ${name},`,
    "Your account has been permanently banned for violating our community guidelines.",
    ...(reason ? [`Reason: ${reason}`] : []),
    supportEmail
      ? `If you believe this was a mistake, contact us at ${supportEmail}.`
      : "If you believe this was a mistake, contact the support team.",
  ].join("\n\n");

  return { subject: `Your account has been banned - ${BRAND_NAME}`, html, text };
};