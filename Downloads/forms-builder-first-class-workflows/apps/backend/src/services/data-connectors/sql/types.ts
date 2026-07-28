export type SqlDialect = 'postgres' | 'mysql' | 'mssql';

export interface SchemaField {
  name: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'object';
}

export interface SchemaEntity {
  name: string;
  label: string;
  type: string;
  fields: SchemaField[];
}

export interface DiscoveredSchema {
  entities: SchemaEntity[];
}

export interface SqlConnectionConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl?: boolean;
  sslRejectUnauthorized?: boolean;
  schema?: string;
  extraParams?: Record<string, string>;
}

export interface QueryFilter {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'starts_with' | 'ends_with' | 'greater_than' | 'less_than' | 'is_empty' | 'is_not_empty';
  value: any;
}

export interface TableModeQuery {
  table: string;
  columns?: string[];
  filters?: QueryFilter[];
  distinct?: string | boolean;
  limit?: number;
}
