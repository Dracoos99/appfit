import { confidenceKey, isHighVariability, provenanceNote, usdaCompleted } from './food-labels';

describe('confidenceKey', () => {
  it('names where the values come from, by quality in the catalog', () => {
    expect(confidenceKey({ origin: 'catalog', quality: 'table' })).toBe('food.quality_table');
    expect(confidenceKey({ origin: 'catalog', quality: 'menu_estimate' })).toBe(
      'food.quality_menu_estimate',
    );
  });

  it('names the source for products, own foods and quick entries', () => {
    expect(confidenceKey({ origin: 'off', quality: 'label' })).toBe('food.source_off');
    expect(confidenceKey({ origin: 'custom', quality: null })).toBe('food.source_custom');
    expect(confidenceKey({ origin: 'quick', quality: null })).toBe('diary.quickEntry');
  });

  it('has no label for an unknown quality', () => {
    expect(confidenceKey({ origin: 'catalog', quality: 'other' })).toBeNull();
    expect(confidenceKey({ origin: 'catalog', quality: null })).toBeNull();
  });
});

describe('isHighVariability', () => {
  it('flags a dish whose maximum is more than twice its minimum (docs/02 §2)', () => {
    expect(isHighVariability(39, 239)).toBe(true); // choclo con queso
    expect(isHighVariability(82, 99)).toBe(false); // cebiche de pescado
    expect(isHighVariability(50, 100)).toBe(false); // exactly twice is not more
  });

  it('says nothing without a range', () => {
    expect(isHighVariability(null, null)).toBe(false);
  });
});

describe('provenanceNote', () => {
  it('tells which table the INS imputed a food from', () => {
    expect(
      provenanceNote({
        groupCode: 'A',
        provenance: { origin: 'Tabla INCAP 2012', tpca_note: '*' },
      }),
    ).toEqual({ kind: 'imputed', origin: 'Tabla INCAP 2012' });
  });

  it('marks the laboratory dishes of group S as an analysis, not an imputation', () => {
    expect(
      provenanceNote({
        groupCode: 'SS',
        provenance: { origin: 'Información proveniente de análisis químico', tpca_note: '*' },
      }),
    ).toEqual({ kind: 'lab' });
  });

  it('has nothing to say for the strata of a menu estimate or without provenance', () => {
    expect(provenanceNote({ groupCode: 'SE', provenance: { strata: ['A', 'B'] } })).toBeNull();
    expect(provenanceNote({ groupCode: 'A', provenance: null })).toBeNull();
  });
});

describe('usdaCompleted', () => {
  it('lists the nutrients completed from USDA, and none for a plain TPCA food', () => {
    const usda = { source: 'USDA FoodData Central, SR Legacy', fdc_id: 173944 };
    expect(usdaCompleted({ completed: { sugars_g: usda, fiber_g: usda } })).toEqual([
      'fiberG',
      'sugarsG',
    ]);
    expect(usdaCompleted({ tpca_note: '*' })).toEqual([]);
    expect(usdaCompleted(null)).toEqual([]);
  });
});
