// Bring in a list, take it out (#1485). Pure, no IO.
//
// Reads a CSV from a spreadsheet, Google Contacts or a LinkedIn connections
// export, finds the columns it knows, and writes the CRM back out as CSV.

import { normalizeEmail, normalizeName, normalizePhone } from '@/lib/person-identity';

export const IMPORT_ROWS_MAX = 3000;

/** RFC 4180-ish: quotes, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const input = text.replace(/^﻿/, '');
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((value) => value.trim()));
}

type Field = 'name' | 'first' | 'last' | 'email' | 'phone' | 'company' | 'position' | 'city';

const HEADERS: Record<Field, string[]> = {
  name: ['name', 'full name', 'contact name', 'display name'],
  first: ['first name', 'given name', 'firstname'],
  last: ['last name', 'family name', 'surname', 'lastname'],
  email: ['email', 'email address', 'e-mail', 'e-mail 1 - value', 'e-mail address', 'work email'],
  phone: ['phone', 'phone number', 'mobile', 'phone 1 - value', 'mobile phone', 'whatsapp'],
  company: ['company', 'organization', 'organisation', 'organization 1 - name', 'organization name', 'label'],
  position: ['position', 'title', 'job title', 'role', 'organization 1 - title'],
  city: ['city', 'location', 'address 1 - city'],
};

export type ColumnMap = Partial<Record<Field, number>>;

function mapHeader(header: string[]): ColumnMap {
  const map: ColumnMap = {};
  header.forEach((raw, index) => {
    const key = raw.trim().toLowerCase();
    for (const field of Object.keys(HEADERS) as Field[]) {
      if (map[field] === undefined && HEADERS[field].includes(key)) map[field] = index;
    }
  });
  return map;
}

export type ImportRow = {
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  position: string | null;
  city: string | null;
};

export type ImportReading = {
  /** Header text → what it became, for "Columns it matched". */
  matched: Array<{ column: string; becomes: string }>;
  rows: ImportRow[];
  skippedNoName: number;
  truncated: boolean;
};

const BECOMES: Record<Field, string> = {
  name: 'Name',
  first: 'Name',
  last: 'Name',
  email: 'Email',
  phone: 'Phone',
  company: 'Company',
  position: 'Saved as a note',
  city: 'City',
};

/** Null when no row in the first 10 looks like a header with a name column. */
export function readImport(text: string): ImportReading | null {
  const all = parseCsv(text);
  // LinkedIn puts a few lines of notes above the header.
  const headerIndex = all.slice(0, 10).findIndex((row) => {
    const map = mapHeader(row);
    return map.name !== undefined || map.first !== undefined;
  });
  if (headerIndex < 0) return null;
  const header = all[headerIndex];
  const map = mapHeader(header);
  const cell = (row: string[], field: Field) => {
    const index = map[field];
    return index === undefined ? '' : (row[index] || '').trim();
  };

  const body = all.slice(headerIndex + 1);
  const rows: ImportRow[] = [];
  let skippedNoName = 0;
  for (const row of body.slice(0, IMPORT_ROWS_MAX)) {
    const name = (cell(row, 'name') || [cell(row, 'first'), cell(row, 'last')].filter(Boolean).join(' ')).replace(/\s+/g, ' ').slice(0, 160);
    if (!name) {
      skippedNoName += 1;
      continue;
    }
    rows.push({
      name,
      email: normalizeEmail(cell(row, 'email')),
      phone: normalizePhone(cell(row, 'phone')),
      company: cell(row, 'company').slice(0, 160) || null,
      position: cell(row, 'position').slice(0, 160) || null,
      city: cell(row, 'city').slice(0, 80) || null,
    });
  }

  const matched: ImportReading['matched'] = [];
  if (map.first !== undefined && map.last !== undefined && map.name === undefined) {
    matched.push({ column: `${header[map.first]} + ${header[map.last]}`, becomes: 'Name' });
  }
  for (const field of Object.keys(map) as Field[]) {
    if ((field === 'first' || field === 'last') && map.name === undefined && map.first !== undefined && map.last !== undefined) continue;
    matched.push({ column: header[map[field] as number], becomes: BECOMES[field] });
  }
  return { matched, rows, skippedNoName, truncated: body.length > IMPORT_ROWS_MAX };
}

/** Which rows add to someone already in the CRM (same email or phone), and which are new. */
export function splitImport(
  rows: ImportRow[],
  people: Array<{ id: string; email: string | null; phone: string | null }>
): { fresh: ImportRow[]; existing: Array<{ row: ImportRow; personId: string }> } {
  const byEmail = new Map(people.filter((p) => p.email).map((p) => [p.email as string, p.id]));
  const byPhone = new Map(people.filter((p) => p.phone).map((p) => [p.phone as string, p.id]));
  const fresh: ImportRow[] = [];
  const existing: Array<{ row: ImportRow; personId: string }> = [];
  const seenInFile = new Set<string>();
  for (const row of rows) {
    const personId = (row.email && byEmail.get(row.email)) || (row.phone && byPhone.get(row.phone)) || null;
    if (personId) {
      existing.push({ row, personId });
      continue;
    }
    // The same person twice in one file comes in once.
    const fileKey = row.email || row.phone || `name:${normalizeName(row.name)}:${normalizeName(row.company || '')}`;
    if (seenInFile.has(fileKey)) continue;
    seenInFile.add(fileKey);
    fresh.push(row);
  }
  return { fresh, existing };
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  // A leading = + - @ would run as a formula in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
