import { SqlDialect, TableModeQuery } from './types';

const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function quoteIdent(dialect: SqlDialect, ident: string): string {
  if (!IDENTIFIER_PATTERN.test(ident)) {
    throw new Error(`Invalid identifier: ${ident}`);
  }
  if (dialect === 'mysql') return `\`${ident}\``;
  if (dialect === 'mssql') return `[${ident}]`;
  return `"${ident}"`;
}

function placeholder(dialect: SqlDialect, index: number): string {
  if (dialect === 'postgres') return `$${index}`;
  if (dialect === 'mssql') return `@p${index}`;
  return '?';
}

type FilterSqlBuilder = (column: string, placeholderText: string) => string;

const OPERATOR_SQL: Record<string, FilterSqlBuilder> = {
  equals: (col, ph) => `${col} = ${ph}`,
  not_equals: (col, ph) => `${col} != ${ph}`,
  contains: (col, ph) => `${col} LIKE ${ph}`,
  starts_with: (col, ph) => `${col} LIKE ${ph}`,
  ends_with: (col, ph) => `${col} LIKE ${ph}`,
  greater_than: (col, ph) => `${col} > ${ph}`,
  less_than: (col, ph) => `${col} < ${ph}`,
  is_empty: (col) => `(${col} IS NULL OR ${col} = '')`,
  is_not_empty: (col) => `(${col} IS NOT NULL AND ${col} != '')`,
};

const NO_PARAM_OPERATORS = new Set(['is_empty', 'is_not_empty']);

export function buildTableModeQuery(dialect: SqlDialect, query: TableModeQuery): { sql: string; params: any[] } {
  const table = quoteIdent(dialect, query.table);
  const distinctKeyword = query.distinct ? 'DISTINCT ' : '';
  const columns = query.columns && query.columns.length > 0
    ? query.columns.map(c => quoteIdent(dialect, c)).join(', ')
    : '*';

  const params: any[] = [];
  const whereClauses: string[] = [];

  for (const filter of query.filters || []) {
    const build = OPERATOR_SQL[filter.operator];
    if (!build) continue;
    const col = quoteIdent(dialect, filter.field);

    if (NO_PARAM_OPERATORS.has(filter.operator)) {
      whereClauses.push(build(col, ''));
      continue;
    }

    let value = filter.value;
    if (filter.operator === 'contains') value = `%${value}%`;
    if (filter.operator === 'starts_with') value = `${value}%`;
    if (filter.operator === 'ends_with') value = `%${value}`;

    params.push(value);
    whereClauses.push(build(col, placeholder(dialect, params.length)));
  }

  const whereSql = whereClauses.length > 0 ? ` WHERE ${whereClauses.join(' AND ')}` : '';
  const limit = query.limit && query.limit > 0 ? Math.floor(query.limit) : undefined;

  if (dialect === 'mssql') {
    const topSql = limit ? `TOP ${limit} ` : '';
    return { sql: `SELECT ${topSql}${distinctKeyword}${columns} FROM ${table}${whereSql}`, params };
  }

  const limitSql = limit ? ` LIMIT ${limit}` : '';
  return { sql: `SELECT ${distinctKeyword}${columns} FROM ${table}${whereSql}${limitSql}`, params };
}

export function substituteQueryTemplate(dialect: SqlDialect, template: string, variables: Record<string, any>): { sql: string; params: any[] } {
  const params: any[] = [];
  const sql = template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, varName) => {
    params.push(variables[varName]);
    return placeholder(dialect, params.length);
  });
  return { sql, params };
}
