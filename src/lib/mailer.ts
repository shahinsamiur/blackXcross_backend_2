import { Resend } from "resend";
import env from "../config/env.js";
import { EmailTemplate } from "./emailTemplates/emailLayout.js";
import { buildVerificationEmail } from "./emailTemplates/verificationEmail.js";
import { buildPasswordResetEmail } from "./emailTemplates/passwordResetEmail.js";
import { buildPasswordChangedEmail } from "./emailTemplates/passwordChangedEmail.js";
import { buildWelcomeEmail } from "./emailTemplates/welcomeEmail.js";
import { buildAccountSuspendedEmail } from "./emailTemplates/accountSuspendedEmail.js";
import { buildAccountBannedEmail } from "./emailTemplates/accountBannedEmail.js";
import { buildCaseUnderReviewEmail } from "./emailTemplates/caseUnderReviewEmail.js";
import { buildCasePublishedEmail } from "./emailTemplates/casePublishedEmail.js";
import { buildCaseRejectedEmail } from "./emailTemplates/caseRejectedEmail.js";
import { buildContentRemovedEmail } from "./emailTemplates/contentRemovedEmail.js";
import { buildAccountReactivatedEmail } from "./emailTemplates/accountReactivatedEmail.js";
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

export const sendAccountSuspendedEmail = async (
  to: string,
  name: string,
  reason?: string,
): Promise<void> => {
  await sendEmail(
    to,
    buildAccountSuspendedEmail({ name, reason, supportEmail: env.supportEmail }),
  );
};

export const sendAccountBannedEmail = async (
  to: string,
  name: string,
  reason?: string,
): Promise<void> => {
  await sendEmail(
    to,
    buildAccountBannedEmail({ name, reason, supportEmail: env.supportEmail }),
  );
};

export const sendCaseUnderReviewEmail = async (
  to: string,
  name: string,
  caseTitle: string,
): Promise<void> => {
  await sendEmail(to, buildCaseUnderReviewEmail({ name, caseTitle }));
};

export const sendCasePublishedEmail = async (
  to: string,
  name: string,
  caseId: string,
  caseTitle: string,
): Promise<void> => {
  await sendEmail(
    to,
    buildCasePublishedEmail({
      name,
      caseTitle,
      caseUrl: `${env.frontendUrl}/cases/${caseId}`,
    }),
  );
};

export const sendCaseRejectedEmail = async (
  to: string,
  name: string,
  caseTitle: string,
  reason?: string,
): Promise<void> => {
  await sendEmail(
    to,
    buildCaseRejectedEmail({
      name,
      caseTitle,
      reason,
      supportEmail: env.supportEmail,
    }),
  );
};

export const sendContentRemovedEmail = async (
  to: string,
  name: string,
  contentType: string,
  reason?: string,
): Promise<void> => {
  await sendEmail(
    to,
    buildContentRemovedEmail({
      name,
      contentType,
      reason,
      supportEmail: env.supportEmail,
    }),
  );
};


export const sendAccountReactivatedEmail = async (
  to: string,
  name: string,
): Promise<void> => {
  await sendEmail(
    to,
    buildAccountReactivatedEmail({
      name,
      loginUrl: `${env.frontendUrl}/auth/login`,
    }),
  );
};