import nodemailer from 'nodemailer';

type Env = Record<string, string | undefined>;

export type EmailConfig =
  | { kind: 'smtp'; host: string; port: number; secure: boolean; user: string; pass: string; from: string; to: string }
  | { kind: 'none'; reason: string };

/**
 * Reads SMTP settings from environment variables. Any mailbox works; Gmail with an app
 * password is the default. SMTP_HOST defaults to Gmail; port 465 uses TLS, anything else STARTTLS.
 * Mail goes to ALLOWED_EMAIL, or to the sending account itself when that is unset.
 */
export function emailConfig(env: Env = process.env): EmailConfig {
  if (env.SMTP_USER && env.SMTP_PASS) {
    const port = Number(env.SMTP_PORT || 465);
    const from = env.ALERT_FROM_EMAIL || `Job Tracker <${env.SMTP_USER}>`;
    return {
      kind: 'smtp',
      host: env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      user: env.SMTP_USER,
      // Google shows app passwords in groups of four ("abcd efgh ..."); spaces aren't part of it.
      pass: env.SMTP_PASS.replace(/\s+/g, ''),
      from,
      to: env.ALLOWED_EMAIL || env.SMTP_USER,
    };
  }
  return { kind: 'none', reason: 'Email is not configured: set SMTP_USER (your Gmail address) and SMTP_PASS (a Gmail app password), then redeploy.' };
}

/** Sends one email to the owner over SMTP. */
export async function sendEmailToOwner(subject: string, html: string, config: EmailConfig = emailConfig()): Promise<void> {
  if (config.kind === 'none') throw new Error(config.reason);
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
  });
  await transport.sendMail({ from: config.from, to: config.to, subject, html });
}
