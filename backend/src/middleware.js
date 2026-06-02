import jwt from "jsonwebtoken";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { ForbiddenError, UnauthorizedError } from "./errors.js";
import { validate } from "./validation.js";
import { z } from "zod";

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function authRequired(req, _res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    return next(new UnauthorizedError("Missing bearer token"));
  }
  const token = auth.split(" ")[1];
  try {
    const payload = jwt.verify(token, config.jwtAccessSecret);
    req.userId = payload.sub;
    next();
  } catch {
    next(new UnauthorizedError("Invalid token"));
  }
}

export const workspaceHeaderSchema = z.object({
  "x-workspace-id": z.string().uuid()
});

export const requireWorkspace = asyncHandler(async (req, _res, next) => {
  const parsed = validate(workspaceHeaderSchema, {
    "x-workspace-id": req.headers["x-workspace-id"]
  });
  const workspaceId = parsed["x-workspace-id"];
  const membership = await prisma.workspaceMember.findUnique({
    where: { userId_workspaceId: { userId: req.userId, workspaceId } }
  });
  if (!membership) {
    throw new ForbiddenError("You are not a member of this workspace");
  }
  req.workspaceId = workspaceId;
  req.workspaceRole = membership.role;
  next();
});

export function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    error: {
      message: err.message || "Internal server error",
      details: err.details || null
    }
  });
}
