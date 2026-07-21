
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const forms = await prisma.form.findMany({
    select: {
      id: true,
      title: true,
      slug: true,
      isPublished: true,
      createdAt: true
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  if (forms.length === 0) {
    console.log('No forms found in the database.');
    return;
  }

  console.log('Available Forms:');
  console.log('--------------------------------------------------');
  forms.forEach(form => {
    console.log(`Title: ${form.title}`);
    console.log(`Slug:  ${form.slug}`);
    console.log(`ID:    ${form.id}`);
    console.log(`Status: ${form.isPublished ? 'Published' : 'Draft'}`);
    console.log('--------------------------------------------------');
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
