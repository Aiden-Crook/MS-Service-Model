import { buildCustomHeaders } from '../integration.service';

describe('buildCustomHeaders', () => {
  it('converts the headers key/value row array into a plain header object', () => {
    expect(buildCustomHeaders({
      headers: [
        { key: 'X-Api-Version', value: '2' },
        { key: 'X-Client-Id', value: 'forms-builder' }
      ]
    })).toEqual({
      'X-Api-Version': '2',
      'X-Client-Id': 'forms-builder'
    });
  });

  it('drops rows with a blank key', () => {
    expect(buildCustomHeaders({
      headers: [{ key: '', value: 'ignored' }, { key: 'X-Ok', value: 'yes' }]
    })).toEqual({ 'X-Ok': 'yes' });
  });

  it('returns an empty object when headers is missing or not an array', () => {
    expect(buildCustomHeaders({})).toEqual({});
    expect(buildCustomHeaders({ headers: 'not-an-array' })).toEqual({});
    expect(buildCustomHeaders(undefined)).toEqual({});
  });
});
