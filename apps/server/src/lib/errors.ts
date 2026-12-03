import type { Context } from "hono";

export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function notFound(resource = "Resource"): AppError {
  return new AppError(404, `${resource} not found`);
}

export function unauthorized(message = "Unauthorized"): AppError {
  return new AppError(401, message);
}

export function forbidden(message = "Forbidden"): AppError {
  return new AppError(403, message);
}

export function conflict(message: string): AppError {
  return new AppError(409, message);
}

export function badRequest(message: string, details?: unknown): AppError {
  return new AppError(400, message, details);
}

export function handleError(err: unknown, c: Context) {
  if (err instanceof AppError) {
    return c.json(
      { error: err.message, ...(err.details ? { details: err.details } : {}) },
      err.status as 400,
    );
  }

  // Prisma known request errors → friendly 4xx instead of a generic 500
  const code = (err as { code?: unknown })?.code;
  if (typeof code === "string" && /^P\d{4}$/.test(code)) {
    if (code === "P2002") return c.json({ error: "That already exists." }, 409);
    if (code === "P2003" || code === "P2014") {
      return c.json({ error: "This item is still in use by other records, so it can't be removed." }, 409);
    }
    if (code === "P2025") return c.json({ error: "Not found." }, 404);
  }

  // Malformed JSON bodies
  if (err instanceof SyntaxError) return c.json({ error: "Invalid request body." }, 400);

  console.error("[Server Error]", err);
  return c.json({ error: "Something went wrong on our side. Please try again." }, 500);
}
