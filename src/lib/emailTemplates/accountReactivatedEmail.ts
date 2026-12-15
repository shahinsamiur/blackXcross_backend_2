import {
  BRAND_NAME,
  EmailTemplate,
  button,
  paragraph,
  renderEmailLayout,
} from "./emailLayout.js";

interface AccountReactivatedEmailInput {
  name: string;
  loginUrl: string;
}

export const buildAccountReactivatedEmail = ({
  name,
  loginUrl,
}: AccountReactivatedEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      "Your account has been reactivated by our moderation team. You can log in and use the platform again.",
    ),
    button("Log in", loginUrl),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Your account has been reactivated.",
    eyebrow: "Case file / Account notice",
    heading: "Your account is active again",
    name,
    content,
    note: `Please follow the ${BRAND_NAME} community guidelines to keep your account in good standing.`,
  });

  const text = [
    `Hi ${name},`,
    "Your account has been reactivated. You can log in and use the platform again.",
    `Log in: ${loginUrl}`,
  ].join("\n\n");

  return { subject: `Your account has been reactivated - ${BRAND_NAME}`, html, text };
};