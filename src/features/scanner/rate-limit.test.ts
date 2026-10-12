import { createRateLimiter } from './rate-limit';

describe('createRateLimiter', () => {
  it('allows 15 calls in a minute and refuses the 16th', () => {
    let now = 0;
    const limiter = createRateLimiter({ max: 15, windowMs: 60_000, now: () => now });

    for (let i = 0; i < 15; i++) {
      expect(limiter.tryTake()).toBe(true);
      now += 1000;
    }
    expect(limiter.tryTake()).toBe(false);
  });

  it('frees a slot when the oldest call leaves the window', () => {
    let now = 0;
    const limiter = createRateLimiter({ max: 2, windowMs: 60_000, now: () => now });

    expect(limiter.tryTake()).toBe(true); // t = 0
    now = 10_000;
    expect(limiter.tryTake()).toBe(true); // t = 10 s
    expect(limiter.tryTake()).toBe(false);
    now = 60_000; // the call at t = 0 is a minute old
    expect(limiter.tryTake()).toBe(true);
    expect(limiter.tryTake()).toBe(false);
  });

  it('says how long to wait for the next slot', () => {
    let now = 0;
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000, now: () => now });

    limiter.tryTake();
    now = 45_000;
    expect(limiter.waitMs()).toBe(15_000);
  });
});
