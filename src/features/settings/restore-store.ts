import { create } from 'zustand';

import type { Backup } from '@/db/backup';

/** The checked backup waits here while /restore asks for confirmation. */
export const usePendingRestore = create<{
  backup: Backup | null;
  set: (backup: Backup | null) => void;
}>((set) => ({
  backup: null,
  set: (backup) => set({ backup }),
}));
