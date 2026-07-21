export interface GraphQLTypeRef {
  kind: string;
  name: string | null;
  ofType: GraphQLTypeRef | null;
}

export function unwrapGraphQLType(type: GraphQLTypeRef | null): GraphQLTypeRef | null {
  let current = type;
  while (current && (current.kind === 'NON_NULL' || current.kind === 'LIST')) {
    current = current.ofType;
  }
  return current;
}

export function mapGraphQLScalarToFieldType(kind: string, name: string | null): 'string' | 'number' | 'boolean' | 'object' {
  if (kind === 'OBJECT' || kind === 'INTERFACE' || kind === 'UNION') return 'object';
  switch (name) {
    case 'Int':
    case 'Float':
      return 'number';
    case 'Boolean':
      return 'boolean';
    default:
      return 'string';
  }
}
