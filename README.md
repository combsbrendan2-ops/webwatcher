# Job Tracker

A private, single-user job application tracker:

- **Overview**: pipeline by status, key numbers, upcoming deadlines, priority matches, and source health at a glance.
- **Applications**: a sheet-style table with inline editing, sort, search, status filters, and CSV import/export. Keyboard: `/` searches, `n` adds a row.
- **Watchlist**: companies on Greenhouse, Lever, Ashby, SmartRecruiters, Workday, or any careers page. New postings that match your keywords alert you right away; the rest go into a daily digest.
- **Closed portals**: pages watched for changes. A change that contains a priority word (`apply`, `open`, `now accepting`) or one of your keywords alerts you.
- **Alerts**: email (from your own Gmail or other mailbox) and macOS/iOS web push (installed as a Home Screen / Dock app).

Stack: Next.js (App Router) on Vercel, Supabase (Postgres + magic-link auth), and a standalone checker that runs in GitHub Actions every 5 minutes. Designed to cost $0/month on free tiers.

## Setup

### 1. Supabase

1. Create a project.
2. In the SQL editor, run each migration once, in order:
   1. `supabase/migrations/0001_init.sql`: tables, row-level security, default settings
   2. `supabase/migrations/0002_claim.sql`: the function that claims alerts so none is sent twice
   3. `supabase/migrations/0003_deadline_contact.sql`: the Deadline and Contact columns
3. From **Project Settings → API**, copy the project URL and the `service_role` key. The app's server and the checker both use the service role key, which bypasses row-level security. It is server-only and never sent to the browser. The anon key can't read or write any data.

### 2. Email

Alerts and the daily digest are sent from your own mailbox over SMTP. With Gmail:

1. Turn on 2-Step Verification for the Google account.
2. Create an app password at <https://myaccount.google.com/apppasswords> (name it "Job Tracker"). Google shows 16 letters; spaces don't matter.
3. Set `SMTP_USER` to your Gmail address and `SMTP_PASS` to the app password.

Gmail is the default (`smtp.gmail.com`, port 465). For other providers also set `SMTP_HOST` and `SMTP_PORT`, e.g. Outlook: `smtp.office365.com` / `587`; iCloud: `smtp.mail.me.com` / `587` (with an app-specific password). Mail goes to `ALLOWED_EMAIL`, or back to `SMTP_USER` if that's empty. Resend still works instead: set `RESEND_API_KEY` and `ALERT_FROM_EMAIL`.

### 3. Web push keys

```bash
npx web-push generate-vapid-keys
```

Use the public key as `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and the private key as `VAPID_PRIVATE_KEY`. Set `VAPID_SUBJECT` to a `mailto:` address you control.

### 4. Vercel

Import this repository and set the environment variables listed in `.env.example`:

- `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`): the project URL
- `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`): the server key, never exposed to the browser

If you connected Supabase through Vercel's Supabase integration, it sets these for you under one of those names; the app accepts either.
- `APP_PASSWORD`: the password for opening the app (see **Access** below). Set it: without it, anyone with the URL can read and change your data.
- `ALLOWED_EMAIL`: the address alerts and the daily digest are sent to
- `APP_URL`: the deployed URL, e.g. `https://your-app.vercel.app`, used for links in notifications
- `SMTP_USER`, `SMTP_PASS` (and `SMTP_HOST`, `SMTP_PORT` if not Gmail)
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`

### 5. GitHub Actions secrets

The checker and digest workflows (`.github/workflows/check.yml`, `digest.yml`) read these repository secrets:

`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SMTP_USER`, `SMTP_PASS`, `ALLOWED_EMAIL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (plus `SMTP_HOST` and `SMTP_PORT` if you don't use Gmail)

Keep the repository public so Actions minutes stay free. Run **Check** once with *Run workflow* to confirm a green run and a summary line in the log.

### 6. Install on your Mac

1. Open the app in Safari and choose **File → Add to Dock**.
2. Open it from the Dock, then go to **Settings → Enable push on this device** and allow notifications.
3. **Send test notification** should show a macOS notification. Clicking it opens the app.

## Access

The app is protected by the password in the `APP_PASSWORD` environment variable. Every page and `/api/push/subscribe` redirects to `/login` until you enter it. Signing in sets a 90-day, HTTP-only cookie. To change the password, update `APP_PASSWORD` in Vercel and redeploy; every device is signed out.

If `APP_PASSWORD` is empty, there is no login and anyone with the URL can view and change data.

## Local development

```bash
cp .env.example .env.local   # fill in values
npm install
npm run dev
npm test                     # Vitest
npm run check                # run one checker pass locally (needs the checker env vars)
npm run digest              # run the digest logic (sends only when due)
```

## Operational notes

- GitHub may delay scheduled runs, sometimes by many minutes. The checker uses a `concurrency` group so overlapping runs queue, and alerts are claimed atomically so a delayed run never sends a duplicate.
- The first check of each company records a baseline and sends no alerts, so adding a company does not flood you with its existing postings.
- A source that fails three times in a row is flagged on the Companies page and in the digest.
- On public repositories, GitHub disables scheduled workflows after 60 days without repository activity. Re-enable them from the Actions tab if the checker stops running.
