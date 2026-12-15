import {
  BRAND_NAME,
  EmailTemplate,
  button,
  escapeHtml,
  infoPanel,
  paragraph,
  renderEmailLayout,
} from "./emailLayout.js";

interface CasePublishedEmailInput {
  name: string;
  caseTitle: string;
  caseUrl: string;
}

export const buildCasePublishedEmail = ({
  name,
  caseTitle,
  caseUrl,
}: CasePublishedEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      "Good news. Your case passed review and is now public. Other investigators can read it, add theories and discuss it.",
    ),
    infoPanel("Published case", [`<strong>${escapeHtml(caseTitle)}</strong>`]),
    button("View my case", caseUrl),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Your case is now live.",
    eyebrow: "Case file / Published",
    heading: "Your case is now published",
    name,
    content,
    note: "Share the link to help your case reach more investigators.",
  });

  const text = [
    `Hi ${name},`,
    `Your case "${caseTitle}" passed review and is now public.`,
    `View your case: ${caseUrl}`,
  ].join("\n\n");

  return { subject: `Your case is now published - ${BRAND_NAME}`, html, text };
};