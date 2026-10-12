import type { LocalDate } from '@/calc/types';

/**
 * The goal a day is compared with: the newest one that had started by then. A day logged
 * before the first goal uses that first goal, the only reference there is.
 * `goals` comes newest first, as goalsQuery returns it.
 */
export function goalForDay<G extends { startDate: LocalDate }>(
  goals: readonly G[],
  date: LocalDate,
): G | undefined {
  return goals.find((goal) => goal.startDate <= date) ?? goals[goals.length - 1];
}
