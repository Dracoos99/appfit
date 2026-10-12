import { APP_VERSION } from '@/features/settings/app-version';

import { createOffClient } from './off-api';
import { createRateLimiter } from './rate-limit';

/**
 * The User-Agent Open Food Facts asks for: "AppName/Version (e-mail)" (decision F4-2). The
 * owner accepted that the address goes inside the APK; it is sent to no other service, and
 * tests use an example address.
 */
export const OFF_USER_AGENT = `AppFit/${APP_VERSION} (jose.montoya.delpozo@gmail.com)`;

/** One client for the whole app, so every screen shares the limit of 15 reads per minute. */
export const offClient = createOffClient({
  // Expo's global fetch keeps a User-Agent set by the app.
  fetch: (url, init) => fetch(url, init),
  userAgent: OFF_USER_AGENT,
  limiter: createRateLimiter({ max: 15, windowMs: 60_000 }),
});
