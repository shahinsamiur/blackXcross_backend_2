import env from "../../config/env.js";

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

interface LayoutOptions {
  preheader: string;
  eyebrow: string;
  heading: string;
  name: string;
  content: string;
  note: string;
}

export const BRAND_NAME = "BLACK×CROSS";

// Email clients ignore CSS variables, so colors must be literal values here.
const COLORS = {
  page: "#09090b",
  card: "#141418",
  panel: "#0e0e11",
  border: "#2a2a31",
  heading: "#ffffff",
  body: "#cfcfd6",
  muted: "#8a8a94",
  accent: "#c81e1e",
  accentText: "#ffffff",
};

const FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO = "'Courier New',Courier,monospace";

export const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const formatRequestTime = (): string =>
  `${new Date().toUTCString().replace("GMT", "UTC")}`;

export const paragraph = (content: string): string =>
  `<p style="margin:0 0 18px;font-family:${FONT};font-size:15px;line-height:25px;color:${COLORS.body};">${content}</p>`;

export const button = (label: string, url: string): string => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;">
    <tr>
      <td align="center" bgcolor="${COLORS.accent}" style="border-radius:4px;">
        <a href="${url}" target="_blank" style="display:inline-block;padding:15px 36px;font-family:${FONT};font-size:14px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:${COLORS.accentText};text-decoration:none;border-radius:4px;">${label}</a>
      </td>
    </tr>
  </table>
  <p style="margin:0 0 28px;font-family:${FONT};font-size:12px;line-height:19px;color:${COLORS.muted};">
    Button not working? Copy and paste this link into your browser:<br>
    <a href="${url}" style="color:${COLORS.muted};word-break:break-all;">${url}</a>
  </p>`;

export const infoPanel = (title: string, lines: string[]): string => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;">
    <tr>
      <td bgcolor="${COLORS.panel}" style="background-color:${COLORS.panel};border:1px solid ${COLORS.border};border-left:3px solid ${COLORS.accent};padding:16px 20px;">
        <p style="margin:0 0 10px;font-family:${MONO};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${COLORS.accent};">${title}</p>
        ${lines
          .map(
            (line) =>
              `<p style="margin:0 0 6px;font-family:${FONT};font-size:13px;line-height:21px;color:${COLORS.body};">${line}</p>`,
          )
          .join("")}
      </td>
    </tr>
  </table>`;

export const stepsList = (
  steps: { title: string; description: string }[],
): string => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;">
    ${steps
      .map(
        (step, index) => `
    <tr>
      <td width="40" valign="top" style="padding:0 0 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td width="28" height="28" align="center" valign="middle" bgcolor="${COLORS.panel}" style="width:28px;height:28px;border:1px solid ${COLORS.accent};border-radius:14px;font-family:${MONO};font-size:13px;font-weight:bold;color:${COLORS.accent};">${index + 1}</td>
          </tr>
        </table>
      </td>
      <td valign="top" style="padding:0 0 16px;">
        <p style="margin:0 0 2px;font-family:${FONT};font-size:14px;font-weight:bold;color:${COLORS.heading};">${step.title}</p>
        <p style="margin:0;font-family:${FONT};font-size:13px;line-height:20px;color:${COLORS.muted};">${step.description}</p>
      </td>
    </tr>`,
      )
      .join("")}
  </table>`;

export const renderEmailLayout = ({
  preheader,
  eyebrow,
  heading,
  name,
  content,
  note,
}: LayoutOptions): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${heading}</title>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.page};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.page}">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
          <tr>
            <td align="center" style="padding:0 0 6px;font-family:${FONT};font-size:26px;font-weight:bold;letter-spacing:6px;color:${COLORS.heading};">
              BLACK<span style="color:${COLORS.accent};">&times;</span>CROSS
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:0 0 28px;font-family:${MONO};font-size:10px;letter-spacing:3px;text-transform:uppercase;color:${COLORS.muted};">
              Crowdsourced cold case investigation
            </td>
          </tr>
          <tr>
            <td bgcolor="${COLORS.card}" style="background-color:${COLORS.card};border:1px solid ${COLORS.border};border-top:4px solid ${COLORS.accent};padding:40px 40px 32px;">
              <p style="margin:0 0 14px;font-family:${MONO};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${COLORS.accent};">${eyebrow}</p>
              <h1 style="margin:0 0 24px;font-family:${FONT};font-size:26px;line-height:34px;font-weight:bold;color:${COLORS.heading};">${heading}</h1>
              <p style="margin:0 0 18px;font-family:${FONT};font-size:15px;line-height:25px;color:${COLORS.heading};">Hi ${escapeHtml(name)},</p>
              ${content}
              <hr style="border:none;border-top:1px solid ${COLORS.border};margin:4px 0 20px;">
              <p style="margin:0;font-family:${FONT};font-size:12px;line-height:20px;color:${COLORS.muted};">${note}</p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:28px 16px 0;font-family:${FONT};font-size:12px;line-height:19px;color:${COLORS.muted};">
              You received this email because of an action on your ${BRAND_NAME} account.<br>
              This is an automated message. Please do not reply.<br><br>
              <a href="${env.frontendUrl}" style="color:${COLORS.muted};">${env.frontendUrl.replace(/^https?:\/\//, "")}</a>
              &nbsp;&bull;&nbsp; &copy; ${new Date().getFullYear()} ${BRAND_NAME}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

export const supportLine = (supportEmail: string): string =>
  supportEmail
    ? `contact us at <a href="mailto:${supportEmail}" style="color:#c81e1e;">${supportEmail}</a>`
    : "contact the support team";