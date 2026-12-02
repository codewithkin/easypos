/**
 * Idempotent root-user seed.
 *
 * Creates a root organization (enterprise plan, no billing lock), a "Main Branch"
 * and an ADMIN user from ROOT_USER_EMAIL / ROOT_USER_PASSWORD.
 * Does nothing when those vars are unset or the user already exists, so it is
 * safe to run on every container start.
 *
 *   bun run src/seed.ts
 */
import db from "@easypos/db";
import { env } from "@easypos/env/server";
import { PLAN_LIMITS } from "@easypos/types";

import { hashPassword } from "./lib/password.js";
import { createSlug } from "./lib/slug.js";

async function main() {
  const email = env.ROOT_USER_EMAIL?.toLowerCase();
  const password = env.ROOT_USER_PASSWORD;

  if (!email || !password) {
    console.log("[seed] ROOT_USER_EMAIL / ROOT_USER_PASSWORD not set — skipping root user seed.");
    return;
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`[seed] Root user already exists (${existing.role}) — nothing to do.`);
    return;
  }

  const limits = PLAN_LIMITS.enterprise;
  const now = new Date();
  const farFuture = new Date(now);
  farFuture.setFullYear(farFuture.getFullYear() + 50);

  const passwordHash = await hashPassword(password);

  await db.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        name: env.ROOT_ORG_NAME,
        slug: `${createSlug(env.ROOT_ORG_NAME)}-root`,
        plan: "enterprise",
        currency: "USD",
        maxUsers: limits.users,
        maxMonthlyInvoices: limits.monthlyInvoices,
        maxProducts: limits.products,
        maxCategories: limits.categories,
        maxBranches: limits.branches,
        billingCycleStart: now,
        nextBillingDate: farFuture,
      },
    });

    const branch = await tx.branch.create({
      data: { name: "Main Branch", slug: createSlug("Main Branch"), orgId: org.id },
    });

    await tx.user.create({
      data: {
        email,
        passwordHash,
        name: env.ROOT_USER_NAME,
        role: "ADMIN",
        orgId: org.id,
        branchId: branch.id,
      },
    });
  });

  console.log(`[seed] Created root ADMIN user and organization "${env.ROOT_ORG_NAME}".`);
}

main()
  .catch((err) => {
    console.error("[seed] Failed:", err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
