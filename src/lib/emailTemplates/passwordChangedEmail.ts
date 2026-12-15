import {
  BRAND_NAME,
  EmailTemplate,
  button,
  formatRequestTime,
  infoPanel,
  paragraph,
  renderEmailLayout,
} from "./emailLayout.js";

interface PasswordChangedEmailInput {
  name: string;
  loginUrl: string;
  forgotPasswordUrl: string;
}

export const buildPasswordChangedEmail = ({
  name,
  loginUrl,
  forgotPasswordUrl,
}: PasswordChangedEmailInput): EmailTemplate => {
  const content = [
    paragraph(
      "This is a confirmation that the password for your account was changed successfully. You can now log in with your new password.",
    ),
    button("Log in", loginUrl),
    infoPanel("What happened", [
      `Password changed: ${formatRequestTime()}`,
      "All existing sessions were signed out for your protection.",
    ]),
    infoPanel("Wasn't you?", [
      `If you didn't make this change, <a href="${forgotPasswordUrl}" style="color:#c81e1e;">reset your password immediately</a> and review your account activity.`,
    ]),
  ].join("");

  const html = renderEmailLayout({
    preheader: "Your password was changed successfully.",
    eyebrow: "Case file / Security notice",
    heading: "Your password was changed",
    name,
    content,
    note: "This notice was sent to protect your account. You don't need to take any action if you made this change.",
  });

  const text = [
    `Hi ${name},`,
    "This is a confirmation that your password was changed successfully. All existing sessions were signed out.",
    `Log in: ${loginUrl}`,
    `If you didn't make this change, reset your password immediately: ${forgotPasswordUrl}`,
  ].join("\n\n");

  return { subject: `Your password was changed - ${BRAND_NAME}`, html, text };
};