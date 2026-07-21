
import { prisma } from '../src/lib/prisma';

async function main() {
  const TARGET_TENANT_NAME = 'Default';
  const FORM_SLUGS = [
    'aboriginal-interpreter-service-interpreter-registration',
    'order-waybill-books',
    'suspected-fraud-report',
    'vaccine-wastage-report',
    'ewcf-workload-concern'
  ];

  console.log(`Searching for tenant: "${TARGET_TENANT_NAME}"...`);

  // 1. Find the target tenant
  let tenant = await prisma.tenant.findFirst({
    where: {
      OR: [
        { name: { equals: TARGET_TENANT_NAME, mode: 'insensitive' } },
        { slug: { equals: TARGET_TENANT_NAME.toLowerCase(), mode: 'insensitive' } }
      ]
    }
  });

  // If not found, list available tenants to help debug
  if (!tenant) {
    const allTenants = await prisma.tenant.findMany({ select: { id: true, name: true, slug: true } });
    console.log('Tenant "Default" not found. Available tenants:', allTenants);
    
    // Attempt to find one that looks like a default if exact match fails
    tenant = allTenants.find(t => t.slug === 'default' || t.name === 'Default');
    
    if (!tenant) {
      console.error(`Could not find a tenant named "${TARGET_TENANT_NAME}". Please create it first.`);
      process.exit(1);
    }
  }

  console.log(`Found target tenant: ${tenant.name} (${tenant.id})`);

  // 2. Find the migrated forms
  // We can identify them by the slugs we generated or just move ALL forms owned by admin if that's safer?
  // Let's stick to the specific forms we migrated to avoid messing up other data.
  
  const forms = await prisma.form.findMany({
    where: {
      slug: { in: FORM_SLUGS }
    }
  });

  console.log(`Found ${forms.length} forms to move.`);

  if (forms.length > 0) {
    const result = await prisma.form.updateMany({
      where: {
        id: { in: forms.map(f => f.id) }
      },
      data: {
        tenantId: tenant.id
      }
    });
    console.log(`Successfully moved ${result.count} forms to tenant: ${tenant.name}`);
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
