import sql from 'mssql';
import { SqlConnectionConfig, DiscoveredSchema, TableModeQuery, SchemaField } from './types';
import { buildTableModeQuery, substituteQueryTemplate } from './query-builder';

const NUMBER_TYPES = new Set(['int', 'bigint', 'smallint', 'tinyint', 'decimal', 'numeric', 'float', 'real']);
const DATE_TYPES = new Set(['date', 'datetime', 'datetime2', 'smalldatetime', 'time', 'datetimeoffset']);

export function mapMssqlType(dataType: string): SchemaField['type'] {
  const t = dataType.toLowerCase();
  if (NUMBER_TYPES.has(t)) return 'number';
  if (t === 'bit') return 'boolean';
  if (DATE_TYPES.has(t)) return 'date';
  return 'string';
}

async function withConnection<T>(config: SqlConnectionConfig, fn: (pool: sql.ConnectionPool) => Promise<T>): Promise<T> {
  const pool = new sql.ConnectionPool({
    server: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    options: {
      encrypt: !!config.ssl,
      trustServerCertificate: config.ssl ? config.sslRejectUnauthorized === false : true,
      // mssql's own extra knobs (enableArithAbort, cryptoCredentialsDetails, etc.) live under
      // `options`, so the advanced passthrough is merged in here rather than at the top level.
      ...config.extraParams,
    },
    connectionTimeout: 10000,
  });
  try {
    await pool.connect();
    return await fn(pool);
  } finally {
    await pool.close().catch(() => {});
  }
}

function bindParams(request: sql.Request, params: any[]): void {
  params.forEach((value, index) => {
    request.input(`p${index + 1}`, value);
  });
}

export async function testMssqlConnection(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }> {
  try {
    await withConnection(config, pool => pool.request().query('SELECT 1'));
    return { success: true, message: 'Connected successfully to SQL Server' };
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

export async function discoverMssqlSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema> {
  const schemaName = config.schema || 'dbo';

  return withConnection(config, async pool => {
    const result = await pool.request()
      .input('schema', schemaName)
      .query(
        `SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name, DATA_TYPE AS data_type
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = @schema
         ORDER BY TABLE_NAME, ORDINAL_POSITION`
      );

    const entities = new Map<string, DiscoveredSchema['entities'][number]>();
    for (const row of result.recordset) {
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
        type: mapMssqlType(row.data_type)
      });
    }

    return { entities: Array.from(entities.values()) };
  });
}

export async function executeMssqlTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]> {
  const { sql: sqlText, params } = buildTableModeQuery('mssql', query);
  return withConnection(config, async pool => {
    const request = pool.request();
    bindParams(request, params);
    const result = await request.query(sqlText);
    return result.recordset;
  });
}

export async function executeMssqlTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]> {
  const { sql: sqlText, params } = substituteQueryTemplate('mssql', template, variables);
  return withConnection(config, async pool => {
    const request = pool.request();
    bindParams(request, params);
    const result = await request.query(sqlText);
    return result.recordset;
  });
}
