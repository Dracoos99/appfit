// Hermes has no Intl.PluralRules. The polyfill must load before i18next resolves a plural.
import 'intl-pluralrules';

import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import esPE from './es-PE.json';

export const defaultNS = 'translation';
export const resources = { 'es-PE': { [defaultNS]: esPE } } as const;

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources,
  lng: 'es-PE',
  fallbackLng: 'es-PE',
  defaultNS,
  // Resources are bundled, so there is nothing to wait for.
  initAsync: false,
  // React already escapes what it renders.
  interpolation: { escapeValue: false },
});

export default i18n;
