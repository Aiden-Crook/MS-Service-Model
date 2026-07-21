// apps/backend/scripts/encrypt-existing-config.ts
import { prisma } from '../src/lib/prisma';
import { encryptSensitiveFields, SENSITIVE_CONFIG_KEYS } from '../src/utils/config-encryption';

function hasPlaintextSensitiveField(config: any): boolean {
  if (!config || typeof config !== 'object') return false;
  return SENSITIVE_CONFIG_KEYS.some(key => typeof config[key] === 'string' && config[key].length > 0);
}

async function main() {
  if (!process.env.CONFIG_ENCRYPTION_KEY) {
    console.error('CONFIG_ENCRYPTION_KEY is not set. Aborting — set it before running this backfill.');
    process.exit(1);
  }

  const integrations = await prisma.integration.findMany();
  let integrationsUpdated = 0;
  for (const integration of integrations) {
    if (hasPlaintextSensitiveField(integration.config)) {
      const encryptedConfig = await encryptSensitiveFields(integration.config as object);
      await prisma.integration.update({ where: { id: integration.id }, data: { config: encryptedConfig } });
      integrationsUpdated++;
      console.log(`Encrypted integration ${integration.id} (${integration.name})`);
    }
  }

  const dataSources = await prisma.dataSource.findMany();
  let dataSourcesUpdated = 0;
  for (const dataSource of dataSources) {
    if (hasPlaintextSensitiveField(dataSource.config)) {
      const encryptedConfig = await encryptSensitiveFields(dataSource.config as object);
      await prisma.dataSource.update({ where: { id: dataSource.id }, data: { config: encryptedConfig } });
      dataSourcesUpdated++;
      console.log(`Encrypted data source ${dataSource.id} (${dataSource.name})`);
    }
  }

  console.log(`Done. ${integrationsUpdated} integration(s) and ${dataSourcesUpdated} data source(s) encrypted.`);
}

main()
  .catch(e => {
    console.error('Backfill failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
