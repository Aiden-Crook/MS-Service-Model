import { SqlDialect, SqlConnectionConfig, DiscoveredSchema, TableModeQuery } from './types';
import * as postgresAdapter from './postgres.adapter';
import * as mysqlAdapter from './mysql.adapter';
import * as mssqlAdapter from './mssql.adapter';

export interface SqlAdapter {
  test(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }>;
  discoverSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema>;
  executeTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]>;
  executeTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]>;
}

export const SQL_ADAPTERS: Record<SqlDialect, SqlAdapter> = {
  postgres: {
    test: postgresAdapter.testPostgresConnection,
    discoverSchema: postgresAdapter.discoverPostgresSchema,
    executeTableQuery: postgresAdapter.executePostgresTableQuery,
    executeTemplateQuery: postgresAdapter.executePostgresTemplateQuery,
  },
  mysql: {
    test: mysqlAdapter.testMysqlConnection,
    discoverSchema: mysqlAdapter.discoverMysqlSchema,
    executeTableQuery: mysqlAdapter.executeMysqlTableQuery,
    executeTemplateQuery: mysqlAdapter.executeMysqlTemplateQuery,
  },
  mssql: {
    test: mssqlAdapter.testMssqlConnection,
    discoverSchema: mssqlAdapter.discoverMssqlSchema,
    executeTableQuery: mssqlAdapter.executeMssqlTableQuery,
    executeTemplateQuery: mssqlAdapter.executeMssqlTemplateQuery,
  },
};

// Extra connection params arrive from the UI as an array of {key, value} pairs (stable row
// identity while editing); the drivers themselves want a plain object.
function keyValueArrayToObject(pairs: any): Record<string, string> | undefined {
  if (!Array.isArray(pairs) || pairs.length === 0) return undefined;
  const result: Record<string, string> = {};
  for (const pair of pairs) {
    if (pair?.key) result[pair.key] = pair.value;
  }
  return result;
}

export function toSqlConnectionConfig(config: any): SqlConnectionConfig {
  return {
    host: config.host,
    port: Number(config.port),
    database: config.database,
    username: config.username,
    password: config.password,
    ssl: !!config.ssl,
    sslRejectUnauthorized: config.sslRejectUnauthorized !== false,
    schema: config.schema,
    extraParams: keyValueArrayToObject(config.extraParams),
  };
}
