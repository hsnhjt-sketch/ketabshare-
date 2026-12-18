import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

async function main(): Promise<void> {
  const username = process.env.BOOTSTRAP_ADMIN_USERNAME;
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const displayName = process.env.BOOTSTRAP_ADMIN_DISPLAY_NAME || 'مدیر کتاب‌شیر';

  if (!username || !/^[A-Za-z0-9._-]{3,32}$/.test(username)) {
    throw new Error('Set BOOTSTRAP_ADMIN_USERNAME to a 3-32 character username.');
  }
  if (!password || password.length < 12) {
    throw new Error('Set BOOTSTRAP_ADMIN_PASSWORD to a password with at least 12 characters.');
  }

  const prisma = new PrismaClient();
  try {
    const existingAdmin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, select: { id: true } });
    if (existingAdmin) {
      throw new Error('An administrator already exists. Bootstrap is one-time and has been blocked.');
    }
    const existingUser = await prisma.user.findUnique({ where: { username }, select: { id: true } });
    if (existingUser) throw new Error('That username is already in use.');

    const user = await prisma.user.create({
      data: {
        username,
        displayName,
        passwordHash: await hash(password, 12),
        mustChangePassword: true,
        role: 'ADMIN',
      },
      select: { id: true, username: true, displayName: true },
    });
    console.log(`Administrator created: ${user.username} (${user.id}). Change the initial password after first sign-in.`);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
