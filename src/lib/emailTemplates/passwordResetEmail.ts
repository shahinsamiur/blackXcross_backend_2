import {
  BRAND_NAME,
  EmailTemplate,
  button,
  formatRequestTime,
  infoPanel,
  paragraph,
  renderEmailLayout,
} from "./emailLayout.js";

interface PasswordResetEmailInput {
  name: string;
  url: string;
}

export const buildPasswordResetEmail = ({
  name,
  url,
}: PasswordResetEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      "We received a request to reset the password for your account. Use the button below to choose a new password.",
    ),
    button("Reset my password", url),
    infoPanel("Security details", [
      "This link is valid for <strong>1 hour</strong> and can be used once.",
      "After the reset, you will be signed out of all devices.",
      `Requested: ${formatRequestTime()}`,
    ]),
    paragraph(
      "For your security, never share this link with anyone. Our team will never ask you for your password.",
    ),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Use this link to choose a new password.",
    eyebrow: "Case file / Password reset",
    heading: "Reset your password",
    name,
    content,
    note: "If you didn't request a password reset, you can safely ignore this email. Your password will not change unless you click the link above.",
  });

  const text = [
    `Hi ${name},`,
    "We received a request to reset the password for your account.",
    `Reset your password: ${url}`,
    "This link is valid for 1 hour and can be used once.",
    "If you didn't request this, you can safely ignore this email. Your password will not change.",
  ].join("\n\n");

  return { subject: `Reset your password - ${BRAND_NAME}`, html, text };
};