import {
  BRAND_NAME,
  EmailTemplate,
  escapeHtml,
  infoPanel,
  paragraph,
  renderEmailLayout,
  stepsList,
} from "./emailLayout.js";

interface CaseUnderReviewEmailInput {
  name: string;
  caseTitle: string;
}

export const buildCaseUnderReviewEmail = ({
  name,
  caseTitle,
}: CaseUnderReviewEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      "Thank you for submitting your case. Our automated check marked it for a manual review, so it is not public yet. This is a routine step and does not mean anything is wrong.",
    ),
    infoPanel("Submitted case", [`<strong>${escapeHtml(caseTitle)}</strong>`]),
    stepsList([
      {
        title: "Review in progress",
        description: "A moderator will check your case and its evidence.",
      },
      {
        title: "You will be notified",
        description:
          "We will email you as soon as the case is published or if changes are needed.",
      },
    ]),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Your case is waiting for a manual review.",
    eyebrow: "Case file / Under review",
    heading: "Your case is under review",
    name,
    content,
    note: "There is nothing you need to do right now.",
  });

  const text = [
    `Hi ${name},`,
    `Your case "${caseTitle}" was marked for a manual review and is not public yet.`,
    "We will email you as soon as it is published or if changes are needed.",
  ].join("\n\n");

  return { subject: `Your case is under review - ${BRAND_NAME}`, html, text };
};