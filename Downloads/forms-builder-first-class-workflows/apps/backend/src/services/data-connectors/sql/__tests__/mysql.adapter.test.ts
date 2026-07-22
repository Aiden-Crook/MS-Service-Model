import { mapMysqlType } from '../mysql.adapter';

describe('mapMysqlType', () => {
  it('maps integer/decimal types to number', () => {
    expect(mapMysqlType('int')).toBe('number');
    expect(mapMysqlType('bigint')).toBe('number');
    expect(mapMysqlType('smallint')).toBe('number');
    expect(mapMysqlType('tinyint')).toBe('number');
    expect(mapMysqlType('decimal')).toBe('number');
    expect(mapMysqlType('float')).toBe('number');
    expect(mapMysqlType('double')).toBe('number');
  });

  it('maps date/datetime/timestamp/time types to date', () => {
    expect(mapMysqlType('date')).toBe('date');
    expect(mapMysqlType('datetime')).toBe('date');
    expect(mapMysqlType('timestamp')).toBe('date');
    expect(mapMysqlType('time')).toBe('date');
  });

  it('maps json to object', () => {
    expect(mapMysqlType('json')).toBe('object');
  });

  it('maps varchar/text/char/enum types to string', () => {
    expect(mapMysqlType('varchar')).toBe('string');
    expect(mapMysqlType('text')).toBe('string');
    expect(mapMysqlType('char')).toBe('string');
    expect(mapMysqlType('enum')).toBe('string');
  });
});
