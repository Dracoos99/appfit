import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { userDb } from '@/db/user-db';
import { goalsQuery, latestWeightQuery, profileQuery } from '@/db/user-repository';

/** Profile, latest weight and goals of user.db; re-renders when any of them changes. */
export function useUserData() {
  const profiles = useLiveQuery(profileQuery(userDb));
  const weights = useLiveQuery(latestWeightQuery(userDb));
  const goals = useLiveQuery(goalsQuery(userDb));
  return {
    loaded: profiles.updatedAt !== undefined && goals.updatedAt !== undefined,
    profile: profiles.data[0],
    weight: weights.data[0],
    goal: goals.data[0],
    previousGoalCount: Math.max(goals.data.length - 1, 0),
  };
}
