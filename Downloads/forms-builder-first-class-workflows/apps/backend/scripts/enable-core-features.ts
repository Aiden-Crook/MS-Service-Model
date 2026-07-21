import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Enable core features for all organizations
 * This ensures that essential features like "forms" are always enabled
 */
async function enableCoreFeatures() {
    console.log('Enabling core features for all organizations...');

    // Core features that should always be enabled
    const coreFeatureKeys = ['forms'];

    // Get all organizations
    const organizations = await prisma.organization.findMany();

    if (organizations.length === 0) {
        console.log('No organizations found.');
        return;
    }

    // Get core features
    const coreFeatures = await prisma.feature.findMany({
        where: {
            key: { in: coreFeatureKeys }
        }
    });

    if (coreFeatures.length === 0) {
        console.log('Core features not found in database. Please run seed-features.ts first.');
        return;
    }

    // Enable core features for each organization
    for (const org of organizations) {
        console.log(`\nEnabling core features for: ${org.name}`);

        for (const feature of coreFeatures) {
            const existing = await prisma.organizationFeature.findUnique({
                where: {
                    organizationId_featureId: {
                        organizationId: org.id,
                        featureId: feature.id
                    }
                }
            });

            if (existing) {
                if (!existing.isEnabled) {
                    await prisma.organizationFeature.update({
                        where: { id: existing.id },
                        data: { isEnabled: true }
                    });
                    console.log(`  ✓ Enabled: ${feature.name}`);
                } else {
                    console.log(`  ✓ Already enabled: ${feature.name}`);
                }
            } else {
                await prisma.organizationFeature.create({
                    data: {
                        organizationId: org.id,
                        featureId: feature.id,
                        isEnabled: true
                    }
                });
                console.log(`  ✓ Enabled: ${feature.name}`);
            }
        }
    }

    console.log('\n✅ Core features enabled for all organizations.');
}

enableCoreFeatures()
    .catch((e) => {
        console.error('Error enabling core features:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
