import { mapPostgresType } from '../postgres.adapter';

describe('mapPostgresType', () => {
  it('maps integer/numeric types to number', () => {
    expect(mapPostgresType('integer')).toBe('number');
    expect(mapPostgresType('bigint')).toBe('number');
    expect(mapPostgresType('numeric')).toBe('number');
    expect(mapPostgresType('real')).toBe('number');
    expect(mapPostgresType('double precision')).toBe('number');
  });

  it('maps boolean to boolean', () => {
    expect(mapPostgresType('boolean')).toBe('boolean');
  });

  it('maps date/timestamp types to date', () => {
    expect(mapPostgresType('date')).toBe('date');
    expect(mapPostgresType('timestamp without time zone')).toBe('date');
    expect(mapPostgresType('timestamp with time zone')).toBe('date');
  });

  it('maps json/jsonb to object', () => {
    expect(mapPostgresType('json')).toBe('object');
    expect(mapPostgresType('jsonb')).toBe('object');
  });

  it('maps unknown/text types to string', () => {
    expect(mapPostgresType('text')).toBe('string');
    expect(mapPostgresType('character varying')).toBe('string');
    expect(mapPostgresType('uuid')).toBe('string');
  });
});
