import type { i18n as I18n } from 'i18next';
import PolyfillPluralRules from 'intl-pluralrules/plural-rules';

// Loads a fresh i18next instance, so plural rules are resolved again with whatever
// Intl.PluralRules is in place at that moment.
function loadI18n(): I18n {
  let instance: I18n | undefined;
  jest.isolateModules(() => {
    instance = jest.requireActual<{ default: I18n }>('./index').default;
  });
  if (!instance) {
    throw new Error('i18n did not load');
  }
  return instance;
}

const mutableIntl = Intl as { PluralRules: unknown };
const NativePluralRules = Intl.PluralRules;

afterEach(() => {
  mutableIntl.PluralRules = NativePluralRules;
});

describe('entry count plurals', () => {
  it('uses the polyfill as on the phone, where Hermes has no Intl.PluralRules', () => {
    mutableIntl.PluralRules = PolyfillPluralRules;
    const i18n = loadI18n();

    expect(i18n.t('copy.entries', { count: 1 })).toBe('1 registro');
    expect(i18n.t('copy.entries', { count: 5 })).toBe('5 registros');
    // intl-pluralrules 2.0.1 adds thousands separators before applying the CLDR rule,
    // so exact millions fall to "other" instead of "many".
    expect(i18n.t('copy.entries', { count: 1_000_000 })).toBe('1,000,000 registros');
  });

  it('uses "many" for exact millions with the full CLDR rules of Node', () => {
    const i18n = loadI18n();

    expect(i18n.t('copy.entries', { count: 1 })).toBe('1 registro');
    expect(i18n.t('copy.entries', { count: 5 })).toBe('5 registros');
    expect(i18n.t('copy.entries', { count: 1_000_000 })).toBe('1,000,000 de registros');
  });
});
