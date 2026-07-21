import { XMLParser } from 'fast-xml-parser';
import { normalizeRows } from '../row-normalizer';

describe('XML file parsing + normalization', () => {
  it('parses a list of repeated elements into rows', () => {
    const xml = `
      <users>
        <user><id>1</id><name>Alice</name></user>
        <user><id>2</id><name>Bob</name></user>
      </users>
    `;
    const parser = new XMLParser();
    const parsed = parser.parse(xml);
    const rows = normalizeRows(parsed.users);

    expect(rows).toEqual([
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' }
    ]);
  });

  it('parses a single top-level element into one row', () => {
    const xml = `<user><id>1</id><name>Alice</name></user>`;
    const parser = new XMLParser();
    const parsed = parser.parse(xml);
    const rows = normalizeRows(parsed.user);

    expect(rows).toEqual([{ id: 1, name: 'Alice' }]);
  });
});
