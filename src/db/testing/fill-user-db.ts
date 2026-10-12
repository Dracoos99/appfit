import {
  addEntry,
  createCustomFood,
  removeEntry,
  setDayComplete,
  setFavorite,
} from '../diary-repository';
import { saveOffCache } from '../off-cache-repository';
import { addSavedServing, saveRecipe } from '../recipe-repository';
import { addWater, removeWater } from '../water-repository';
import {
  addWeight,
  removeWeight,
  saveOnboarding,
  setSetting,
  type RecordEnv,
  type UserDb,
} from '../user-repository';

const NO_VALUES = {
  energyKcal: null,
  proteinG: null,
  fatG: null,
  carbsTotalG: null,
  carbsAvailG: null,
  fiberG: null,
  sugarsG: null,
  satFatG: null,
  sodiumMg: null,
};

/**
 * At least one row in every table of user.db, through the repositories, including a soft
 * deleted row, NULLs, booleans and decimals. Used by the backup round trip.
 */
export function fillUserDb(db: UserDb, env: RecordEnv): void {
  saveOnboarding(db, env, {
    profile: {
      sex: 'female',
      birthDate: '1996-03-14',
      heightCm: 165,
      bodyFatPct: null,
      activityLevel: 'moderate',
    },
    weight: { date: '2026-10-11', weightKg: 65.4 },
    goal: {
      startDate: '2026-10-11',
      goalType: 'deficit',
      ratePct: 0.5,
      targetKcal: 1800,
      macroMode: 'auto',
      proteinG: 130,
      fatG: 50,
      carbsG: 200,
      fiberG: 25.2,
      proteinGPerKg: 2,
      proteinPct: null,
      fatPct: null,
      carbsPct: null,
      inputSex: 'female',
      inputAge: 30,
      inputWeightKg: 65.4,
      inputHeightCm: 165,
      inputBodyFatPct: null,
      inputActivityLevel: 'moderate',
      formula: 'mifflin_st_jeor',
      bmr: 1400,
      tdee: 2170,
      requestedAdjustment: 357.5,
      adjustments: '[]',
      notes: '["note"]',
      actualRateKgPerWeek: -0.33,
    },
  });
  setSetting(db, env, 'appearance', 'dark');
  setSetting(db, env, 'reminders', {
    breakfast: { on: false, time: '08:00' },
    lunch: { on: true, time: '12:45' },
    snacks: { on: false, time: '16:30' },
    dinner: { on: false, time: '19:30' },
    weight: { on: true, time: '07:00' },
  });
  removeWeight(db, env, addWeight(db, env, { date: '2026-10-12', weightKg: 99.9 }));
  addWater(db, env, '2026-10-11', 250);
  removeWater(db, env, addWater(db, env, '2026-10-11', 500));
  const entry = {
    date: '2026-10-11',
    meal: 'lunch' as const,
    origin: 'catalog' as const,
    foodKey: 'tpca:SS155',
    name: 'Lomo saltado con arroz',
    brand: null,
    groupCode: 'SS',
    quality: 'menu_estimate',
    basis: '100g' as const,
    amount: 350,
    ...NO_VALUES,
    energyKcal: 161,
    proteinG: 8.2,
  };
  addEntry(db, env, entry);
  removeEntry(db, env, addEntry(db, env, { ...entry, meal: 'dinner' }));
  createCustomFood(db, env, {
    name: 'Galletas «caseras», con "comillas"',
    brand: null,
    barcode: '7750182002363',
    basis: '100g',
    servingAmount: 30,
    linkedOrigin: null,
    linkedFoodKey: null,
    ...NO_VALUES,
    energyKcal: 452,
  });
  setFavorite(db, env, { origin: 'catalog', foodKey: 'tpca:SS155' }, true);
  setDayComplete(db, env, '2026-10-11', true);
  saveRecipe(db, env, {
    name: 'Arroz con pollo',
    servings: 4,
    finalCookedGrams: 1800,
    items: [
      { origin: 'catalog', foodKey: 'tpca:A12', amount: 400 },
      { origin: 'off', foodKey: '7750000000017', amount: 250.5 },
    ],
  });
  addSavedServing(db, env, { origin: 'catalog', foodKey: 'tpca:SS155' }, 'Mi plato', 380);
  saveOffCache(db, env, '7750000000017', {
    status: 'found',
    product: {
      barcode: '7750000000017',
      name: 'Galleta',
      brand: 'Marca',
      basis: '100g',
      needsPreparation: true,
      values: { ...NO_VALUES, energyKcal: 480 },
    },
  });
}
