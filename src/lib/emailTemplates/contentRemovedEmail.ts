import {
  BRAND_NAME,
  EmailTemplate,
  escapeHtml,
  infoPanel,
  paragraph,
  renderEmailLayout,
  supportLine,
} from "./emailLayout.js";

interface ContentRemovedEmailInput {
  name: string;
  contentType: string;
  reason?: string;
  supportEmail: string;
}

export const buildContentRemovedEmail = ({
  name,
  contentType,
  reason,
  supportEmail,
}: ContentRemovedEmailInput): EmailTemplate => {
  const label = contentType.toLowerCase();

  const content = [
    paragraph(
      `One of your ${escapeHtml(label)}s was removed by our moderation team because it violates our community guidelines.`,
    ),
    ...(reason ? [infoPanel("Reason", [escapeHtml(reason)])] : []),
    paragraph(
      `Repeated violations may lead to a suspended or banned account. If you think this was a mistake, ${supportLine(supportEmail)}.`,
    ),
  ].join("");

  const html = renderEmailLayout({
    preheader: `Your ${label} was removed.`,
    eyebrow: "Case file / Moderation notice",
    heading: `Your ${escapeHtml(label)} was removed`,
    name,
    content,
    note: `Please review the ${BRAND_NAME} community guidelines before posting again.`,
  });

  const text = [
    `Hi ${name},`,
    `One of your ${label}s was removed by our moderation team because it violates our community guidelines.`,
    ...(reason ? [`Reason: ${reason}`] : []),
    supportEmail
      ? `If you think this was a mistake, contact us at ${supportEmail}.`
      : "If you think this was a mistake, contact the support team.",
  ].join("\n\n");

  return { subject: `Your ${label} was removed - ${BRAND_NAME}`, html, text };
};