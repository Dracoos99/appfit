/**
 * Sliding window limiter. Open Food Facts allows 15 product reads per minute per
 * user (docs/02 §4); going over gets a 503 and can get the IP banned.
 */
export function createRateLimiter(options: { max: number; windowMs: number; now?: () => number }) {
  const now = options.now ?? Date.now;
  const calls: number[] = [];

  const drop = () => {
    while (calls.length > 0 && now() - calls[0] >= options.windowMs) calls.shift();
  };

  return {
    /** Records a call if there is room; false means "wait". */
    tryTake(): boolean {
      drop();
      if (calls.length >= options.max) return false;
      calls.push(now());
      return true;
    },
    /** Milliseconds until a call fits again; 0 if it fits now. */
    waitMs(): number {
      drop();
      return calls.length < options.max ? 0 : calls[0] + options.windowMs - now();
    },
  };
}
