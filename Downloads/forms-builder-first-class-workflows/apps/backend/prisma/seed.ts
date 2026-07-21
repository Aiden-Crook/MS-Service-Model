import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create Organization
  const org = await prisma.organization.upsert({
    where: { slug: 'acme-corp' },
    update: {},
    create: {
      name: 'Acme Corp',
      slug: 'acme-corp',
      domain: 'acme.com',
    },
  });

  console.log('Created Organization:', org.name);

  // Create Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'hq' },
    update: {},
    create: {
      name: 'Headquarters',
      slug: 'hq',
      organizationId: org.id,
    },
  });

  console.log('Created Tenant:', tenant.name);

  // Create Admin User
  const adminPassword = await hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@acme.com' },
    update: {
      role: 'superadmin',
    },
    create: {
      email: 'admin@acme.com',
      name: 'Admin User',
      password: adminPassword,
      role: 'superadmin',
      organizationId: org.id,
    },
  });

  console.log('Created Admin:', admin.email);

  // Create Regular User
  const userPassword = await hash('user123', 10);
  const user = await prisma.user.upsert({
    where: { email: 'user@acme.com' },
    update: {},
    create: {
      email: 'user@acme.com',
      name: 'Regular User',
      password: userPassword,
      role: 'user',
      organizationId: org.id,
    },
  });

  console.log('Created User:', user.email);

  // Assign users to tenant
  await prisma.tenantMember.upsert({
    where: {
      userId_tenantId: {
        userId: admin.id,
        tenantId: tenant.id,
      },
    },
    update: {},
    create: {
      userId: admin.id,
      tenantId: tenant.id,
      role: 'admin',
    },
  });

  await prisma.tenantMember.upsert({
    where: {
      userId_tenantId: {
        userId: user.id,
        tenantId: tenant.id,
      },
    },
    update: {},
    create: {
      userId: user.id,
      tenantId: tenant.id,
      role: 'member',
    },
  });

  console.log('Assigned users to tenant');

  // Create Knowledge Base Articles
  const kbArticles = [
    {
      title: 'Getting Started with BD-S Forms',
      slug: 'getting-started',
      excerpt: 'Learn the basics of creating your first form and managing submissions.',
      content: '# Getting Started\n\nWelcome to BD-S Forms! This guide will help you create your first form.\n\n## Creating a Form\n\n1. Go to the dashboard.\n2. Click "Create Form".\n3. Choose a template or start from scratch.',
      section: 'knowledge-base',
      published: true,
      tenantId: tenant.id,
    },
    {
      title: 'Advanced Form Logic',
      slug: 'advanced-logic',
      excerpt: 'Master conditional logic and branching in your forms.',
      content: '# Advanced Logic\n\nBD-S Forms supports complex logic.\n\n## Conditional Fields\n\nYou can show or hide fields based on other field values.',
      section: 'knowledge-base',
      published: true,
      tenantId: tenant.id,
    },
    {
      title: 'Integrations Guide',
      slug: 'integrations-guide',
      excerpt: 'Connect your forms with your favorite tools.',
      content: '# Integrations\n\nConnect to Slack, Google Sheets, and more.\n\n## Setting up Webhooks\n\nGo to the Integrations tab to configure webhooks.',
      section: 'knowledge-base',
      published: true,
      tenantId: tenant.id,
    }
  ];

  for (const article of kbArticles) {
    await prisma.content.upsert({
      where: { slug: article.slug },
      update: {},
      create: article,
    });
  }

  console.log(`Created ${kbArticles.length} Knowledge Base articles`);

  // Create Features
  const features = [
    {
      key: 'ai-form-builder',
      name: 'AI Form Builder',
      description: 'Generate forms using AI',
    },
    {
      key: 'workflow-integrations',
      name: 'Workflow Integrations',
      description: 'Connect forms to third-party services',
    }
  ];

  for (const feature of features) {
    const f = await prisma.feature.upsert({
      where: { key: feature.key },
      update: {},
      create: feature,
    });

    // Enable for the organization
    await prisma.organizationFeature.upsert({
      where: {
        organizationId_featureId: {
          organizationId: org.id,
          featureId: f.id,
        }
      },
      update: {},
      create: {
        organizationId: org.id,
        featureId: f.id,
        isEnabled: true,
      },
    });
  }

  console.log('Seeded features');

  console.log('Seed completed.');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
