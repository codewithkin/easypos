import { Hono } from "hono";
import db from "@easypos/db";
import { createBranchRequestSchema, updateBranchRequestSchema } from "@easypos/types";
import { zBody } from "../lib/validate.js";
import type { Env } from "../lib/context.js";
import { authMiddleware } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { checkBranchLimit } from "../lib/plan-limits.js";
import { createSlug } from "../lib/slug.js";

const branches = new Hono<Env>()
  .use(authMiddleware)

  // ── List branches ──────────────────────────────────────────────
  .get("/", async (c) => {
    const orgId = c.get("orgId");

    const items = await db.branch.findMany({
      where: { orgId },
      orderBy: { createdAt: "asc" },
    });

    return c.json({ items });
  })

  // ── Get branch by ID ──────────────────────────────────────────
  .get("/:id", async (c) => {
    const orgId = c.get("orgId");
    const id = c.req.param("id");

    const branch = await db.branch.findFirst({
      where: { id, orgId },
      include: {
        _count: { select: { users: true, devices: true, sales: true } },
      },
    });

    if (!branch) return c.json({ error: "Branch not found" }, 404);
    return c.json(branch);
  })

  // ── Create branch ─────────────────────────────────────────────
  .post("/", requireRole("ADMIN"), zBody(createBranchRequestSchema), async (c) => {
    const orgId = c.get("orgId");
    const data = c.req.valid("json");

    // ── Plan enforcement: branch limit (hard block) ───────────────
    const branchCheck = await checkBranchLimit(orgId);
    if (!branchCheck.allowed) {
      return c.json({ error: branchCheck.reason }, 403);
    }

    // ── Generate slug from name ────────────────────────────────────
    const slug = createSlug(data.name);

    // ── Check if slug is already taken ────────────────────────────
    const existingSlug = await db.branch.findFirst({
      where: { orgId, slug },
    });

    if (existingSlug) {
      return c.json({ error: "Store name is already taken" }, 409);
    }

    const branch = await db.branch.create({
      data: { ...data, slug, orgId },
    });

    return c.json(branch, 201);
  })

  // ── Update branch ─────────────────────────────────────────────
  .put("/:id", requireRole("ADMIN", "MANAGER"), zBody(updateBranchRequestSchema), async (c) => {
    const orgId = c.get("orgId");
    const id = c.req.param("id");
    const data = c.req.valid("json");

    const existing = await db.branch.findFirst({ where: { id, orgId } });
    if (!existing) return c.json({ error: "Branch not found" }, 404);

    const branch = await db.branch.update({ where: { id }, data });
    return c.json(branch);
  })

  // ── Delete branch ─────────────────────────────────────────────
  .delete("/:id", requireRole("ADMIN"), async (c) => {
    const orgId = c.get("orgId");
    const id = c.req.param("id");

    const existing = await db.branch.findFirst({ where: { id, orgId } });
    if (!existing) return c.json({ error: "Branch not found" }, 404);

    const [salesCount, branchCount] = await Promise.all([
      db.sale.count({ where: { branchId: id } }),
      db.branch.count({ where: { orgId } }),
    ]);
    if (branchCount <= 1) {
      return c.json({ error: "You need at least one branch." }, 400);
    }
    if (salesCount > 0) {
      return c.json({ error: "This branch has sales history, so it can't be deleted. Mark it inactive instead." }, 409);
    }

    await db.branch.delete({ where: { id } });
    return c.json({ message: "Branch deleted" });
  });

export default branches;
