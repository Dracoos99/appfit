import { adaptiveTdee, addDaysTo, ADAPTIVE, type AdaptiveResult } from '@/calc/adaptive';
import type { LocalDate } from '@/calc/types';
import { completeDatesBetween, entriesBetween, type DiaryEntry } from '@/db/diary-repository';
import {
  getCurrentGoal,
  getLatestWeight,
  getProfile,
  listWeights,
  type Goal,
  type Profile,
  type UserDb,
  type WeightEntry,
} from '@/db/user-repository';
import { buildGoal, configFromGoal, type BuiltGoal } from '@/features/profile/goal-builder';

import { energyByDay } from './adherence';
import { weightTrend } from './weight-trend';

// When and what the app proposes with the adaptive expenditure (docs/03 §10, phase 7). The
// person accepts or rejects it; the goal never changes on its own. A proposal comes at most
// once a week: a week after the current goal started, or after the last rejection.

export const PROPOSAL_INTERVAL_DAYS = 7;

export type ProposalInput = {
  today: LocalDate;
  goal: Goal;
  profile: Profile;
  latestWeightKg: number;
  weighings: readonly WeightEntry[];
  /** The entries of the window (and a little before), not deleted. */
  entries: readonly DiaryEntry[];
  completeDates: readonly LocalDate[];
  rejectedOn: LocalDate | null;
};

type Estimate<S extends AdaptiveResult['status']> = Extract<AdaptiveResult, { status: S }>;

export type Proposal =
  | { status: 'waiting'; until: LocalDate }
  | { status: 'insufficient'; estimate: Estimate<'insufficient'> }
  /** The engine refuses the goal over this expenditure (a safety rule). */
  | { status: 'blocked'; estimate: Estimate<'ok'> }
  /** The new target rounds to the current one: nothing to propose. */
  | { status: 'unchanged'; estimate: Estimate<'ok'> }
  | {
      status: 'proposal';
      estimate: Estimate<'ok'>;
      built: Extract<BuiltGoal, { status: 'ok' }>;
      currentTargetKcal: number;
    };

/** Reads from user.db what adaptiveProposal needs. Call it only once the onboarding is done. */
export function proposalInputFrom(
  db: UserDb,
  today: LocalDate,
  rejectedOn: LocalDate | null,
): ProposalInput {
  const goal = getCurrentGoal(db);
  const profile = getProfile(db);
  const latest = getLatestWeight(db);
  if (!goal || !profile || !latest) throw new Error('A profile, a goal and a weight are needed');
  // The window ends yesterday and reaches 28 elapsed days back; one more day of margin.
  const from = addDaysTo(today, -(ADAPTIVE.windowDays + 2));
  const to = addDaysTo(today, -1);
  return {
    today,
    goal,
    profile,
    latestWeightKg: latest.weightKg,
    weighings: listWeights(db),
    entries: entriesBetween(db, from, to),
    completeDates: completeDatesBetween(db, from, to),
    rejectedOn,
  };
}

export function adaptiveProposal(input: ProposalInput): Proposal {
  const since = [input.goal.startDate, input.rejectedOn]
    .filter((date): date is LocalDate => date !== null)
    .sort()
    .pop() as LocalDate;
  const until = addDaysTo(since, PROPOSAL_INTERVAL_DAYS);
  if (until > input.today) return { status: 'waiting', until };

  const yesterday = addDaysTo(input.today, -1);
  const trend = weightTrend(
    input.weighings.filter((w) => w.date <= yesterday),
    yesterday,
  ).map((point) => ({ date: point.date, trendKg: point.trendKg }));
  const energy = energyByDay(input.entries);
  const complete = new Set(input.completeDates);
  const days = [...new Set([...energy.keys(), ...complete])].map((date) => ({
    date,
    complete: complete.has(date),
    energy: energy.get(date) ?? { value: null, partial: false },
  }));

  const estimate = adaptiveTdee({
    today: input.today,
    previousTdee: input.goal.tdee,
    trend,
    weighingDates: input.weighings.map((w) => w.date),
    days,
  });
  if (estimate.status === 'insufficient') return { status: 'insufficient', estimate };

  const config = configFromGoal(input.goal);
  const built = buildGoal(
    {
      sex: input.profile.sex,
      birthDate: input.profile.birthDate,
      heightCm: input.profile.heightCm,
      weightKg: input.latestWeightKg,
      bodyFatPct: input.profile.bodyFatPct,
      activityLevel: input.profile.activityLevel,
    },
    config.goal,
    config.macros,
    input.today,
    { tdee: estimate.newTdee },
  );
  if (built.status !== 'ok') return { status: 'blocked', estimate };
  if (Math.round(built.data.targetKcal) === Math.round(input.goal.targetKcal)) {
    return { status: 'unchanged', estimate };
  }
  return { status: 'proposal', estimate, built, currentTargetKcal: input.goal.targetKcal };
}
