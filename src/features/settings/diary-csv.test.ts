import type { DiaryEntry } from '@/db/diary-repository';

import { CSV_COLUMNS, diaryCsv, type CsvLabels } from './diary-csv';

const labels: CsvLabels = {
  headers: Object.fromEntries(CSV_COLUMNS.map((c) => [c, c])) as CsvLabels['headers'],
  meal: (meal) =>
    ({ breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena', snacks: 'Snacks' })[meal],
  origin: (origin) => origin.toUpperCase(),
};

const entry = (overrides: Partial<DiaryEntry>): DiaryEntry => ({
  id: 'x',
  createdAt: '2026-10-11T15:00:00.000Z',
  updatedAt: '2026-10-11T15:00:00.000Z',
  deletedAt: null,
  date: '2026-10-11',
  meal: 'lunch',
  origin: 'catalog',
  foodKey: 'tpca:SS155',
  name: 'Lomo saltado con arroz',
  brand: null,
  groupCode: 'SS',
  quality: 'menu_estimate',
  basis: '100g',
  amount: 350,
  energyKcal: 161,
  proteinG: 8.2,
  fatG: 6.1,
  carbsTotalG: 18.4,
  carbsAvailG: null,
  fiberG: 1.3,
  sugarsG: null,
  satFatG: null,
  sodiumMg: 310,
  ...overrides,
});

const rows = (csv: string) => csv.replace(/^﻿/, '').split('\r\n');

describe('diaryCsv', () => {
  it('starts with a BOM for Excel and a header row, with CRLF lines', () => {
    const csv = diaryCsv([], labels);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(rows(csv)).toEqual([CSV_COLUMNS.join(','), '']);
  });

  it('writes one row per entry with the values of the entry, NULL as an empty cell', () => {
    const [, row] = rows(diaryCsv([entry({})], labels));
    expect(row).toBe(
      '2026-10-11,Almuerzo,Lomo saltado con arroz,,CATALOG,350,g,563.5,28.7,21.35,64.4,,4.55,,,1085',
    );
  });

  it('keeps a decimal point and drops float noise', () => {
    const [, row] = rows(diaryCsv([entry({ amount: 33.3, energyKcal: 0.1 })], labels));
    expect(row.split(',')[7]).toBe('0.0333');
  });

  it('writes ml for beverages and nothing for a quick entry', () => {
    const csv = diaryCsv(
      [
        entry({ origin: 'off', basis: '100ml', amount: 500, name: 'Inca Kola', brand: 'Marca' }),
        entry({ origin: 'quick', basis: 'entry', amount: null, energyKcal: 300, proteinG: null }),
      ],
      labels,
    );
    const [, beverage, quick] = rows(csv);
    expect(beverage.split(',').slice(3, 7)).toEqual(['Marca', 'OFF', '500', 'ml']);
    expect(quick.split(',').slice(5, 9)).toEqual(['', '', '300', '']);
  });

  it('quotes fields as RFC 4180 says', () => {
    const [, row] = rows(diaryCsv([entry({ name: 'Pan "francés", tostado\nfino' })], labels));
    expect(row).toContain('"Pan ""francés"", tostado\nfino"');
  });

  it('orders by date, meal and time, and leaves out deleted entries', () => {
    const csv = diaryCsv(
      [
        entry({ name: 'C', date: '2026-10-12', meal: 'breakfast' }),
        entry({ name: 'B', meal: 'dinner' }),
        entry({ name: 'A2', meal: 'breakfast', createdAt: '2026-10-11T16:00:00.000Z' }),
        entry({ name: 'A1', meal: 'breakfast', createdAt: '2026-10-11T08:00:00.000Z' }),
        entry({ name: 'Borrado', deletedAt: '2026-10-11T17:00:00.000Z' }),
      ],
      labels,
    );
    expect(
      rows(csv)
        .slice(1, -1)
        .map((r) => r.split(',')[2]),
    ).toEqual(['A1', 'A2', 'B', 'C']);
  });
});
