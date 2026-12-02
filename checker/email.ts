import nodemailer from 'nodemailer';
import { Resend } from 'resend';

type Env = Record<string, string | undefined>;

export type EmailConfig =
  | { kind: 'smtp'; host: string; port: number; secure: boolean; user: string; pass: string; from: string; to: string }
  | { kind: 'resend'; apiKey: string; from: string; to: string }
  | { kind: 'none'; reason: string };

/**
 * Picks how to send email from environment variables:
 * - SMTP (any mailbox, e.g. Gmail with an app password) when SMTP_USER and SMTP_PASS are set.
 *   SMTP_HOST defaults to Gmail; port 465 uses TLS, anything else uses STARTTLS.
 * - Resend when RESEND_API_KEY is set.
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
  if (env.RESEND_API_KEY) {
    if (!env.ALERT_FROM_EMAIL || !env.ALLOWED_EMAIL) return { kind: 'none', reason: 'Resend needs ALERT_FROM_EMAIL and ALLOWED_EMAIL.' };
    return { kind: 'resend', apiKey: env.RESEND_API_KEY, from: env.ALERT_FROM_EMAIL, to: env.ALLOWED_EMAIL };
  }
  return { kind: 'none', reason: 'Email is not configured: set SMTP_USER and SMTP_PASS (or RESEND_API_KEY).' };
}

/** Sends one email to the owner using whichever provider is configured. */
export async function sendEmailToOwner(subject: string, html: string, config: EmailConfig = emailConfig()): Promise<void> {
  if (config.kind === 'none') throw new Error(config.reason);
  if (config.kind === 'resend') {
    const { error } = await new Resend(config.apiKey).emails.send({ from: config.from, to: config.to, subject, html });
    if (error) throw new Error(error.message);
    return;
  }
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
  });
  await transport.sendMail({ from: config.from, to: config.to, subject, html });
}
