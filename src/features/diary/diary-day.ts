import { create } from 'zustand';

import type { LocalDate } from '@/calc/types';
import { localDate } from '@/db/time';

type DiaryDayState = {
  /** The day shown in "Hoy"; kept while the person goes to search and back. */
  date: LocalDate;
  setDate: (date: LocalDate) => void;
};

export const useDiaryDay = create<DiaryDayState>((set) => ({
  date: localDate(new Date()),
  setDate: (date) => set({ date }),
}));
