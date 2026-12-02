# Deploying EasyPOS

Production runs as one Docker Compose stack (`docker-compose.yml`): **db** (Postgres 17),
**server** (Bun + Hono API, port 8889) and **web** (Next.js, port 8888).
In Coolify it lives in project **EasyPOS → production** on **Server 2 (8GB)**, with
`api.easypos.co.zw → server:8889` and `easypos.co.zw` / `www.easypos.co.zw → web:8888`.

On every start the API runs `prisma migrate deploy` and then seeds the root admin
(only if that email doesn't exist yet). `GET https://api.easypos.co.zw/api/health`
shows which optional features are switched on.

## Environment variables

Set these in Coolify → EasyPOS → Environment Variables (or a `.env` beside the
compose file). Changing them needs a **Redeploy**.

### Required (already set)

| Variable | What it is | How to get it |
|---|---|---|
| `POSTGRES_PASSWORD` | Database password | Random: `openssl rand -hex 24`. Never change after first deploy without also changing it inside Postgres. |
| `JWT_SECRET` | Signs login (access) tokens | `openssl rand -hex 32`. Changing it logs everyone out. |
| `JWT_REFRESH_SECRET` | Signs refresh tokens | `openssl rand -hex 32`, different from the above. |
| `ROOT_USER_EMAIL` / `ROOT_USER_PASSWORD` | First ADMIN account (org "EasyPOS HQ", enterprise plan) | Your choice. Only used to *create* the user once — change the password in the app afterwards. |

### Optional features (leave empty to keep them off)

**Email** — invites, password-reset codes, trial welcome, invoices, website contact form.

| Variable | Where to get it |
|---|---|
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Any SMTP provider. Easiest: **Resend** (resend.com → Domains → add `easypos.co.zw`, add the DNS records it shows → SMTP: host `smtp.resend.com`, port `465`, user `resend`, pass = an API key). Alternatives: Brevo, Postmark, Zoho Mail, Gmail app password (low volume only). |
| `SMTP_FROM` | e.g. `EasyPOS <noreply@easypos.co.zw>` — must be on the domain you verified. |
| `CONTACT_INBOX` | Where website contact-form messages go. |

> Without SMTP, **"Forgot password" can't send codes** — set this up first.

**Payments (Paynow)** — in-app plan purchases. Without it, upgrade buttons show
"Online payments are not available" and you activate plans with the admin endpoint.

| Variable | Where to get it |
|---|---|
| `PAYNOW_INTEGRATION_ID`, `PAYNOW_INTEGRATION_KEY` | paynow.co.zw → sign in → *Receive Payments → Other Integrations → Create Shop* (type "3rd party / website"). The ID and key are shown (key is also emailed). New integrations start in test mode — ask Paynow support to activate live. |
| `PAYNOW_RESULT_URL` | `https://api.easypos.co.zw/api/billing/webhook` |
| `PAYNOW_RETURN_URL` | `https://api.easypos.co.zw/api/billing/callback` |

**Image uploads (Cloudflare R2)** — product photos and shop logos.

| Variable | Where to get it |
|---|---|
| `R2_ACCOUNT_ID` | dash.cloudflare.com → R2 → right sidebar "Account ID". |
| `R2_BUCKET_NAME` | R2 → Create bucket, e.g. `easypos`. |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | R2 → *Manage R2 API Tokens* → Create token, permission **Object Read & Write**, scoped to the bucket. Copy both values (secret is shown once). |
| `R2_PUBLIC_URL` | Bucket → Settings → Public access: enable the `r2.dev` URL, or better connect a custom domain like `https://cdn.easypos.co.zw`. |

**Admin endpoints**

| Variable | Notes |
|---|---|
| `ADMIN_SETUP_PASSWORD` | Enables `POST /api/admin/setup-plan` and `/setup-monthly-paid` (manual plan activation). At least 12 characters; use a fresh random value, never a password you use elsewhere. |

### Web build arguments

| Variable | Default |
|---|---|
| `NEXT_PUBLIC_SERVER_URL` | `https://api.easypos.co.zw` |
| `NEXT_PUBLIC_EXPO_PRODUCTION_BUILD_URL` | Empty → download buttons go to the Play Store listing (`com.cvt.easypos`). Set to an EAS/APK link to override. |

## Mobile app

Set `EXPO_PUBLIC_SERVER_URL=https://api.easypos.co.zw` (EAS → project → Environment
variables, or `apps/easypos/.env`) before building. Optional `EXPO_PUBLIC_WEB_URL`
(defaults to `https://easypos.co.zw`) is used for receipt QR verify links.
