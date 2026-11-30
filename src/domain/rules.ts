import type { QuestDifficulty } from '@/domain/types';

/** Experience required to leave a level uses round(base * level ^ exponent). */
export const LEVEL_EXPERIENCE_BASE = 100;
export const LEVEL_EXPERIENCE_EXPONENT = 1.5;

/** Unspent attribute points granted each time the character gains a level. */
export const STAT_POINTS_PER_LEVEL = 3;

/** Added to each of a class's primary attributes. It is not stored on the character. */
export const CLASS_PRIMARY_STAT_BONUS = 3;

export const CHARACTER_NAME_MIN = 2;
export const CHARACTER_NAME_MAX = 24;

/** Every new character starts with this value in each attribute. */
export const BASE_STAT_VALUE = 5;

/** Guards applyExperience against a runaway level loop. */
export const MAX_LEVELS_PER_GRANT = 100;

/**
 * Share of a quest's base experience added by one matching passive skill.
 * Each matching skill rounds its own share, then the shares are added.
 */
export const PASSIVE_EXPERIENCE_RATE = 0.1;

export const QUEST_EXPERIENCE: Record<QuestDifficulty, number> = {
  trivial: 15,
  easy: 30,
  normal: 60,
  hard: 110,
  epic: 200,
  legendary: 360,
};

export const QUEST_GOLD: Record<QuestDifficulty, number> = {
  trivial: 5,
  easy: 12,
  normal: 25,
  hard: 50,
  epic: 100,
  legendary: 200,
};
