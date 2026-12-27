export const VICTORY_THRESHOLD = 70;
/** Percent weights. Integer maths keeps scoring exact and reproducible. */
export const SCORE_WEIGHTS = { accuracy: 40, clarity: 25, examples: 20, followUpHandling: 15 } as const;
export const COMBO_THRESHOLD = 70;
export const MAX_COMBO_MULTIPLIER = 3;
export const COMBO_BONUS_XP = 5;
export const MIN_XP_SCORE = 20;
export const CLEAR_ACCURACY_MIN = 70;
export const CONCEPT_ACCURACY_MIN = 60;
export const ROUND_SECONDS = 60;
export const MAX_ANSWER_CHARS = 1200;
export const MAX_BODY_BYTES = 16 * 1024;
export const RATE_LIMIT_MAX_REQUESTS = 10;
export const RATE_LIMIT_WINDOW_MS = 60_000;
