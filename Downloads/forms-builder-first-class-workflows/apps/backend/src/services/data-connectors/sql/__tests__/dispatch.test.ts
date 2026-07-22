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
      schema: 'public'
    });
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
