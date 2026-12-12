import 'dotenv/config';
import { PrismaService } from '../src/prisma/prisma.service';

async function promoteUser(emailInput: string | undefined): Promise<void> {
  const email = emailInput?.trim();
  if (!email) {
    throw new Error('Usage: npm run user:promote-admin -- <email>');
  }

  const prisma = new PrismaService();
  try {
    const result = await prisma.user.updateMany({
      where: { email: { equals: email, mode: 'insensitive' } },
      data: { role: 'ADMIN' },
    });

    if (result.count === 0) {
      throw new Error('No user found with that email');
    }

    console.log(`Promoted ${email} to ADMIN.`);
  } finally {
    await prisma.$disconnect();
  }
}

void promoteUser(process.argv[2]).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Promotion failed');
  process.exitCode = 1;
});