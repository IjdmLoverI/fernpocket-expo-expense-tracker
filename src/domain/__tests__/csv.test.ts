import { escapeCell, parseCsv, toCsv, transactionsToCsv, type ExportRow } from '../csv';

describe('escapeCell', () => {
  it('leaves simple values untouched', () => {
    expect(escapeCell('Groceries')).toBe('Groceries');
    expect(escapeCell(42)).toBe('42');
    expect(escapeCell(null)).toBe('');
    expect(escapeCell(undefined)).toBe('');
  });

  it('quotes delimiters, quotes, line breaks and edge spaces', () => {
    expect(escapeCell('Coffee, cake')).toBe('"Coffee, cake"');
    expect(escapeCell('The "good" one')).toBe('"The ""good"" one"');
    expect(escapeCell('line 1\nline 2')).toBe('"line 1\nline 2"');
    expect(escapeCell(' padded ')).toBe('" padded "');
    expect(escapeCell('a;b', ';')).toBe('"a;b"');
  });

  it('defuses spreadsheet formulas but keeps negative numbers numeric', () => {
    expect(escapeCell('=HYPERLINK("http://example.test")')).toBe('"\'=HYPERLINK(""http://example.test"")"');
    expect(escapeCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeCell('+380 44 000')).toBe("'+380 44 000");
    expect(escapeCell('-12.50')).toBe('-12.50');
    expect(escapeCell('+3')).toBe('+3');
  });
});

describe('toCsv / parseCsv', () => {
  it('writes CRLF lines with an optional BOM and reads them back', () => {
    const csv = toCsv(['Name', 'Note'], [['Кава', 'з молоком, без цукру'], ['Tea', 'say "hi"\nbye']], { bom: true });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(parseCsv(csv)).toEqual([
      ['Name', 'Note'],
      ['Кава', 'з молоком, без цукру'],
      ['Tea', 'say "hi"\nbye'],
    ]);
  });

  it('supports other delimiters', () => {
    expect(toCsv(['a', 'b'], [['1,5', '2']], { delimiter: ';' })).toBe('a;b\r\n1,5;2\r\n');
  });
});

describe('transactionsToCsv', () => {
  const rows: ExportRow[] = [
    { occurredOn: '2026-11-01', kind: 'income', amountMinor: 5_200_000, currency: 'UAH', category: 'Зарплата', wallet: 'Main card', merchant: null, note: '' },
    { occurredOn: '2026-11-03', kind: 'expense', amountMinor: 35_228, currency: 'UAH', category: 'Groceries', wallet: 'Main card', merchant: 'Greenhill Market', note: 'Bread, milk' },
    { occurredOn: '2026-11-04', kind: 'expense', amountMinor: 1_500, currency: 'JPY', category: null, wallet: 'Travel', merchant: null, note: '=cmd' },
  ];

  it('exports signed decimal amounts in each currency exponent', () => {
    const parsed = parseCsv(transactionsToCsv(rows));
    expect(parsed[0]).toEqual(['Date', 'Type', 'Amount', 'Currency', 'Category', 'Wallet', 'Merchant', 'Note']);
    expect(parsed[1]).toEqual(['2026-11-01', 'income', '52000.00', 'UAH', 'Зарплата', 'Main card', '', '']);
    expect(parsed[2]).toEqual(['2026-11-03', 'expense', '-352.28', 'UAH', 'Groceries', 'Main card', 'Greenhill Market', 'Bread, milk']);
    expect(parsed[3]).toEqual(['2026-11-04', 'expense', '-1500', 'JPY', '', 'Travel', '', "'=cmd"]);
  });
});
