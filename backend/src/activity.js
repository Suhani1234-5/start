import { prisma } from "./db.js";

export async function logActivity({ workspaceId, userId, type, message, entityId }, io) {
  const event = await prisma.activityLog.create({
    data: { workspaceId, userId, type, message, entityId: entityId || null }
  });
  if (io) {
    io.to(`workspace:${workspaceId}`).emit("activity:new", event);
  }
  return event;
}
