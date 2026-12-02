# Job Tracker

A private, single-user job application tracker:

- **Overview**: pipeline by status, key numbers, upcoming deadlines, priority matches, and source health at a glance.
- **Applications**: a sheet-style table with inline editing, sort, search, status filters, and CSV import/export. Keyboard: `/` searches, `n` adds a row.
- **Watchlist**: companies on Greenhouse, Lever, Ashby, SmartRecruiters, Workday, or any careers page. New postings that match your keywords alert you right away; the rest go into a daily digest.
- **Closed portals**: pages watched for changes. A change that contains a priority word (`apply`, `open`, `now accepting`) or one of your keywords alerts you.
- **Alerts**: email (Resend) and macOS/iOS web push (installed as a Home Screen / Dock app).

Stack: Next.js (App Router) on Vercel, Supabase (Postgres + magic-link auth), and a standalone checker that runs in GitHub Actions every 5 minutes. Designed to cost $0/month on free tiers.

## Setup

### 1. Supabase

1. Create a project.
2. Run the migrations in order in the SQL editor: `supabase/migrations/0001_init.sql`, then `supabase/migrations/0002_claim.sql`.
3. Set the allow-listed account. Row-level security only lets this email read and write data:

   ```sql
   alter database postgres set app.allowed_email = 'you@example.com';
   ```

   Open a new session (or reconnect) after changing it.
4. Row-level security is on, so the anon key can't read or write data. The app's server reads and writes with `SUPABASE_SERVICE_ROLE_KEY` (server-only, never sent to the browser).

### 2. Resend

Create an API key. Use a verified sending domain, or the sandbox sender while testing. The value you choose goes in `ALERT_FROM_EMAIL`.

### 3. Web push keys

```bash
npx web-push generate-vapid-keys
```

Use the public key as `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and the private key as `VAPID_PRIVATE_KEY`. Set `VAPID_SUBJECT` to a `mailto:` address you control.

### 4. Vercel

Import this repository and set the environment variables listed in `.env.example`:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only, never exposed to the browser)
- `ALLOWED_EMAIL`, `APP_URL`
- `APP_PASSWORD` (optional, recommended): requires a password to open the app
- `RESEND_API_KEY`, `ALERT_FROM_EMAIL`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`

### 5. GitHub Actions secrets

The checker and digest workflows (`.github/workflows/check.yml`, `digest.yml`) read these repository secrets:

`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `ALERT_FROM_EMAIL`, `ALLOWED_EMAIL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`

Keep the repository public so Actions minutes stay free. Run **Check** once with *Run workflow* to confirm a green run and a summary line in the log.

### 6. Install on your Mac

1. Open the app in Safari and choose **File → Add to Dock**.
2. Open it from the Dock, then go to **Settings → Enable push on this device** and allow notifications.
3. **Send test notification** should show a macOS notification. Clicking it opens the app.

## Access

Set `APP_PASSWORD` to put the whole app, including `/api/push/subscribe`, behind a password. Signing in sets a 90-day, HTTP-only cookie; changing the password signs every device out. Without `APP_PASSWORD`, anyone with the URL can view and change data, so set it before storing anything sensitive.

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
