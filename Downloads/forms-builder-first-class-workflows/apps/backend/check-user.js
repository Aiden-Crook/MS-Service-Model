const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkUser() {
  try {
    const user = await prisma.user.findUnique({
      where: { email: 'admin@acme.com' }
    });
    console.log('User found:', user ? { id: user.id, email: user.email, role: user.role, password: user.password } : 'null');
    
    const allUsers = await prisma.user.findMany({ select: { email: true, role: true } });
    console.log('All users:', allUsers);
  } catch (error) {
    console.error('Error checking user:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkUser();
