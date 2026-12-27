import { COMBO_BONUS_XP, COMBO_THRESHOLD, MAX_COMBO_MULTIPLIER, MIN_XP_SCORE } from './constants';

export interface ComboState { currentCombo: number; highestCombo: number; comboMultiplier: number }
export const INITIAL_COMBO: ComboState = { currentCombo: 0, highestCombo: 0, comboMultiplier: 1 };

export function nextCombo(prev: ComboState, overall: number): ComboState {
  const currentCombo = overall >= COMBO_THRESHOLD ? prev.currentCombo + 1 : 0;
  return {
    currentCombo,
    highestCombo: Math.max(prev.highestCombo, currentCombo),
    comboMultiplier: Math.min(Math.max(currentCombo, 1), MAX_COMBO_MULTIPLIER),
  };
}

/** `combo` is the state AFTER nextCombo. Overtime forfeits only the bonus, never the score. */
export function roundXp(overall: number, combo: ComboState, overtime: boolean): number {
  if (overall < MIN_XP_SCORE) return 0;
  const base = 10 + Math.round(overall / 10) * 5;
  const bonus = overtime ? 0 : (combo.comboMultiplier - 1) * COMBO_BONUS_XP;
  return base + bonus;
}
