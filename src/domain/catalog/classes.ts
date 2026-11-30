import { DomainError } from '@/domain/errors';
import { parseCharacterClass } from '@/domain/schemas';
import type { CharacterClass, CharacterClassId } from '@/domain/types';

const CHARACTER_CLASS_CATALOG: readonly CharacterClass[] = [
  {
    id: 'warrior',
    primaryStats: ['strength', 'vitality'],
    skillId: 'discipline',
  },
  {
    id: 'mage',
    primaryStats: ['intelligence', 'wisdom'],
    skillId: 'insight',
  },
  {
    id: 'assassin',
    primaryStats: ['agility', 'strength'],
    skillId: 'veil',
  },
  {
    id: 'ranger',
    primaryStats: ['agility', 'wisdom'],
    skillId: 'trail',
  },
];

export const CHARACTER_CLASSES: readonly CharacterClass[] = CHARACTER_CLASS_CATALOG.map((entry) =>
  parseCharacterClass(entry),
);

export function getCharacterClass(classId: CharacterClassId): CharacterClass {
  const match = CHARACTER_CLASSES.find((entry) => entry.id === classId);
  if (!match) {
    throw new DomainError(`Unknown class: ${classId}`);
  }
  return match;
}

export function findCharacterClass(classId: string | null): CharacterClass | null {
  if (!classId) {
    return null;
  }
  return CHARACTER_CLASSES.find((entry) => entry.id === classId) ?? null;
}
