import { SKILLS } from '@/domain/catalog/skills';
import type { Character, CharacterSkill, Skill, StoredClassId } from '@/domain/types';
import { CHARACTER_CLASS_IDS } from '@/domain/types';

/** A skill is open when the character has its class and has reached its level. */
export function isSkillAvailable(skill: Skill, character: Character): boolean {
  return character.classId === skill.classId && character.level >= skill.requiredLevel;
}

export function skillsForClass(classId: StoredClassId | null): Skill[] {
  if (!classId || !(CHARACTER_CLASS_IDS as readonly string[]).includes(classId)) {
    return [];
  }
  return SKILLS.filter((skill) => skill.classId === classId);
}

/**
 * Skills this character should own at the current level and does not yet.
 * Calling it again with those rows included returns nothing.
 */
export function planSkillUnlocks(
  character: Pick<Character, 'id' | 'classId' | 'level'>,
  unlocked: readonly CharacterSkill[],
  unlockedAt: string,
): CharacterSkill[] {
  const owned = new Set(
    unlocked.filter((row) => row.characterId === character.id).map((row) => row.skillId),
  );
  return skillsForClass(character.classId)
    .filter((skill) => character.level >= skill.requiredLevel && !owned.has(skill.id))
    .map((skill) => ({
      characterId: character.id,
      skillId: skill.id,
      unlockedAt,
    }));
}
