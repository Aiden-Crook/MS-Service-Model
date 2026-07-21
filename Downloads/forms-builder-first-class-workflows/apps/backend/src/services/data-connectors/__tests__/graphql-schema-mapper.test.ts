import { unwrapGraphQLType, mapGraphQLScalarToFieldType } from '../graphql-schema-mapper';

describe('unwrapGraphQLType', () => {
  it('returns a bare OBJECT type unchanged', () => {
    const type = { kind: 'OBJECT', name: 'User', ofType: null };
    expect(unwrapGraphQLType(type)).toEqual(type);
  });

  it('unwraps a single NON_NULL wrapper', () => {
    const type = { kind: 'NON_NULL', name: null, ofType: { kind: 'OBJECT', name: 'User', ofType: null } };
    expect(unwrapGraphQLType(type)).toEqual({ kind: 'OBJECT', name: 'User', ofType: null });
  });

  it('unwraps [User!]! (LIST wrapping NON_NULL wrapping OBJECT, itself NON_NULL-wrapped)', () => {
    const type = {
      kind: 'NON_NULL',
      name: null,
      ofType: {
        kind: 'LIST',
        name: null,
        ofType: {
          kind: 'NON_NULL',
          name: null,
          ofType: { kind: 'OBJECT', name: 'User', ofType: null }
        }
      }
    };
    expect(unwrapGraphQLType(type)).toEqual({ kind: 'OBJECT', name: 'User', ofType: null });
  });

  it('returns null for a null input', () => {
    expect(unwrapGraphQLType(null as any)).toBeNull();
  });
});

describe('mapGraphQLScalarToFieldType', () => {
  it('maps Int and Float to number', () => {
    expect(mapGraphQLScalarToFieldType('SCALAR', 'Int')).toBe('number');
    expect(mapGraphQLScalarToFieldType('SCALAR', 'Float')).toBe('number');
  });

  it('maps Boolean to boolean', () => {
    expect(mapGraphQLScalarToFieldType('SCALAR', 'Boolean')).toBe('boolean');
  });

  it('maps String, ID, and unknown scalars to string', () => {
    expect(mapGraphQLScalarToFieldType('SCALAR', 'String')).toBe('string');
    expect(mapGraphQLScalarToFieldType('SCALAR', 'ID')).toBe('string');
    expect(mapGraphQLScalarToFieldType('SCALAR', 'DateTime')).toBe('string');
  });

  it('maps OBJECT, INTERFACE, and UNION kinds to object', () => {
    expect(mapGraphQLScalarToFieldType('OBJECT', 'Address')).toBe('object');
    expect(mapGraphQLScalarToFieldType('INTERFACE', 'Node')).toBe('object');
    expect(mapGraphQLScalarToFieldType('UNION', 'SearchResult')).toBe('object');
  });
});
