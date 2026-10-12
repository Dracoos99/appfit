import { Redirect } from 'expo-router';

import { userDb } from '@/db/user-db';
import { getProfile } from '@/db/user-repository';

/** First run goes to the onboarding; afterwards, to the diary. */
export default function IndexScreen() {
  // The root layout renders routes only after the migrations, so the read is safe.
  return <Redirect href={getProfile(userDb) ? '/today' : '/onboarding'} />;
}
