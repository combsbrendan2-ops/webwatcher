# Job Application Tracker — Design

**Date:** 2026-12-02 · **Status:** Approved

## 1. Intent

A private, single-user web app for job searching that:

1. Tracks applications in a spreadsheet-style table.
2. Notifies the owner as soon as practical when a watched company posts a new opening, with louder alerts for roles matching chosen keywords.
3. Watches links to application portals that aren't open yet and reports when they change.

Success = no target posting is noticed late, and no separate spreadsheet is needed.

## 2. Goals / Non-goals / Anti-goals

**Goals**
- Spreadsheet-style applications table: inline editing, sort, filter, CSV import/export.
- Watchlist of companies; detect *any* new posting.
- Priority keywords that trigger an **immediate** alert.
- Closed-portal watch: change detection on saved URLs.
- Daily email digest + instant priority alerts by email and macOS notification.
- Lowest practical latency on a free setup.

**Non-goals**
- Auto-applying or form filling.
- Multi-user / sharing.
- A native macOS app.

**Anti-goals**
- Noisy alerts: generic page-diff must ignore cosmetic changes.
- Silent failure: a source that keeps erroring must be visibly flagged.
- Getting IP-blocked from over-polling.

## 3. Constraints

- **Hosting:** Vercel (Hobby/free).
- **Scheduler:** GitHub Actions cron, every 5 minutes (the minimum). GitHub may delay or skip scheduled runs, so realistic latency is ~5–30 min. Accepted.
- **Repo is public** so Actions minutes are unlimited. The repo contains code only — no personal data, no secrets. All user data lives in the database; all keys live in GitHub/Vercel secrets.
- **macOS notifications:** Web Push, most reliable when installed to the Dock via Safari (macOS Sonoma+). Email is the backstop.
- **Budget:** $0/month.

## 4. Approaches considered

| | Approach | Latency | Cost | Trade-off |
|---|---|---|---|---|
| ✅ | **Vercel + GitHub Actions cron (5 min)** | ~5–30 min | $0 | Free and simple; scheduler timing varies. |
| | Vercel + Cloudflare Worker (1 min) | ~1–3 min | $0–5 | Precise; per-run CPU limits, no JS rendering. |
| | Vercel + always-on worker (Railway/Fly) | ~1–2 min | ~$5 | Fastest and most robust; ongoing cost. |

**Picked:** GitHub Actions, for zero cost. The checker is a standalone script so it can be moved to a Worker or always-on host later without a rewrite.

## 5. Design

### 5.1 Architecture
```
 Browser / Safari Dock app ──► Next.js app on Vercel ──► Supabase (Postgres + Auth)
                                                              ▲
 GitHub Actions (cron */5) ──► checker script (Node) ─────────┘
                                   │
                                   ├─► Resend (email: priority alerts + daily digest)
                                   └─► Web Push (macOS notifications)
```
The checker runs inside GitHub Actions and talks to the database directly.

### 5.2 Applications table
- Columns: Company, Role, Category (free-form tag), Status, Date applied, Deadline, Location, Link, Contact, Next step, Notes.
- Status: Not started, Applied, Online assessment, Interview, Final round, Offer, Rejected, Withdrawn.
- Inline editing, sort, search, filter by status/category, add/delete rows.
- CSV import (column mapping) and export.
- "Add to applications" from any new posting, prefilled.

### 5.3 Watched companies
- Add by pasting a careers URL; source is auto-detected:
  - **Greenhouse / Lever / Ashby / SmartRecruiters** → public JSON job feeds.
  - **Workday** → the site's public jobs search endpoint (JSON).
  - **Other** → fetch page, extract job-like links (title + URL); new links = new postings.
- Postings stored with a stable ID; unseen = new. First check records a baseline only (no alert flood).
- Health per company: last checked, last success, consecutive failures. 3+ failures → red badge in the UI and a line in the digest.

### 5.4 Priority keywords
- Case-insensitive keywords/phrases matched against job titles (optionally location).
- Match → immediate email + push, pinned at the top of the next digest.

### 5.5 Closed portals
- Saved URL + label.
- Each run: fetch, strip scripts/styles/nav, normalize whitespace, hash main text. Changed hash → store a short before/after snippet.
- Changes go in the digest. If the new text contains "apply", "open", "now accepting" or a priority keyword → priority alert.
- Checked every run.

### 5.6 Notifications
- **Priority alert:** sent in the same checker run; email + Web Push.
- **Daily digest:** 8:00 AM America/New_York (configurable) — new postings by company, portal changes, failing sources.
- Settings: enable push on this device, test notification, digest time.

### 5.7 Auth & security
- Supabase Auth magic link, restricted to an allow-listed email set via environment variable.
- Row-level security on all tables.
- Checker uses a service key held only in GitHub Actions secrets.
- Nothing personal is committed: no emails, seeds with real data, or keys.

### 5.8 Politeness
- Browser User-Agent, one request per source per run, small jitter, back off on 429/403.

### 5.9 Data model (sketch)
`applications`, `companies` (name, careers_url, source_type, source_config, health), `postings` (company_id, external_id, title, location, url, first_seen_at, is_priority, notified_at), `keywords`, `portals` (url, label, last_hash, last_snippet, changed_at), `push_subscriptions`, `settings`.

### 5.10 Stack
Next.js (App Router) + TypeScript, Tailwind, TanStack Table, Supabase, Resend, `web-push` (VAPID), Vitest. PWA manifest + service worker for Dock install and push.

## 6. Delivery
- Public GitHub repo, deployed to Vercel; `check.yml` on `*/5 * * * *` + `workflow_dispatch`; `digest.yml` daily.
- README setup guide: Supabase project, Resend key, VAPID keys, secrets, Dock install.

## 7. Left to the builder
UI layout and styling, generic-page parsing heuristics, retry/backoff values, schema details, test shape.
