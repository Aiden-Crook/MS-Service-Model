
import { prisma } from '../src/lib/prisma';

async function main() {
  console.log('Finding tenant for admin@acme.com...');

  // 1. Find the admin user
  const user = await prisma.user.findUnique({
    where: { email: 'admin@acme.com' },
    include: {
      tenantMemberships: {
        include: {
          tenant: true
        }
      }
    }
  });

  if (!user) {
    console.error('User admin@acme.com not found.');
    process.exit(1);
  }

  if (user.tenantMemberships.length === 0) {
    console.error('User admin@acme.com has no tenant memberships.');
    process.exit(1);
  }

  // 2. Pick the first tenant (usually the default one seeded)
  const tenant = user.tenantMemberships[0].tenant;
  console.log(`Found tenant: ${tenant.name} (${tenant.id})`);

  // 3. Find forms created by this user that have no tenant assigned
  const forms = await prisma.form.findMany({
    where: {
      userId: user.id,
      tenantId: null
    }
  });

  console.log(`Found ${forms.length} forms without a tenant.`);

  // 4. Update them
  if (forms.length > 0) {
    const result = await prisma.form.updateMany({
      where: {
        id: { in: forms.map(f => f.id) }
      },
      data: {
        tenantId: tenant.id
      }
    });
    console.log(`Updated ${result.count} forms to belong to tenant: ${tenant.name}`);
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
