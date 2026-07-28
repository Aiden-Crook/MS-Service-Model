import mysql from 'mysql2/promise';
import { SqlConnectionConfig, DiscoveredSchema, TableModeQuery, SchemaField } from './types';
import { buildTableModeQuery, substituteQueryTemplate } from './query-builder';

const NUMBER_TYPES = new Set(['int', 'bigint', 'smallint', 'tinyint', 'mediumint', 'decimal', 'float', 'double']);
const DATE_TYPES = new Set(['date', 'datetime', 'timestamp', 'time']);
const OBJECT_TYPES = new Set(['json']);

export function mapMysqlType(dataType: string): SchemaField['type'] {
  const t = dataType.toLowerCase();
  if (NUMBER_TYPES.has(t)) return 'number';
  if (DATE_TYPES.has(t)) return 'date';
  if (OBJECT_TYPES.has(t)) return 'object';
  return 'string';
}

async function withConnection<T>(config: SqlConnectionConfig, fn: (connection: mysql.Connection) => Promise<T>): Promise<T> {
  const connection = await mysql.createConnection({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    ssl: config.ssl ? { rejectUnauthorized: config.sslRejectUnauthorized !== false } : undefined,
    connectTimeout: 10000,
    ...config.extraParams,
  });
  try {
    return await fn(connection);
  } finally {
    await connection.end();
  }
}

export async function testMysqlConnection(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }> {
  try {
    await withConnection(config, connection => connection.query('SELECT 1'));
    return { success: true, message: 'Connected successfully to MySQL' };
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

export async function discoverMysqlSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema> {
  return withConnection(config, async connection => {
    const [rows] = await connection.query(
      `SELECT table_name AS table_name, column_name AS column_name, data_type AS data_type
       FROM information_schema.columns
       WHERE table_schema = ?
       ORDER BY table_name, ordinal_position`,
      [config.database]
    );

    const entities = new Map<string, DiscoveredSchema['entities'][number]>();
    for (const row of rows as any[]) {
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
        type: mapMysqlType(row.data_type)
      });
    }

    return { entities: Array.from(entities.values()) };
  });
}

export async function executeMysqlTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]> {
  const { sql, params } = buildTableModeQuery('mysql', query);
  return withConnection(config, async connection => {
    const [rows] = await connection.execute(sql, params);
    return rows as any[];
  });
}

export async function executeMysqlTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]> {
  const { sql, params } = substituteQueryTemplate('mysql', template, variables);
  return withConnection(config, async connection => {
    const [rows] = await connection.execute(sql, params);
    return rows as any[];
  });
}
