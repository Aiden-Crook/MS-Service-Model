import { buildTableModeQuery, substituteQueryTemplate } from '../query-builder';

describe('buildTableModeQuery', () => {
  it('builds a plain SELECT * with no filters (postgres)', () => {
    const { sql, params } = buildTableModeQuery('postgres', { table: 'users' });
    expect(sql).toBe('SELECT * FROM "users"');
    expect(params).toEqual([]);
  });

  it('quotes identifiers per dialect', () => {
    expect(buildTableModeQuery('postgres', { table: 'users' }).sql).toContain('"users"');
    expect(buildTableModeQuery('mysql', { table: 'users' }).sql).toContain('`users`');
    expect(buildTableModeQuery('mssql', { table: 'users' }).sql).toContain('[users]');
  });

  it('rejects an unsafe table identifier', () => {
    expect(() => buildTableModeQuery('postgres', { table: 'users; DROP TABLE users;--' }))
      .toThrow('Invalid identifier');
  });

  it('selects specific columns when provided', () => {
    const { sql } = buildTableModeQuery('postgres', { table: 'users', columns: ['id', 'name'] });
    expect(sql).toBe('SELECT "id", "name" FROM "users"');
  });

  it('builds an equals filter as a parameterized WHERE clause (postgres uses $1, $2...)', () => {
    const { sql, params } = buildTableModeQuery('postgres', {
      table: 'users',
      filters: [{ field: 'status', operator: 'equals', value: 'active' }]
    });
    expect(sql).toBe('SELECT * FROM "users" WHERE "status" = $1');
    expect(params).toEqual(['active']);
  });

  it('builds a contains filter by wrapping the value in % wildcards', () => {
    const { sql, params } = buildTableModeQuery('mysql', {
      table: 'users',
      filters: [{ field: 'name', operator: 'contains', value: 'ali' }]
    });
    expect(sql).toBe('SELECT * FROM `users` WHERE `name` LIKE ?');
    expect(params).toEqual(['%ali%']);
  });

  it('builds is_empty/is_not_empty with no bound parameter', () => {
    const { sql, params } = buildTableModeQuery('postgres', {
      table: 'users',
      filters: [{ field: 'email', operator: 'is_empty', value: null }]
    });
    expect(sql).toBe('SELECT * FROM "users" WHERE ("email" IS NULL OR "email" = \'\')');
    expect(params).toEqual([]);
  });

  it('combines multiple filters with AND and increments placeholders in order', () => {
    const { sql, params } = buildTableModeQuery('postgres', {
      table: 'users',
      filters: [
        { field: 'status', operator: 'equals', value: 'active' },
        { field: 'age', operator: 'greater_than', value: 18 }
      ]
    });
    expect(sql).toBe('SELECT * FROM "users" WHERE "status" = $1 AND "age" > $2');
    expect(params).toEqual(['active', 18]);
  });

  it('adds DISTINCT when requested', () => {
    const { sql } = buildTableModeQuery('postgres', { table: 'users', distinct: true });
    expect(sql).toBe('SELECT DISTINCT * FROM "users"');
  });

  it('adds LIMIT for postgres/mysql', () => {
    expect(buildTableModeQuery('postgres', { table: 'users', limit: 10 }).sql).toBe('SELECT * FROM "users" LIMIT 10');
    expect(buildTableModeQuery('mysql', { table: 'users', limit: 10 }).sql).toBe('SELECT * FROM `users` LIMIT 10');
  });

  it('uses TOP instead of LIMIT for mssql', () => {
    const { sql } = buildTableModeQuery('mssql', { table: 'users', limit: 10 });
    expect(sql).toBe('SELECT TOP 10 * FROM [users]');
  });

  it('uses @p1, @p2 placeholders for mssql', () => {
    const { sql, params } = buildTableModeQuery('mssql', {
      table: 'users',
      filters: [{ field: 'status', operator: 'equals', value: 'active' }]
    });
    expect(sql).toBe('SELECT * FROM [users] WHERE [status] = @p1');
    expect(params).toEqual(['active']);
  });
});

describe('substituteQueryTemplate', () => {
  it('replaces a single {{variable}} with a positional placeholder and binds its value', () => {
    const { sql, params } = substituteQueryTemplate('postgres', 'SELECT * FROM users WHERE status = {{status}}', { status: 'active' });
    expect(sql).toBe('SELECT * FROM users WHERE status = $1');
    expect(params).toEqual(['active']);
  });

  it('replaces repeated and multiple distinct variables in order of appearance', () => {
    const { sql, params } = substituteQueryTemplate(
      'mysql',
      'SELECT * FROM orders WHERE user_id = {{userId}} AND status = {{status}} OR owner_id = {{userId}}',
      { userId: 42, status: 'shipped' }
    );
    expect(sql).toBe('SELECT * FROM orders WHERE user_id = ? AND status = ? OR owner_id = ?');
    expect(params).toEqual([42, 'shipped', 42]);
  });

  it('leaves a template with no variables unchanged', () => {
    const { sql, params } = substituteQueryTemplate('postgres', 'SELECT * FROM users', {});
    expect(sql).toBe('SELECT * FROM users');
    expect(params).toEqual([]);
  });
});
