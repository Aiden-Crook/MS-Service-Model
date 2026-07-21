
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkUser() {
  try {
    const user = await prisma.user.findUnique({
      where: { email: 'admin@acme.com' }
    });
    console.log('User found:', user ? { id: user.id, email: user.email, role: user.role } : 'null');
    
    const count = await prisma.user.count();
    console.log('Total users:', count);
  } catch (error) {
    console.error('Error checking user:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkUser();
