import { describe, expect, it } from 'vitest';
import { parseCsv, readImport, splitImport, toCsv } from './csv';

describe('parseCsv', () => {
  it('handles quotes, doubled quotes and newlines in a cell', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi""\nthere"\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ]);
  });
});

describe('readImport', () => {
  it('reads a LinkedIn export with notes above the header', () => {
    const text = [
      'Notes:',
      '"When exporting your connection data, you may notice..."',
      '',
      'First Name,Last Name,URL,Email Address,Company,Position,Connected On',
      'Seyi,Martins,https://x,seyi@northside.ng,Northside Music,Manager,01 Dec 2026',
      ',,https://y,,,,',
      'Ada,Nwosu,https://z,,Kora Sound,Founder,02 Dec 2026',
    ].join('\n');
    const result = readImport(text);
    expect(result?.rows).toHaveLength(2);
    expect(result?.rows[0]).toMatchObject({ name: 'Seyi Martins', email: 'seyi@northside.ng', company: 'Northside Music', position: 'Manager' });
    expect(result?.skippedNoName).toBe(1);
    expect(result?.matched[0]).toEqual({ column: 'First Name + Last Name', becomes: 'Name' });
    expect(result?.matched).toContainEqual({ column: 'Position', becomes: 'Saved as a note' });
  });

  it('returns null when there is no name column', () => {
    expect(readImport('foo,bar\n1,2')).toBeNull();
  });
});

describe('splitImport', () => {
  it('adds to people with the same email or phone and drops repeats in the file', () => {
    const rows = [
      { name: 'Seyi', email: 'seyi@n.ng', phone: null, company: null, position: null, city: null },
      { name: 'Kola', email: null, phone: null, company: 'X', position: null, city: null },
      { name: 'Kola', email: null, phone: null, company: 'X', position: null, city: null },
    ];
    const split = splitImport(rows, [{ id: 'sm', email: 'seyi@n.ng', phone: null }]);
    expect(split.existing).toEqual([{ row: rows[0], personId: 'sm' }]);
    expect(split.fresh).toHaveLength(1);
  });
});

describe('toCsv', () => {
  it('quotes when needed and stops formulas', () => {
    expect(toCsv(['a', 'b'], [['x,y', '=SUM(1)']])).toBe('a,b\r\n"x,y",\'=SUM(1)\r\n');
  });
});
