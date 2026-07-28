import { Client } from 'pg';
import { SqlConnectionConfig, DiscoveredSchema, TableModeQuery, SchemaField } from './types';
import { buildTableModeQuery, substituteQueryTemplate } from './query-builder';

const NUMBER_TYPES = new Set(['integer', 'bigint', 'smallint', 'numeric', 'real', 'double precision', 'decimal']);
const DATE_TYPES = new Set(['date', 'timestamp without time zone', 'timestamp with time zone', 'time without time zone']);
const OBJECT_TYPES = new Set(['json', 'jsonb']);

export function mapPostgresType(dataType: string): SchemaField['type'] {
  const t = dataType.toLowerCase();
  if (NUMBER_TYPES.has(t)) return 'number';
  if (t === 'boolean') return 'boolean';
  if (DATE_TYPES.has(t)) return 'date';
  if (OBJECT_TYPES.has(t)) return 'object';
  return 'string';
}

async function withConnection<T>(config: SqlConnectionConfig, fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    ssl: config.ssl ? { rejectUnauthorized: config.sslRejectUnauthorized !== false } : undefined,
    connectionTimeoutMillis: 10000,
    ...config.extraParams,
  });
  try {
    await client.connect();
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

export async function testPostgresConnection(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }> {
  try {
    await withConnection(config, client => client.query('SELECT 1'));
    return { success: true, message: 'Connected successfully to PostgreSQL' };
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

export async function discoverPostgresSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema> {
  const schemaName = config.schema || 'public';

  return withConnection(config, async client => {
    const result = await client.query(
      `SELECT table_name, column_name, data_type
       FROM information_schema.columns
       WHERE table_schema = $1
       ORDER BY table_name, ordinal_position`,
      [schemaName]
    );

    const entities = new Map<string, DiscoveredSchema['entities'][number]>();
    for (const row of result.rows) {
      if (!entities.has(row.table_name)) {
        entities.set(row.table_name, {
          name: row.table_name,
          label: row.table_name.charAt(0).toUpperCase() + row.table_name.slice(1).replace(/_/g, ' '),
          type: 'table',
          fields: []
        });
      }
      entities.get(row.table_name)!.fields.push({
        name: row.column_name,
        label: row.column_name,
        type: mapPostgresType(row.data_type)
      });
    }

    return { entities: Array.from(entities.values()) };
  });
}

export async function executePostgresTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]> {
  const { sql, params } = buildTableModeQuery('postgres', query);
  return withConnection(config, async client => {
    const result = await client.query(sql, params);
    return result.rows;
  });
}

export async function executePostgresTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]> {
  const { sql, params } = substituteQueryTemplate('postgres', template, variables);
  return withConnection(config, async client => {
    const result = await client.query(sql, params);
    return result.rows;
  });
}
