import { weightFormSchema } from './weight-form';

const schema = weightFormSchema('2026-10-12');
const errorsOf = (input: { date: string; weightKg: string }) => {
  const result = schema.safeParse(input);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe('weightFormSchema', () => {
  it('reads the weight with a comma or a point', () => {
    expect(schema.parse({ date: '2026-10-12', weightKg: '79,5' })).toEqual({
      date: '2026-10-12',
      weightKg: 79.5,
    });
  });

  it('keeps the weight between 30 and 300 kg', () => {
    expect(errorsOf({ date: '2026-10-12', weightKg: '29.9' })).toEqual({
      weightKg: 'profileForm.errors.weight',
    });
    expect(errorsOf({ date: '2026-10-12', weightKg: '' })).toEqual({
      weightKg: 'profileForm.errors.weight',
    });
    expect(errorsOf({ date: '2026-10-12', weightKg: '300' })).toEqual({});
  });

  it('does not accept a day after today', () => {
    expect(errorsOf({ date: '2026-10-13', weightKg: '80' })).toEqual({
      date: 'weight.futureError',
    });
    expect(errorsOf({ date: '2026-10-01', weightKg: '80' })).toEqual({});
  });
});
