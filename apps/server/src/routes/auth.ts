import { Hono } from "hono";
import db from "@easypos/db";
import {
  loginRequestSchema,
  registerRequestSchema,
  refreshTokenRequestSchema,
  forgotPasswordRequestSchema,
  resetPasswordRequestSchema,
} from "@easypos/types";
import { slugify } from "@easypos/utils";
import { signAccessToken, signRefreshToken, getRefreshTokenExpiry, verifyAccessToken } from "../lib/jwt.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { zBody } from "../lib/validate.js";
import type { Env } from "../lib/context.js";
import { authMiddleware } from "../middleware/auth.js";
import { sendPasswordResetEmail, sendTrialWelcomeEmail } from "../lib/email.js";
import { PLAN_LIMITS } from "@easypos/types";
import { createSlug } from "../lib/slug.js";
import { randomInt } from "node:crypto";
import { clientIp, hit, reset as resetLimit, tooManyRequests } from "../lib/rate-limit.js";

const FIFTEEN_MIN = 15 * 60 * 1000;
/** How long a rotated refresh token keeps working, so a lost response on a bad network doesn't log the user out. */
const REFRESH_REUSE_GRACE_MS = 60 * 1000;

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Case-insensitive lookup so "Kin@Shop.com" and "kin@shop.com" are the same account. */
function findUserByEmail<T extends object>(email: string, include?: T) {
  return db.user.findFirst({
    where: { email: { equals: normalizeEmail(email), mode: "insensitive" } },
    ...(include ? { include } : {}),
  }) as any;
}

function userToResponse(user: any, org: any, branch: any) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    orgId: user.orgId,
    branchId: user.branchId,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    org: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      currency: org.currency,
      logoUrl: org.logoUrl ?? null,
      receiptHeader: org.receiptHeader ?? null,
      receiptFooter: org.receiptFooter ?? null,
      plan: org.plan,
      trialPlan: org.trialPlan ?? null,
      trialEndsAt: org.trialEndsAt ?? null,
      maxUsers: org.maxUsers,
      maxMonthlyInvoices: org.maxMonthlyInvoices,
      maxProducts: org.maxProducts,
      maxCategories: org.maxCategories,
      maxBranches: org.maxBranches,
      currentMonthInvoices: org.currentMonthInvoices,
      pendingOverageCharges: org.pendingOverageCharges,
      billingCycleStart: org.billingCycleStart,
      nextBillingDate: org.nextBillingDate,
    },
    branch: branch ? { id: branch.id, name: branch.name } : null,
  };
}

const auth = new Hono<Env>()

  // ── Register (create org + owner) ──────────────────────────────
  .post("/register", zBody(registerRequestSchema), async (c) => {
    const { orgName, password, name, logoUrl, trialPlan } = c.req.valid("json");
    const email = normalizeEmail(c.req.valid("json").email);

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return c.json({ error: "An account with this email already exists. Sign in instead, or use \"Forgot password\" if you can't remember it." }, 409);
    }

    const passwordHash = await hashPassword(password);
    const slug = slugify(orgName);

    // Use the selected trial plan's limits so user gets full access during trial
    const selectedPlan = trialPlan ?? "starter";
    const trialLimits = PLAN_LIMITS[selectedPlan];

    const result = await db.$transaction(async (tx) => {
      const now = new Date();
      const nextBilling = new Date(now);
      nextBilling.setDate(nextBilling.getDate() + 30);

      // Trial duration: 15 seconds in dev for testing, 72 hours (3 days) in production
      const trialEndsAt = new Date(now);
      if (process.env.NODE_ENV === "production") {
        trialEndsAt.setTime(trialEndsAt.getTime() + 72 * 60 * 60 * 1000); // 72 hours
      } else {
        trialEndsAt.setTime(trialEndsAt.getTime() + 15 * 1000); // 15 seconds
      }

      const org = await tx.organization.create({
        data: {
          name: orgName,
          slug: `${slug}-${Date.now().toString(36)}`,
          logoUrl: logoUrl ?? null,
          plan: "none",
          trialPlan: selectedPlan,
          trialEndsAt,
          currency: "USD",
          maxUsers: trialLimits.users,
          maxMonthlyInvoices: trialLimits.monthlyInvoices,
          maxProducts: trialLimits.products,
          maxCategories: trialLimits.categories,
          maxBranches: trialLimits.branches,
          billingCycleStart: now,
          nextBillingDate: nextBilling,
        },
      });

      const branch = await tx.branch.create({
        data: { name: "Main Branch", slug: createSlug("Main Branch"), orgId: org.id },
      });

      const user = await tx.user.create({
        data: { email, passwordHash, name, role: "ADMIN", orgId: org.id, branchId: branch.id },
      });

      return { org, user, branch };
    }) as any;

    const accessToken = await signAccessToken({
      userId: result.user.id,
      orgId: result.org.id,
      role: result.user.role,
      branchId: result.branch.id,
    });

    const refreshToken = await signRefreshToken(result.user.id);
    await db.refreshToken.create({
      data: { token: refreshToken, userId: result.user.id, expiresAt: getRefreshTokenExpiry() },
    });

    // Fire-and-forget trial welcome email
    sendTrialWelcomeEmail({
      to: email,
      name,
      orgName,
      trialPlan: selectedPlan.charAt(0).toUpperCase() + selectedPlan.slice(1),
      trialEndsAt: result.org.trialEndsAt!,
      price: trialLimits.price,
    }).catch((err) => console.error("[REGISTER] Failed to send trial welcome email:", err));

    return c.json(
      {
        accessToken,
        refreshToken,
        user: userToResponse(result.user, result.org, result.branch),
      },
      201,
    );
  })

  // ── Login ──────────────────────────────────────────────────────
  .post("/login", zBody(loginRequestSchema), async (c) => {
    const { password } = c.req.valid("json");
    const email = normalizeEmail(c.req.valid("json").email);

    const ip = clientIp(c);
    const perAccount = hit(`login:${email}:${ip}`, 8, FIFTEEN_MIN);
    const perIp = hit(`login-ip:${ip}`, 40, FIFTEEN_MIN);
    if (!perAccount.allowed || !perIp.allowed) {
      return tooManyRequests(c, Math.max(perAccount.retryAfterSec, perIp.retryAfterSec));
    }

    const user = await findUserByEmail(email, { org: true, branch: true });

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return c.json({ error: "Incorrect email or password" }, 401);
    }

    if (!user.isActive) {
      return c.json({ error: "This account has been deactivated. Ask your store admin to re-activate it." }, 403);
    }

    resetLimit(`login:${email}:${ip}`);

    const accessToken = await signAccessToken({
      userId: user.id,
      orgId: user.orgId,
      role: user.role,
      branchId: user.branchId,
    });

    const refreshToken = await signRefreshToken(user.id);
    await db.refreshToken.create({
      data: { token: refreshToken, userId: user.id, expiresAt: getRefreshTokenExpiry() },
    });

    return c.json({
      accessToken,
      refreshToken,
      user: userToResponse(user, user.org, user.branch),
    });
  })

  // ── Refresh Token ──────────────────────────────────────────────
  .post("/refresh", zBody(refreshTokenRequestSchema), async (c) => {
    const { refreshToken } = c.req.valid("json");
    const now = new Date();

    const stored = await db.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: { include: { org: true, branch: true } } },
    });

    if (!stored || stored.expiresAt < now) {
      if (stored) await db.refreshToken.deleteMany({ where: { id: stored.id } });
      return c.json({ error: "Your session has expired. Please sign in again." }, 401);
    }

    const { user } = stored;
    if (!user.isActive) {
      await db.refreshToken.deleteMany({ where: { userId: user.id } });
      return c.json({ error: "This account has been deactivated." }, 401);
    }

    // Rotate: the old token stays valid for a short grace period instead of being
    // deleted outright, so a response lost on a flaky connection (or two refreshes
    // racing) doesn't sign the user out.
    const graceUntil = new Date(now.getTime() + REFRESH_REUSE_GRACE_MS);
    await db.refreshToken.updateMany({
      where: { id: stored.id, expiresAt: { gt: graceUntil } },
      data: { expiresAt: graceUntil },
    });
    // Housekeeping: drop this user's long-expired tokens.
    await db.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: now } } });

    const newAccessToken = await signAccessToken({
      userId: user.id,
      orgId: user.orgId,
      role: user.role,
      branchId: user.branchId,
    });

    const newRefreshToken = await signRefreshToken(user.id);
    await db.refreshToken.create({
      data: { token: newRefreshToken, userId: user.id, expiresAt: getRefreshTokenExpiry() },
    });

    return c.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: userToResponse(user, user.org, user.branch),
    });
  })

  // ── Logout ─────────────────────────────────────────────────────
  // Revokes this device's refresh token. Works even when the access token has
  // already expired. Send { allDevices: true } with a valid access token to sign
  // out everywhere.
  .post("/logout", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { refreshToken?: unknown; allDevices?: unknown };
    if (typeof body.refreshToken === "string" && body.refreshToken.length > 0) {
      await db.refreshToken.deleteMany({ where: { token: body.refreshToken } });
    }

    if (body.allDevices === true) {
      const header = c.req.header("Authorization");
      if (header?.startsWith("Bearer ")) {
        try {
          const { userId } = await verifyAccessToken(header.slice(7));
          await db.refreshToken.deleteMany({ where: { userId } });
        } catch {
          // invalid access token: only this device's token was revoked
        }
      }
    }

    return c.json({ message: "Logged out successfully" });
  })

  // ── Forgot Password ────────────────────────────────────────────
  .post("/forgot-password", zBody(forgotPasswordRequestSchema), async (c) => {
    const email = normalizeEmail(c.req.valid("json").email);

    const limit = hit(`forgot:${email}`, 5, 60 * 60 * 1000);
    if (!limit.allowed) return tooManyRequests(c, limit.retryAfterSec);

    const user = await findUserByEmail(email);

    if (user && user.isActive) {
      const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
      // Only the newest code is valid.
      await db.passwordReset.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await db.passwordReset.create({
        data: {
          code,
          userId: user.id,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      await sendPasswordResetEmail({ to: user.email, name: user.name, code }).catch(() => {
        console.error("[email] Failed to send password reset email to", user.email);
      });
    }

    return c.json({ message: "If the email exists, a reset code has been sent" });
  })

  // ── Reset Password ─────────────────────────────────────────────
  .post("/reset-password", zBody(resetPasswordRequestSchema), async (c) => {
    const { code, newPassword } = c.req.valid("json");
    const email = normalizeEmail(c.req.valid("json").email);

    const attempts = hit(`reset:${email}`, 5, FIFTEEN_MIN);
    if (!attempts.allowed) return tooManyRequests(c, attempts.retryAfterSec);

    const user = await findUserByEmail(email);
    if (!user) return c.json({ error: "That code is incorrect or has expired." }, 400);

    const reset = await db.passwordReset.findFirst({
      where: { userId: user.id, code: code.trim(), usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });

    if (!reset) {
      // Too many wrong guesses burns the outstanding code.
      if (!hit(`reset-fail:${email}`, 4, FIFTEEN_MIN).allowed) {
        await db.passwordReset.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
        return c.json({ error: "Too many wrong codes. Request a new code and try again." }, 400);
      }
      return c.json({ error: "That code is incorrect or has expired." }, 400);
    }
    resetLimit(`reset:${email}`);
    resetLimit(`reset-fail:${email}`);

    const passwordHash = await hashPassword(newPassword);

    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { passwordHash } }),
      db.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
      db.refreshToken.deleteMany({ where: { userId: user.id } }),
    ]);

    return c.json({ message: "Password reset successfully" });
  })

  // ── Change Password (signed in) ────────────────────────────────
  // Signs out every other device and returns a fresh session for this one.
  .post("/change-password", authMiddleware, async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (newPassword.length < 6) return c.json({ error: "New password must be at least 6 characters." }, 400);

    const userId = c.get("userId");
    const limit = hit(`change-pw:${userId}`, 5, FIFTEEN_MIN);
    if (!limit.allowed) return tooManyRequests(c, limit.retryAfterSec);

    const user = await db.user.findUnique({ where: { id: userId }, include: { org: true, branch: true } });
    if (!user || !user.isActive) return c.json({ error: "Account not found." }, 404);
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      return c.json({ error: "Your current password is incorrect." }, 400);
    }

    const passwordHash = await hashPassword(newPassword);
    const refreshToken = await signRefreshToken(user.id);
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { passwordHash } }),
      db.refreshToken.deleteMany({ where: { userId: user.id } }),
      db.refreshToken.create({ data: { token: refreshToken, userId: user.id, expiresAt: getRefreshTokenExpiry() } }),
    ]);
    resetLimit(`change-pw:${userId}`);

    const accessToken = await signAccessToken({
      userId: user.id,
      orgId: user.orgId,
      role: user.role,
      branchId: user.branchId,
    });
    return c.json({ accessToken, refreshToken, user: userToResponse(user, user.org, user.branch) });
  })

  // ── Get Current User ───────────────────────────────────────────
  .get("/me", authMiddleware, async (c) => {
    const userId = c.get("userId");

    const user = await db.user.findUnique({
      where: { id: userId },
      include: { org: true, branch: true },
    });

    if (!user) return c.json({ error: "User not found" }, 404);

    return c.json(userToResponse(user, user.org, user.branch));
  });

export default auth;
