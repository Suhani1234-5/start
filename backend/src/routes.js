import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Prisma } from "@prisma/client";
import { prisma } from "./db.js";
import { config } from "./config.js";
import { asyncHandler, authRequired, requireWorkspace } from "./middleware.js";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "./errors.js";
import {
  commentCreateSchema,
  commentUpdateSchema,
  idSchema,
  loginSchema,
  registerSchema,
  taskCreateSchema,
  taskUpdateSchema,
  validate,
  workspaceCreateSchema,
  workspaceJoinSchema
} from "./validation.js";
import { logActivity } from "./activity.js";
import { makeInviteCode, parsePagination, signAccessToken, signRefreshToken } from "./utils.js";

export function createRouter(io) {
  const router = express.Router();

  router.get("/health", (_req, res) => res.json({ success: true, data: { ok: true } }));

  router.post("/auth/register", asyncHandler(async (req, res) => {
    const data = validate(registerSchema, req.body);
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: { name: data.name, email: data.email, passwordHash }
    });
    const accessToken = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);
    res.cookie("refreshToken", refreshToken, { httpOnly: true, sameSite: "lax" });
    res.status(201).json({ success: true, data: { user: { id: user.id, name: user.name, email: user.email }, accessToken } });
  }));

  router.post("/auth/login", asyncHandler(async (req, res) => {
    const data = validate(loginSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) throw new UnauthorizedError("Invalid credentials");
    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) throw new UnauthorizedError("Invalid credentials");
    const accessToken = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);
    res.cookie("refreshToken", refreshToken, { httpOnly: true, sameSite: "lax" });
    res.json({ success: true, data: { user: { id: user.id, name: user.name, email: user.email }, accessToken } });
  }));

  router.post("/auth/refresh", asyncHandler(async (req, res) => {
    const token = req.cookies.refreshToken;
    if (!token) throw new UnauthorizedError("Missing refresh token");
    try {
      const payload = jwt.verify(token, config.jwtRefreshSecret);
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) throw new UnauthorizedError("User not found");
      res.json({ success: true, data: { accessToken: signAccessToken(user.id), user: { id: user.id, name: user.name, email: user.email } } });
    } catch {
      throw new UnauthorizedError("Invalid refresh token");
    }
  }));

  router.post("/auth/logout", authRequired, (_req, res) => {
    res.clearCookie("refreshToken");
    res.json({ success: true, data: { loggedOut: true } });
  });

  router.get("/workspaces", authRequired, asyncHandler(async (req, res) => {
    const memberships = await prisma.workspaceMember.findMany({
      where: { userId: req.userId },
      include: { workspace: true }
    });
    res.json({ success: true, data: memberships.map((m) => ({ ...m.workspace, role: m.role })) });
  }));

  router.post("/workspaces", authRequired, asyncHandler(async (req, res) => {
    const data = validate(workspaceCreateSchema, req.body);
    const workspace = await prisma.workspace.create({
      data: {
        name: data.name,
        createdById: req.userId,
        inviteCode: makeInviteCode(),
        members: { create: { userId: req.userId, role: "OWNER" } }
      }
    });
    await logActivity({ workspaceId: workspace.id, userId: req.userId, type: "WORKSPACE_CREATED", message: `Workspace "${workspace.name}" created` }, io);
    res.status(201).json({ success: true, data: workspace });
  }));

  router.post("/workspaces/join", authRequired, asyncHandler(async (req, res) => {
    const { inviteCode } = validate(workspaceJoinSchema, req.body);
    const workspace = await prisma.workspace.findUnique({ where: { inviteCode } });
    if (!workspace) throw new NotFoundError("Invalid invite code");
    await prisma.workspaceMember.upsert({
      where: { userId_workspaceId: { userId: req.userId, workspaceId: workspace.id } },
      update: {},
      create: { userId: req.userId, workspaceId: workspace.id, role: "MEMBER" }
    });
    await logActivity({ workspaceId: workspace.id, userId: req.userId, type: "MEMBER_JOINED", message: "Member joined workspace" }, io);
    res.json({ success: true, data: workspace });
  }));

  router.get("/workspaces/:id/members", authRequired, asyncHandler(async (req, res) => {
    const { id } = validate(idSchema, req.params);
    const me = await prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: req.userId, workspaceId: id } } });
    if (!me) throw new ForbiddenError();
    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId: id },
      include: { user: { select: { id: true, name: true, email: true } } }
    });
    res.json({ success: true, data: members });
  }));

  router.get("/workspaces/:id/invite", authRequired, asyncHandler(async (req, res) => {
    const { id } = validate(idSchema, req.params);
    const me = await prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: req.userId, workspaceId: id } } });
    if (!me) throw new ForbiddenError();
    const workspace = await prisma.workspace.findUnique({ where: { id } });
    if (!workspace) throw new NotFoundError("Workspace not found");
    res.json({ success: true, data: { inviteCode: workspace.inviteCode } });
  }));

  router.get("/tasks", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const q = req.query;
    const { skip, take } = parsePagination(q);
    const where = {
      workspaceId: req.workspaceId,
      title: q.search ? { contains: String(q.search), mode: Prisma.QueryMode.insensitive } : undefined,
      status: q.status || undefined,
      priority: q.priority || undefined
    };
    const tasks = await prisma.task.findMany({ where, include: { assignee: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" }, skip, take });
    res.json({ success: true, data: tasks });
  }));

  router.post("/tasks", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const data = validate(taskCreateSchema, req.body);
    const task = await prisma.task.create({
      data: {
        ...data,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        workspaceId: req.workspaceId,
        createdById: req.userId
      }
    });
    await logActivity({ workspaceId: req.workspaceId, userId: req.userId, type: "TASK_CREATED", entityId: task.id, message: `Task "${task.title}" created` }, io);
    io.to(`workspace:${req.workspaceId}`).emit("task:changed", { type: "created", task });
    res.status(201).json({ success: true, data: task });
  }));

  router.patch("/tasks/:id", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const { id } = validate(idSchema, req.params);
    const data = validate(taskUpdateSchema, req.body);
    const existing = await prisma.task.findFirst({ where: { id, workspaceId: req.workspaceId } });
    if (!existing) throw new NotFoundError("Task not found");
    const task = await prisma.task.update({
      where: { id },
      data: {
        ...data,
        dueDate: data.dueDate ? new Date(data.dueDate) : data.dueDate === null ? null : undefined
      }
    });
    const activityType = data.status && data.status !== existing.status ? "TASK_MOVED" : "TASK_UPDATED";
    await logActivity({ workspaceId: req.workspaceId, userId: req.userId, type: activityType, entityId: task.id, message: `Task "${task.title}" updated` }, io);
    io.to(`workspace:${req.workspaceId}`).emit("task:changed", { type: "updated", task });
    res.json({ success: true, data: task });
  }));

  router.delete("/tasks/:id", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const { id } = validate(idSchema, req.params);
    const task = await prisma.task.findFirst({ where: { id, workspaceId: req.workspaceId } });
    if (!task) throw new NotFoundError("Task not found");
    await prisma.task.delete({ where: { id } });
    await logActivity({ workspaceId: req.workspaceId, userId: req.userId, type: "TASK_DELETED", entityId: id, message: `Task "${task.title}" deleted` }, io);
    io.to(`workspace:${req.workspaceId}`).emit("task:changed", { type: "deleted", taskId: id });
    res.json({ success: true, data: { deleted: true } });
  }));

  router.get("/comments", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const taskId = String(req.query.taskId || "");
    const comments = await prisma.comment.findMany({
      where: { workspaceId: req.workspaceId, taskId },
      include: { author: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" }
    });
    res.json({ success: true, data: comments });
  }));

  router.post("/comments", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const data = validate(commentCreateSchema, req.body);
    const comment = await prisma.comment.create({
      data: { ...data, authorId: req.userId, workspaceId: req.workspaceId }
    });
    await logActivity({ workspaceId: req.workspaceId, userId: req.userId, type: "COMMENT_ADDED", entityId: comment.id, message: "Comment added to task" }, io);
    io.to(`workspace:${req.workspaceId}`).emit("comment:changed", { type: "created", comment });
    res.status(201).json({ success: true, data: comment });
  }));

  router.patch("/comments/:id", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const { id } = validate(idSchema, req.params);
    const data = validate(commentUpdateSchema, req.body);
    const comment = await prisma.comment.findFirst({ where: { id, workspaceId: req.workspaceId } });
    if (!comment) throw new NotFoundError("Comment not found");
    if (comment.authorId !== req.userId) throw new ForbiddenError("Only author can update comment");
    const updated = await prisma.comment.update({ where: { id }, data });
    res.json({ success: true, data: updated });
  }));

  router.delete("/comments/:id", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const { id } = validate(idSchema, req.params);
    const comment = await prisma.comment.findFirst({ where: { id, workspaceId: req.workspaceId } });
    if (!comment) throw new NotFoundError("Comment not found");
    if (comment.authorId !== req.userId) throw new ForbiddenError("Only author can delete comment");
    await prisma.comment.delete({ where: { id } });
    io.to(`workspace:${req.workspaceId}`).emit("comment:changed", { type: "deleted", commentId: id });
    res.json({ success: true, data: { deleted: true } });
  }));

  router.get("/activity", authRequired, requireWorkspace, asyncHandler(async (req, res) => {
    const logs = await prisma.activityLog.findMany({
      where: { workspaceId: req.workspaceId },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 100
    });
    res.json({ success: true, data: logs });
  }));

  return router;
}
