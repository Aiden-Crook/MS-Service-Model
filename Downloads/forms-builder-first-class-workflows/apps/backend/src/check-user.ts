import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = 'admin@acme.com';
  const password = 'admin123';

  console.log(`Checking user: ${email}`);
  
  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    console.log('User NOT found!');
    return;
  }

  console.log('User found:');
  console.log(`ID: ${user.id}`);
  console.log(`Role: ${user.role}`);
  console.log(`Is Active: ${user.isActive}`);
  console.log(`Hash in DB: ${user.password}`);

  const isValid = await bcrypt.compare(password, user.password);
  console.log(`Password 'admin123' is valid: ${isValid}`);
  
  const salt = await bcrypt.genSalt(10);
  const newHash = await bcrypt.hash(password, salt);
  console.log(`Newly generated hash (salt 10): ${newHash}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
