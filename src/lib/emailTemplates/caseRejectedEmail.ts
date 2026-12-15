import {
  BRAND_NAME,
  EmailTemplate,
  escapeHtml,
  infoPanel,
  paragraph,
  renderEmailLayout,
  supportLine,
} from "./emailLayout.js";

interface CaseRejectedEmailInput {
  name: string;
  caseTitle: string;
  reason?: string;
  supportEmail: string;
}

export const buildCaseRejectedEmail = ({
  name,
  caseTitle,
  reason,
  supportEmail,
}: CaseRejectedEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      "After review, your case could not be published because it does not meet our community guidelines.",
    ),
    infoPanel("Rejected case", [`<strong>${escapeHtml(caseTitle)}</strong>`]),
    ...(reason ? [infoPanel("Reason", [escapeHtml(reason)])] : []),
    paragraph(
      `If you think this was a mistake, ${supportLine(supportEmail)}.`,
    ),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Your case could not be published.",
    eyebrow: "Case file / Review result",
    heading: "Your case was not published",
    name,
    content,
    note: "You are welcome to submit a new case that follows the community guidelines.",
  });

  const text = [
    `Hi ${name},`,
    `Your case "${caseTitle}" could not be published because it does not meet our community guidelines.`,
    ...(reason ? [`Reason: ${reason}`] : []),
    supportEmail
      ? `If you think this was a mistake, contact us at ${supportEmail}.`
      : "If you think this was a mistake, contact the support team.",
  ].join("\n\n");

  return { subject: `Your case was not published - ${BRAND_NAME}`, html, text };
};