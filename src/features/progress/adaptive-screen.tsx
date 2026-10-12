import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { useUndo } from '@/components/undo-bar';
import { localDate } from '@/db/time';
import { appEnv, userDb } from '@/db/user-db';
import {
  addGoal,
  goalsQuery,
  removeGoal,
  setSetting,
  settingQuery,
  settingValue,
} from '@/db/user-repository';
import { formatKcal } from '@/i18n/format';

import { AdaptiveExplanation } from './adaptive-parts';
import { adaptiveProposal, proposalInputFrom } from './adaptive-proposal';

/**
 * "Gasto adaptativo": the estimate with each step explained and, when it is due, the new
 * goal to accept or reject. The goal never changes without the person's yes.
 */
export function AdaptiveScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const showUndo = useUndo((state) => state.show);
  // Watched so the screen follows a goal accepted or a proposal rejected.
  const goals = useLiveQuery(goalsQuery(userDb));
  const rejected = useLiveQuery(settingQuery(userDb, 'adaptive_rejected_on'));
  if (goals.updatedAt === undefined || goals.data.length === 0) return null;

  const today = localDate(new Date());
  const rejectedOn = settingValue('adaptive_rejected_on', rejected.data[0]);
  const proposal = adaptiveProposal(proposalInputFrom(userDb, today, rejectedOn));

  function accept() {
    if (proposal.status !== 'proposal') return;
    const id = addGoal(userDb, appEnv, proposal.built.data);
    showUndo(t('adaptive.accepted', { kcal: formatKcal(proposal.built.data.targetKcal) }), () =>
      removeGoal(userDb, appEnv, id),
    );
    router.back();
  }

  function reject() {
    const before = rejectedOn;
    setSetting(userDb, appEnv, 'adaptive_rejected_on', today);
    showUndo(t('adaptive.rejected'), () =>
      setSetting(userDb, appEnv, 'adaptive_rejected_on', before),
    );
    router.back();
  }

  return (
    <Screen
      withBackHeader
      title={t('adaptive.title')}
      titleSize="display"
      subtitle={t('adaptive.subtitle')}
      footer={
        proposal.status === 'proposal' ? (
          <>
            <Button label={t('adaptive.accept')} onPress={accept} />
            <Button variant="secondary" label={t('adaptive.reject')} onPress={reject} />
          </>
        ) : undefined
      }
    >
      <AdaptiveExplanation proposal={proposal} />
    </Screen>
  );
}
