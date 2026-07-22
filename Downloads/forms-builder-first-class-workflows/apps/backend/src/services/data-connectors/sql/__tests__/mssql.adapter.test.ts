import { mapMssqlType } from '../mssql.adapter';

describe('mapMssqlType', () => {
  it('maps integer/decimal/float types to number', () => {
    expect(mapMssqlType('int')).toBe('number');
    expect(mapMssqlType('bigint')).toBe('number');
    expect(mapMssqlType('smallint')).toBe('number');
    expect(mapMssqlType('tinyint')).toBe('number');
    expect(mapMssqlType('decimal')).toBe('number');
    expect(mapMssqlType('numeric')).toBe('number');
    expect(mapMssqlType('float')).toBe('number');
    expect(mapMssqlType('real')).toBe('number');
  });

  it('maps bit to boolean', () => {
    expect(mapMssqlType('bit')).toBe('boolean');
  });

  it('maps date/datetime family types to date', () => {
    expect(mapMssqlType('date')).toBe('date');
    expect(mapMssqlType('datetime')).toBe('date');
    expect(mapMssqlType('datetime2')).toBe('date');
    expect(mapMssqlType('smalldatetime')).toBe('date');
    expect(mapMssqlType('time')).toBe('date');
  });

  it('maps varchar/nvarchar/char/uniqueidentifier types to string', () => {
    expect(mapMssqlType('varchar')).toBe('string');
    expect(mapMssqlType('nvarchar')).toBe('string');
    expect(mapMssqlType('char')).toBe('string');
    expect(mapMssqlType('uniqueidentifier')).toBe('string');
  });
});
