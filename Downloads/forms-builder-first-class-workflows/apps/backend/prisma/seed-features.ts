import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const features = [
    {
      key: 'custom-theming',
      name: 'Custom Theming',
      description: 'Control colors, fonts, and custom CSS/JS for your forms.',
      category: 'Branding',
    },
    {
      key: 'advanced-analytics',
      name: 'Advanced Analytics',
      description: 'Get detailed insights, trends, and distribution charts for your submissions.',
      category: 'Analytics',
    },
    {
      key: 'signature-fields',
      name: 'Signature Fields',
      description: 'Add electronic signature fields to your forms for formal approvals.',
      category: 'Form Fields',
    },
    {
      key: 'webhooks',
      name: 'Webhooks',
      description: 'Send form submission data to external URLs in real-time.',
      category: 'Integrations',
    },
    {
      key: 'api-access',
      name: 'REST/GraphQL API',
      description: 'Programmatic access to your forms and submission data.',
      category: 'Integrations',
    },
    {
      key: 'payment-integration',
      name: 'Stripe Integration',
      description: 'Accept payments directly within your forms.',
      category: 'Payments',
    },
    {
      key: 'custom-domains',
      name: 'Custom Domains',
      description: 'Host your forms on your own custom domain.',
      category: 'Branding',
    },
    {
      key: 'white-labeling',
      name: 'White Labeling',
      description: 'Remove Test Grok branding and use your own logo.',
      category: 'Branding',
    },
    {
      key: 'forms',
      name: 'Core Forms',
      description: 'Create and manage digital forms.',
      category: 'Core',
    },
    {
      key: 'standaloneWorkflows',
      name: 'Standalone Workflows',
      description: 'Create workflows independent of forms.',
      category: 'Automation',
    },
    {
      key: 'approvals',
      name: 'Approvals & Tasks',
      description: 'Manage approval queues and tasks.',
      category: 'Automation',
    },
    {
      key: 'data-sources',
      name: 'Form Data Sources',
      description: 'Connect to external databases and APIs.',
      category: 'Integrations',
    },
    {
      key: 'workflow-integrations',
      name: 'Workflow Integrations',
      description: 'Advanced integrations for workflows.',
      category: 'Integrations',
    },
  ];

  console.log('Seeding features...');

  for (const feature of features) {
    await prisma.feature.upsert({
      where: { key: feature.key },
      update: feature,
      create: feature,
    });
  }

  // Enable all features for the first organization by default (for testing)
  const org = await prisma.organization.findFirst();
  if (org) {
    const featureIds = await prisma.feature.findMany({
      select: { id: true },
    });

    await prisma.organizationFeature.deleteMany({
      where: { organizationId: org.id },
    });

    for (const { id } of featureIds) {
      await prisma.organizationFeature.create({
        data: {
          organizationId: org.id,
          featureId: id,
          isEnabled: true,
        },
      });
    }
    console.log(`Enabled all features for organization: ${org.name}`);
  }

  console.log('Features seeded successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
