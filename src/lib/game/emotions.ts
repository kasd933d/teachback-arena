import { SuggestedEmotionSchema, type ZorbEmotion } from '@/lib/schemas/evaluation';
import { VICTORY_THRESHOLD } from './constants';

export const LEGAL_TRANSITIONS: Record<ZorbEmotion, readonly ZorbEmotion[]> = {
  confused: ['skeptical', 'surprised'],
  skeptical: ['confused', 'surprised'],
  surprised: ['skeptical', 'mind_blown'],
  mind_blown: ['skeptical', 'defeated'],
  defeated: [],
};

const FALLBACK: Record<ZorbEmotion, { strong: ZorbEmotion; weak: ZorbEmotion }> = {
  confused: { strong: 'surprised', weak: 'confused' },
  skeptical: { strong: 'surprised', weak: 'confused' },
  surprised: { strong: 'mind_blown', weak: 'skeptical' },
  mind_blown: { strong: 'mind_blown', weak: 'skeptical' },
  defeated: { strong: 'defeated', weak: 'defeated' },
};

/** Staying in the same emotion is not a transition and is always allowed. */
export const canTransition = (from: ZorbEmotion, to: ZorbEmotion) =>
  from === to || LEGAL_TRANSITIONS[from].includes(to);

export function resolveEmotion(current: ZorbEmotion, suggested: unknown, overall: number): ZorbEmotion {
  if (current === 'defeated') return 'defeated';
  const strong = overall >= VICTORY_THRESHOLD;
  const parsed = SuggestedEmotionSchema.safeParse(suggested);
  if (parsed.success && canTransition(current, parsed.data) && (parsed.data !== 'mind_blown' || strong))
    return parsed.data;
  return FALLBACK[current][strong ? 'strong' : 'weak'];
}

/** Victory can arrive from any emotion, so the UI plays these legal steps in order. */
export const PATH_TO_DEFEATED: Record<ZorbEmotion, readonly ZorbEmotion[]> = {
  confused: ['surprised', 'mind_blown', 'defeated'],
  skeptical: ['surprised', 'mind_blown', 'defeated'],
  surprised: ['mind_blown', 'defeated'],
  mind_blown: ['defeated'],
  defeated: [],
};
