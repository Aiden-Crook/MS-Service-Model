import { toSqlConnectionConfig, SQL_ADAPTERS } from '../dispatch';

describe('toSqlConnectionConfig', () => {
  it('extracts and coerces connection fields from a raw config object', () => {
    const result = toSqlConnectionConfig({
      host: 'db.example.com',
      port: '5432',
      database: 'mydb',
      username: 'admin',
      password: 'secret',
      ssl: true,
      schema: 'public',
      unrelatedField: 'ignored'
    });

    expect(result).toEqual({
      host: 'db.example.com',
      port: 5432,
      database: 'mydb',
      username: 'admin',
      password: 'secret',
      ssl: true,
      sslRejectUnauthorized: true,
      schema: 'public'
    });
  });

  it('defaults sslRejectUnauthorized to true when not specified, and respects an explicit false', () => {
    expect(toSqlConnectionConfig({ ssl: true }).sslRejectUnauthorized).toBe(true);
    expect(toSqlConnectionConfig({ ssl: true, sslRejectUnauthorized: false }).sslRejectUnauthorized).toBe(false);
  });

  it('converts the extraParams key/value row array into a plain object, dropping blank keys', () => {
    const result = toSqlConnectionConfig({
      extraParams: [
        { key: 'connectionTimeoutMillis', value: '5000' },
        { key: '', value: 'ignored-because-blank-key' },
        { key: 'application_name', value: 'forms-builder' }
      ]
    });

    expect(result.extraParams).toEqual({
      connectionTimeoutMillis: '5000',
      application_name: 'forms-builder'
    });
  });

  it('omits extraParams when none are provided', () => {
    expect(toSqlConnectionConfig({}).extraParams).toBeUndefined();
  });
});

describe('SQL_ADAPTERS', () => {
  it('has an entry for each supported dialect with all four operations', () => {
    for (const dialect of ['postgres', 'mysql', 'mssql'] as const) {
      expect(typeof SQL_ADAPTERS[dialect].test).toBe('function');
      expect(typeof SQL_ADAPTERS[dialect].discoverSchema).toBe('function');
      expect(typeof SQL_ADAPTERS[dialect].executeTableQuery).toBe('function');
      expect(typeof SQL_ADAPTERS[dialect].executeTemplateQuery).toBe('function');
    }
  });
});
