import type { OffProduct } from '@/features/scanner/off-normalize';

import {
  cachedProductItems,
  combineResults,
  foldText,
  matchesQuery,
  type SearchItem,
} from './search';

function item(
  origin: SearchItem['origin'],
  foodKey: string,
  name: string,
  brand: string | null = null,
): SearchItem {
  return {
    origin,
    foodKey,
    name,
    brand,
    groupCode: null,
    quality: 'table',
    basis: '100g',
    energyKcal: 100,
  };
}

describe('foldText', () => {
  it('removes accents and case like the FTS5 index (ñ counts as n)', () => {
    expect(foldText('Ají Amarillo')).toBe('aji amarillo');
    expect(foldText('Piña')).toBe('pina');
  });
});

describe('matchesQuery', () => {
  it('needs every word to start a word of the name or the brand', () => {
    expect(matchesQuery(['Plátano de seda'], 'plat')).toBe(true);
    expect(matchesQuery(['Plátano de seda'], 'PLATANO SED')).toBe(true);
    expect(matchesQuery(['Galleta de soda', 'Field'], 'field gall')).toBe(true);
    expect(matchesQuery(['Plátano de seda'], 'tano')).toBe(false); // not a prefix
    expect(matchesQuery(['Plátano de seda'], 'platano bellaco')).toBe(false);
  });

  it('matches nothing for an empty query', () => {
    expect(matchesQuery(['Pan'], '  ')).toBe(false);
  });
});

describe('combineResults', () => {
  const custom = [item('custom', 'c1', 'Pan de mi panadería'), item('custom', 'c2', 'Queque')];
  const history = [item('catalog', 'tpca:A1', 'Pan francés'), item('catalog', 'tpca:C55', 'Palta')];
  const catalog = [
    item('catalog', 'tpca:A2', 'Pan integral'),
    item('catalog', 'tpca:A1', 'Pan francés'),
  ];
  const off = [item('off', '7750000000001', 'Pan de molde', 'Bimbo')];

  it('orders own foods, recent and frequent, catalog and Open Food Facts, without repeats', () => {
    const sections = combineResults({ custom, history, catalog, off }, 'pan');

    expect(sections.map((s) => [s.section, s.items.map((i) => i.foodKey)])).toEqual([
      ['custom', ['c1']],
      ['history', ['tpca:A1']],
      ['catalog', ['tpca:A2']],
      ['off', ['7750000000001']],
    ]);
  });

  it('promotes a recent food that the index matched through an alias', () => {
    // "aguacate" is an alias of Palta in catalog.db, not part of its name.
    const sections = combineResults(
      { custom: [], history, catalog: [item('catalog', 'tpca:C55', 'Palta')], off: [] },
      'aguacate',
    );

    expect(sections).toEqual([{ section: 'history', items: [history[1]] }]);
  });

  it('leaves out empty sections', () => {
    expect(combineResults({ custom, history: [], catalog: [], off: [] }, 'zzz')).toEqual([]);
  });
});

describe('cachedProductItems', () => {
  const cached = (
    barcode: string,
    name: string | null,
    brand: string | null = null,
  ): OffProduct => ({
    barcode,
    name,
    brand,
    basis: '100ml',
    needsPreparation: false,
    values: {
      energyKcal: 42,
      proteinG: null,
      fatG: null,
      carbsTotalG: null,
      carbsAvailG: null,
      fiberG: null,
      sugarsG: null,
      satFatG: null,
      sodiumMg: null,
    },
  });

  it('adds the products found through the API that match the text, after off.db', () => {
    const fromOffDb = [item('off', '7750000000001', 'Gaseosa amarilla')];
    const products = [
      cached('7750000000002', 'Gaseosa negra', 'Marca'),
      cached('7750000000001', 'Gaseosa amarilla'), // already in off.db
      cached('7750000000003', 'Galleta'),
      cached('7750000000004', null), // without a name: only by code
    ];

    expect(cachedProductItems(products, 'gaseosa', fromOffDb)).toEqual([
      ...fromOffDb,
      {
        origin: 'off',
        foodKey: '7750000000002',
        name: 'Gaseosa negra',
        brand: 'Marca',
        groupCode: null,
        quality: 'label',
        basis: '100ml',
        energyKcal: 42,
      },
    ]);
    expect(cachedProductItems(products, 'marca', [])).toHaveLength(1);
  });
});
