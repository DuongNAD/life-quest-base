import { parseSkill } from '@/domain/schemas';
import type { Skill } from '@/domain/types';

/**
 * Stored ids for the level-1 skills are the original catalog ids.
 * Later skills were added beside them. A save keeps the id it already unlocked.
 */
const SKILL_CATALOG: readonly Skill[] = [
  { id: 'discipline', classId: 'warrior', requiredLevel: 1 },
  { id: 'endurance', classId: 'warrior', requiredLevel: 5 },
  { id: 'unbreakable', classId: 'warrior', requiredLevel: 10 },
  { id: 'insight', classId: 'mage', requiredLevel: 1 },
  { id: 'deep-understanding', classId: 'mage', requiredLevel: 5 },
  { id: 'arcane-insight', classId: 'mage', requiredLevel: 10 },
  { id: 'veil', classId: 'assassin', requiredLevel: 1 },
  { id: 'silent-momentum', classId: 'assassin', requiredLevel: 5 },
  { id: 'perfect-execution', classId: 'assassin', requiredLevel: 10 },
  { id: 'trail', classId: 'ranger', requiredLevel: 1 },
  { id: 'adaptability', classId: 'ranger', requiredLevel: 5 },
  { id: 'pathfinder', classId: 'ranger', requiredLevel: 10 },
];

export const SKILLS: readonly Skill[] = SKILL_CATALOG.map((entry) => parseSkill(entry));
