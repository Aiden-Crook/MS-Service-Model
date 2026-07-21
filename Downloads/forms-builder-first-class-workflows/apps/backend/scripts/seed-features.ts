import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const features = [
    {
      name: 'AI Form Generation',
      key: 'ai-generation',
      description: 'Generate forms automatically using AI based on a description.',
      category: 'AI',
    },
    {
      name: 'Advanced Analytics',
      key: 'advanced-analytics',
      description: 'Detailed insights and charts for form submissions.',
      category: 'Analytics',
    },
    {
      name: 'White Labeling',
      key: 'white-labeling',
      description: 'Remove Quokka branding and use custom domains.',
      category: 'Enterprise',
    },
    {
      name: 'SSO Integration',
      key: 'sso-integration',
      description: 'Single Sign-On using OIDC, SAML, or Google.',
      category: 'Security',
    },
    {
      name: 'API Access',
      key: 'api-access',
      description: 'Full access to the REST API for custom integrations.',
      category: 'Developer',
    },
    {
      name: 'Custom Plugins',
      key: 'custom-plugins',
      description: 'Develop and install custom form field and workflow plugins.',
      category: 'Developer',
    },
    {
      name: 'Document Generation',
      key: 'document-generation',
      description: 'Automatically generate PDF and Word documents from form submissions.',
      category: 'Automation',
    },
    {
      name: 'Advanced Workflows',
      key: 'advanced-workflows',
      description: 'Complex multi-stage approval processes with conditional branching.',
      category: 'Automation',
    },
    {
      name: 'Enhanced Audit Logs',
      key: 'audit-logging',
      description: 'Comprehensive tracking of every change made within the organization.',
      category: 'Security',
    },
    {
      name: 'Webhooks & Events',
      key: 'webhooks',
      description: 'Trigger external systems with outgoing webhooks on form events.',
      category: 'Developer',
    },
    {
      name: 'Real-time Collaboration',
      key: 'collaborative-editing',
      description: 'Multi-user real-time editing of forms and workflows.',
      category: 'Team',
    },
    {
      name: 'Custom Domains',
      key: 'custom-domains',
      description: 'Host your forms on your own custom domain (e.g., forms.yourcompany.com).',
      category: 'Enterprise',
    },
    {
      name: 'Digital Signatures',
      key: 'signature-fields',
      description: 'Legally binding e-signatures directly within your forms.',
      category: 'Legal',
    },
    {
      name: 'Payment Processing',
      key: 'payment-integration',
      description: 'Collect payments via Stripe or PayPal during form submission.',
      category: 'Commerce',
    },
    {
      name: 'Data Retention Policies',
      key: 'data-retention',
      description: 'Custom rules for how long submission data is stored before auto-deletion.',
      category: 'Security',
    },
    {
      name: 'Offline Form Support',
      key: 'offline-mode',
      description: 'Fill out forms without internet and sync automatically when back online.',
      category: 'Mobile',
    },
    {
      name: 'Advanced Conditional Logic',
      key: 'advanced-logic',
      description: 'Complex nested rules and cross-form dependencies for dynamic experiences.',
      category: 'Experience',
    },
    {
      name: 'Multi-language Support',
      key: 'multi-language',
      description: 'Create forms in multiple languages with automatic translation options.',
      category: 'Localization',
    },
    {
      name: 'Custom CSS & Theming',
      key: 'custom-theming',
      description: 'Deep UI customization with custom CSS and advanced brand kits.',
      category: 'Design',
    },
    {
      name: 'A/B Testing & Versioning',
      key: 'versioning-ab-testing',
      description: 'Test different form versions and track performance to optimize conversion.',
      category: 'Analytics',
    },
    {
      name: 'End-to-End Encryption',
      key: 'data-encryption',
      description: 'Secure sensitive data with client-side encryption before storage.',
      category: 'Security',
    },
    {
      name: 'CRM & ERP Sync',
      key: 'crm-sync',
      description: 'Bi-directional sync with Salesforce, Dynamics, and HubSpot.',
      category: 'Integration',
    },
    {
      name: 'External Storage Sync',
      key: 'storage-integrations',
      description: 'Directly upload files to S3, Google Drive, or Dropbox.',
      category: 'Storage',
    },
    {
      name: 'SMS & WhatsApp Alerts',
      key: 'sms-notifications',
      description: 'Send submission alerts and reminders via SMS or WhatsApp.',
      category: 'Communication',
    },
    {
      name: 'Calculated Fields (Pro)',
      key: 'advanced-calculations',
      description: 'Advanced mathematical and statistical functions within form fields.',
      category: 'Automation',
    },
    {
      name: 'Granular Access Control',
      key: 'granular-rbac',
      description: 'Per-form and per-field permissions for organization members.',
      category: 'Security',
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

  console.log('Features seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
