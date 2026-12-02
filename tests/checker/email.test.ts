import { describe, it, expect } from 'vitest';
import { emailConfig } from '@/checker/email';

describe('emailConfig', () => {
  it('defaults SMTP to Gmail over TLS and strips app-password spaces', () => {
    expect(emailConfig({ SMTP_USER: 'me@gmail.com', SMTP_PASS: 'abcd efgh ijkl mnop' })).toEqual({
      kind: 'smtp', host: 'smtp.gmail.com', port: 465, secure: true, user: 'me@gmail.com', pass: 'abcdefghijklmnop',
      from: 'Job Tracker <me@gmail.com>', to: 'me@gmail.com',
    });
  });
  it('honours a custom host, STARTTLS port, sender and recipient', () => {
    const c = emailConfig({ SMTP_HOST: 'smtp.office365.com', SMTP_PORT: '587', SMTP_USER: 'me@outlook.com', SMTP_PASS: 'p', ALERT_FROM_EMAIL: 'me@outlook.com', ALLOWED_EMAIL: 'other@x.com' });
    expect(c).toMatchObject({ host: 'smtp.office365.com', port: 587, secure: false, from: 'me@outlook.com', to: 'other@x.com' });
  });
  it('reports when SMTP is not set, naming only the SMTP variables', () => {
    const c = emailConfig({ SMTP_USER: 'a' });
    expect(c.kind).toBe('none');
    if (c.kind === 'none') expect(c.reason).not.toMatch(/resend/i);
  });
});
