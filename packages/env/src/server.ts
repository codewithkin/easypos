import "dotenv/config";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().min(1),
    CORS_ORIGIN: z.string().min(1),
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    JWT_SECRET: z.string().min(16),
    JWT_REFRESH_SECRET: z.string().min(16),
    PORT: z.coerce.number().default(8889),

    // ── Optional integrations ──────────────────────────────────────
    // Each feature is disabled (with a clear error) when its keys are unset,
    // so the API can boot without email / payments / uploads configured.

    // SMTP (emails: invites, password reset, invoices, contact form)
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),
    SMTP_FROM: z.string().default("EasyPOS <noreply@easypos.co.zw>"),
    APP_URL: z.string().default("https://easypos.co.zw"),
    CONTACT_INBOX: z.string().email().optional(), // where website contact-form messages go

    // Password for /api/admin/* manual setup endpoints. Endpoints are disabled when unset.
    ADMIN_SETUP_PASSWORD: z.string().min(12).optional(),

    // Paynow payment gateway
    PAYNOW_INTEGRATION_ID: z.string().min(1).optional(),
    PAYNOW_INTEGRATION_KEY: z.string().min(1).optional(),
    PAYNOW_RESULT_URL: z.string().url().optional(),
    PAYNOW_RETURN_URL: z.string().min(1).optional(), // Can be deep link (easypos://) or HTTP URL

    // Cloudflare R2 (S3-compatible) for image uploads
    R2_ACCOUNT_ID: z.string().min(1).optional(),
    R2_ACCESS_KEY_ID: z.string().min(1).optional(),
    R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    R2_BUCKET_NAME: z.string().min(1).optional(),
    R2_PUBLIC_URL: z.string().url().optional(),

    // Root user seeded on first boot (see packages/db/src/seed.ts)
    ROOT_USER_EMAIL: z.string().email().optional(),
    ROOT_USER_PASSWORD: z.string().min(8).optional(),
    ROOT_USER_NAME: z.string().min(1).default("Root Admin"),
    ROOT_ORG_NAME: z.string().min(1).default("EasyPOS HQ"),
  },
  runtimeEnv: process.env,
  // Docker image builds compile without runtime secrets
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
  emptyStringAsUndefined: true,
});

export const features = {
  email: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
  payments: Boolean(
    env.PAYNOW_INTEGRATION_ID &&
      env.PAYNOW_INTEGRATION_KEY &&
      env.PAYNOW_RESULT_URL &&
      env.PAYNOW_RETURN_URL,
  ),
  uploads: Boolean(
    env.R2_ACCOUNT_ID &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_NAME &&
      env.R2_PUBLIC_URL,
  ),
  adminSetup: Boolean(env.ADMIN_SETUP_PASSWORD),
} as const;
