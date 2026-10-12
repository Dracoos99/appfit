import {
  makePersonalDataSchema,
  parseDecimal,
  toBirthDate,
  type PersonalDataForm,
} from './profile-form';

describe('parseDecimal', () => {
  it.each([
    ['79,5', 79.5],
    ['79.5', 79.5],
    [' 80 ', 80],
    ['0,25', 0.25],
  ])('reads %p with comma or point as %p', (text, expected) => {
    expect(parseDecimal(text)).toBe(expected);
  });

  it.each(['', 'abc', '79,5,1', '1.234,5', '-3', '7 9'])('rejects %p', (text) => {
    expect(parseDecimal(text)).toBeNull();
  });
});

describe('toBirthDate', () => {
  it('builds a local date from day, month and year', () => {
    expect(toBirthDate('5', '3', '1996')).toBe('1996-03-05');
  });

  it('rejects dates that do not exist', () => {
    expect(toBirthDate('30', '2', '1996')).toBeNull();
    expect(toBirthDate('', '2', '1996')).toBeNull();
  });
});

describe('personal data schema', () => {
  const schema = makePersonalDataSchema('2026-10-11');
  const valid: PersonalDataForm = {
    sex: 'female',
    birthDay: '14',
    birthMonth: '3',
    birthYear: '1996',
    heightCm: '165',
    weightKg: '62,5',
    bodyFatPct: '',
  };

  function errors(form: PersonalDataForm) {
    const result = schema.safeParse(form);
    return result.success
      ? {}
      : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
  }

  it('turns the form into a profile and a weight', () => {
    expect(schema.parse(valid)).toEqual({
      sex: 'female',
      birthDate: '1996-03-14',
      heightCm: 165,
      weightKg: 62.5,
      bodyFatPct: null,
    });
  });

  it('accepts the body fat with a comma', () => {
    expect(schema.parse({ ...valid, bodyFatPct: '22,5' }).bodyFatPct).toBe(22.5);
  });

  it('rejects people under 18', () => {
    expect(errors({ ...valid, birthDay: '12', birthMonth: '10', birthYear: '2008' })).toEqual({
      birthDay: 'profileForm.errors.under18',
    });
  });

  it('accepts someone who turns 18 today', () => {
    expect(
      schema.safeParse({ ...valid, birthDay: '11', birthMonth: '10', birthYear: '2008' }).success,
    ).toBe(true);
  });

  it.each([
    [{ heightCm: '119' }, 'heightCm', 'profileForm.errors.height'],
    [{ heightCm: '231' }, 'heightCm', 'profileForm.errors.height'],
    [{ heightCm: 'alto' }, 'heightCm', 'profileForm.errors.height'],
    [{ weightKg: '29,9' }, 'weightKg', 'profileForm.errors.weight'],
    [{ weightKg: '300,1' }, 'weightKg', 'profileForm.errors.weight'],
    [{ bodyFatPct: '2' }, 'bodyFatPct', 'profileForm.errors.bodyFat'],
    [{ bodyFatPct: '61' }, 'bodyFatPct', 'profileForm.errors.bodyFat'],
    [{ birthDay: '31', birthMonth: '2' }, 'birthDay', 'profileForm.errors.birthDate'],
  ] as const)('rejects %o', (change, field, message) => {
    expect(errors({ ...valid, ...change })).toEqual({ [field]: message });
  });
});
