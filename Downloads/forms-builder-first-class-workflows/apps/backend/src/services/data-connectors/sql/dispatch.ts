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

export function toSqlConnectionConfig(config: any): SqlConnectionConfig {
  return {
    host: config.host,
    port: Number(config.port),
    database: config.database,
    username: config.username,
    password: config.password,
    ssl: !!config.ssl,
    schema: config.schema,
  };
}
