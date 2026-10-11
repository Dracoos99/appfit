import 'i18next';

import type esPE from './es-PE.json';

// Types every t() key, so tsc rejects a key that is not in es-PE.json.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: typeof esPE;
    };
  }
}
