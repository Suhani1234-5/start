import { z } from "zod";
import { ValidationError } from "./errors.js";

export const idSchema = z.object({ id: z.string().uuid() });

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100)
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(100)
});

export const workspaceCreateSchema = z.object({
  name: z.string().min(2).max(120)
});

export const workspaceJoinSchema = z.object({
  inviteCode: z.string().min(4).max(24)
});

export const taskCreateSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(4000).optional().nullable(),
  status: z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  assigneeId: z.string().uuid().optional().nullable(),
  dueDate: z.string().datetime().optional().nullable()
});

export const taskUpdateSchema = taskCreateSchema.partial();

export const commentCreateSchema = z.object({
  taskId: z.string().uuid(),
  content: z.string().min(1).max(3000)
});

export const commentUpdateSchema = z.object({
  content: z.string().min(1).max(3000)
});

export function validate(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new ValidationError("Validation failed", result.error.flatten());
  }
  return result.data;
}
