
import { prisma } from '../src/lib/prisma';
import * as fs from 'fs';
import * as path from 'path';

async function main() {
  const MIGRATED_DIR = path.join(process.cwd(), 'migrated_forms');
  
  if (!fs.existsSync(MIGRATED_DIR)) {
    console.error('Migrated forms directory not found at:', MIGRATED_DIR);
    process.exit(1);
  }

  // Find Admin User
  const user = await prisma.user.findUnique({
    where: { email: 'admin@acme.com' }
  });

  if (!user) {
    console.error('User admin@acme.com not found. Please run "npm run db:seed" first.');
    process.exit(1);
  }

  const files = fs.readdirSync(MIGRATED_DIR).filter(f => f.endsWith('.json'));

  for (const file of files) {
    const filePath = path.join(MIGRATED_DIR, file);
    const formData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    
    console.log(`Seeding form: ${formData.name}`);
    
    const slug = formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    try {
      // Check if form exists by slug (since slug is unique)
      const existing = await prisma.form.findUnique({
        where: { slug }
      });

      if (existing) {
        console.log(`Updating existing form: ${formData.name}`);
        await prisma.form.update({
          where: { id: existing.id },
          data: {
            schema: formData,
            draftSchema: formData,
            description: formData.description
          }
        });
      } else {
        console.log(`Creating new form: ${formData.name}`);
        await prisma.form.create({
          data: {
            title: formData.name,
            description: formData.description,
            slug: slug,
            schema: formData,
            draftSchema: formData,
            isPublished: false,
            accessType: 'guest',
            userId: user.id,
          }
        });
      }
    } catch (e) {
      console.error(`Error seeding form ${formData.name}:`, e);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
