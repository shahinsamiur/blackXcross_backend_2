import { Resend } from "resend";
import env from "../config/env.js";
import { EmailTemplate } from "./emailTemplates/emailLayout.js";
import { buildVerificationEmail } from "./emailTemplates/verificationEmail.js";
import { buildPasswordResetEmail } from "./emailTemplates/passwordResetEmail.js";
import { buildPasswordChangedEmail } from "./emailTemplates/passwordChangedEmail.js";
import { buildWelcomeEmail } from "./emailTemplates/welcomeEmail.js";

const resend = env.resendApiKey ? new Resend(env.resendApiKey) : null;

const sendEmail = async (to: string, template: EmailTemplate): Promise<void> => {
  if (!resend) {
    console.warn(`[mailer] RESEND_API_KEY not set. Email to ${to} not sent.`);
    console.info(`[mailer] ${template.subject}\n${template.text}`);
    return;
  }

  const { error } = await resend.emails.send({
    from: env.emailFrom,
    to,
    subject: template.subject,
    html: template.html,
    text: template.text,
  });

  if (error) {
    throw new Error(`Resend failed: ${error.name} - ${error.message}`);
  }
};

export const sendVerificationEmail = async (
  to: string,
  name: string,
  rawToken: string,
): Promise<void> => {
  const url = `${env.frontendUrl}/auth/verify-email?token=${rawToken}`;
  await sendEmail(to, buildVerificationEmail({ name, url }));
};

export const sendPasswordResetEmail = async (
  to: string,
  name: string,
  rawToken: string,
): Promise<void> => {
  const url = `${env.frontendUrl}/auth/reset-password?token=${rawToken}`;
  await sendEmail(to, buildPasswordResetEmail({ name, url }));
};

export const sendPasswordChangedEmail = async (
  to: string,
  name: string,
): Promise<void> => {
  await sendEmail(
    to,
    buildPasswordChangedEmail({
      name,
      loginUrl: `${env.frontendUrl}/auth/login`,
      forgotPasswordUrl: `${env.frontendUrl}/auth/forgot-password`,
    }),
  );
};

export const sendWelcomeEmail = async (
  to: string,
  name: string,
): Promise<void> => {
  await sendEmail(to, buildWelcomeEmail({ name, url: env.frontendUrl }));
};