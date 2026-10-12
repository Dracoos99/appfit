import { quickEntrySchema, type QuickEntryForm } from './quick-entry-form';

const form = (overrides: Partial<QuickEntryForm>): QuickEntryForm => ({
  name: '',
  energyKcal: '',
  proteinG: '',
  fatG: '',
  carbsTotalG: '',
  ...overrides,
});

const errorsOf = (input: QuickEntryForm) => {
  const result = quickEntrySchema.safeParse(input);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe('quickEntrySchema', () => {
  it('needs only the kcal; the macros left empty are «sin dato», not zero', () => {
    expect(quickEntrySchema.parse(form({ energyKcal: '350' }))).toEqual({
      name: null,
      energyKcal: 350,
      proteinG: null,
      fatG: null,
      carbsTotalG: null,
    });
  });

  it('reads comma or point and keeps a typed zero as zero', () => {
    expect(
      quickEntrySchema.parse(
        form({
          name: ' Postre ',
          energyKcal: '420,5',
          proteinG: '6.2',
          fatG: '0',
          carbsTotalG: '55',
        }),
      ),
    ).toEqual({ name: 'Postre', energyKcal: 420.5, proteinG: 6.2, fatG: 0, carbsTotalG: 55 });
  });

  it('asks for the kcal when they are missing or not above zero', () => {
    expect(errorsOf(form({}))).toEqual({ energyKcal: 'quickEntry.kcalError' });
    expect(errorsOf(form({ energyKcal: '0' }))).toEqual({ energyKcal: 'quickEntry.kcalError' });
  });

  it('rejects a macro that is not a number', () => {
    expect(errorsOf(form({ energyKcal: '200', proteinG: 'diez' }))).toEqual({
      proteinG: 'quickEntry.numberError',
    });
  });
});
