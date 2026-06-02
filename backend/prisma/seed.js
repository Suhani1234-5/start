import bcrypt from "bcrypt";
import { PrismaClient, WorkspaceRole } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);
  const user = await prisma.user.upsert({
    where: { email: "owner@startupops.dev" },
    update: {},
    create: {
      name: "Startup Owner",
      email: "owner@startupops.dev",
      passwordHash
    }
  });

  const workspace = await prisma.workspace.create({
    data: {
      name: "StartupOps Demo",
      inviteCode: "DEMO1234",
      createdById: user.id
    }
  });

  await prisma.workspaceMember.create({
    data: { userId: user.id, workspaceId: workspace.id, role: WorkspaceRole.OWNER }
  });
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
