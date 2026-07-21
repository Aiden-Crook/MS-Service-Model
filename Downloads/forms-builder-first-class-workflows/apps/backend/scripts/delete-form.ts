
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const result = await prisma.form.deleteMany({
        where: { title: 'eWCF - Workload Concern' }
    });
    console.log(`Deleted ${result.count} forms`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
