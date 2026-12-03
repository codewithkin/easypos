import db from "@easypos/db";
import { AppError } from "./errors.js";

/**
 * Resolve the branch a user should belong to.
 *  - A given branchId must belong to the org (prevents cross-org assignment).
 *  - With none given, default to the org's oldest active branch — staff without
 *    a branch can't record sales, and most shops only have one.
 */
export async function resolveBranchId(orgId: string, branchId?: string | null): Promise<string | null> {
  if (branchId) {
    const branch = await db.branch.findFirst({ where: { id: branchId, orgId }, select: { id: true } });
    if (!branch) throw new AppError(400, "That branch doesn't exist in your store.");
    return branch.id;
  }
  const main = await db.branch.findFirst({
    where: { orgId, isActive: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return main?.id ?? null;
}
