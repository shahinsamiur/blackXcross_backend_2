import {
  BRAND_NAME,
  EmailTemplate,
  button,
  formatRequestTime,
  infoPanel,
  paragraph,
  renderEmailLayout,
  stepsList,
} from "./emailLayout.js";

interface VerificationEmailInput {
  name: string;
  url: string;
}

export const buildVerificationEmail = ({
  name,
  url,
}: VerificationEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      `Welcome to ${BRAND_NAME}, a community where investigators work together on unsolved cases. Before you can submit cases, publish theories, or join groups, we need to confirm that this email address belongs to you.`,
    ),
    button("Verify my email", url),
    stepsList([
      {
        title: "Verify your email",
        description: "Click the button above to activate your account.",
      },
      {
        title: "Set up your dossier",
        description: "Add a profile so other investigators know who you are.",
      },
      {
        title: "Start investigating",
        description:
          "Browse open cases, share evidence, and test your theories.",
      },
    ]),
    infoPanel("Security details", [
      "This link is valid for <strong>24 hours</strong> and can be used once.",
      `Requested: ${formatRequestTime()}`,
    ]),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Confirm your email to activate your account.",
    eyebrow: "Case file / Account verification",
    heading: "Verify your email address",
    name,
    content,
    note: "If you didn't create a BLACK×CROSS account, you can safely ignore this email. No account will be activated without this confirmation.",
  });

  const text = [
    `Hi ${name},`,
    `Welcome to ${BRAND_NAME}. Please confirm your email address to activate your account.`,
    `Verify your email: ${url}`,
    "This link is valid for 24 hours and can be used once.",
    "If you didn't create a BLACK×CROSS account, you can safely ignore this email.",
  ].join("\n\n");

  return { subject: `Verify your email address - ${BRAND_NAME}`, html, text };
};