import type { ConfigContext, ExpoConfig } from 'expo/config';

// Static settings live in app.json; this file only changes what differs per variant.
// APP_VARIANT comes from eas.json (build profiles) and from the npm scripts (cross-env).
const IS_DEV = process.env.APP_VARIANT === 'development';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? 'AppFit Dev' : 'AppFit',
  slug: config.slug ?? 'appfit',
  scheme: IS_DEV ? 'appfit-dev' : 'appfit',
  android: {
    ...config.android,
    package: IS_DEV ? 'com.jeijei.appfit.dev' : 'com.jeijei.appfit',
  },
});
