import {
  BRAND_NAME,
  EmailTemplate,
  button,
  infoPanel,
  paragraph,
  renderEmailLayout,
} from "./emailLayout.js";

interface WelcomeEmailInput {
  name: string;
  url: string;
}

export const buildWelcomeEmail = ({
  name,
  url,
}: WelcomeEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      `Your email is verified and your account is fully active. You are now part of a community that investigates unsolved cases together.`,
    ),
    infoPanel("What you can do now", [
      "&bull; Submit your own cases and upload evidence",
      "&bull; Publish theories and discuss them with other investigators",
      "&bull; Follow investigators and join investigation groups",
      "&bull; Message other members and share files",
    ]),
    button("Start investigating", url),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Your email is verified. Welcome to the investigation.",
    eyebrow: "Case file / Account active",
    heading: "Welcome, investigator",
    name,
    content,
    note: "Thanks for joining. Please keep your discussions respectful and your evidence accurate.",
  });

  const text = [
    `Hi ${name},`,
    "Your email is verified and your account is fully active.",
    "You can now submit cases, publish theories, follow investigators, join groups, and message other members.",
    `Start investigating: ${url}`,
  ].join("\n\n");

  return { subject: `Welcome to ${BRAND_NAME}`, html, text };
};