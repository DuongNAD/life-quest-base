import type { Database } from '@/data/db/client';
import { PersistenceError } from '@/data/errors';
import { parseCharacter } from '@/domain/schemas';
import type { Character, CharacterSkill } from '@/domain/types';

interface CharacterRow {
  id: string;
  player_id: string;
  name: string;
  class_id: string | null;
  avatar_id: string | null;
  level: number;
  experience: number;
  unspent_stat_points: number;
  unspent_skill_points: number;
  strength: number;
  vitality: number;
  intelligence: number;
  agility: number;
  wisdom: number;
  created_at: string;
  updated_at: string;
}

function toCharacter(row: CharacterRow): Character {
  return parseCharacter({
    id: row.id,
    playerId: row.player_id,
    name: row.name,
    classId: row.class_id,
    avatarId: row.avatar_id,
    level: row.level,
    experience: row.experience,
    unspentStatPoints: row.unspent_stat_points,
    unspentSkillPoints: row.unspent_skill_points ?? 0,
    stats: {
      strength: row.strength,
      vitality: row.vitality,
      intelligence: row.intelligence,
      agility: row.agility,
      wisdom: row.wisdom,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export async function getCharacterByPlayerId(
  db: Database,
  playerId: string,
): Promise<Character> {
  const row = await db.getFirstAsync<CharacterRow>(
    `SELECT id, player_id, name, class_id, avatar_id, level, experience, unspent_stat_points,
            unspent_skill_points, strength, vitality, intelligence, agility, wisdom,
            created_at, updated_at
     FROM characters
     WHERE player_id = ?`,
    playerId,
  );
  if (!row) {
    throw new PersistenceError('No character save exists.');
  }
  return toCharacter(row);
}

export async function saveCharacter(db: Database, character: Character): Promise<void> {
  const result = await db.runAsync(
    `UPDATE characters
     SET name = ?, class_id = ?, avatar_id = ?, level = ?, experience = ?, unspent_stat_points = ?,
         unspent_skill_points = ?, strength = ?, vitality = ?, intelligence = ?, agility = ?,
         wisdom = ?, updated_at = ?
     WHERE id = ?`,
    character.name,
    character.classId,
    character.avatarId,
    character.level,
    character.experience,
    character.unspentStatPoints,
    character.unspentSkillPoints,
    character.stats.strength,
    character.stats.vitality,
    character.stats.intelligence,
    character.stats.agility,
    character.stats.wisdom,
    character.updatedAt,
    character.id,
  );
  if (result.changes !== 1) {
    throw new PersistenceError('The character save could not be updated.');
  }
}

export async function insertCharacter(db: Database, character: Character): Promise<void> {
  await db.runAsync(
    `INSERT INTO characters (
       id, player_id, name, class_id, avatar_id, level, experience, unspent_stat_points,
       unspent_skill_points, strength, vitality, intelligence, agility, wisdom, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    character.id,
    character.playerId,
    character.name,
    character.classId,
    character.avatarId,
    character.level,
    character.experience,
    character.unspentStatPoints,
    character.unspentSkillPoints,
    character.stats.strength,
    character.stats.vitality,
    character.stats.intelligence,
    character.stats.agility,
    character.stats.wisdom,
    character.createdAt,
    character.updatedAt,
  );
}

export async function listCharacterSkills(db: Database, characterId: string): Promise<CharacterSkill[]> {
  const rows = await db.getAllAsync<{
    character_id: string;
    skill_id: string;
    skill_level: number;
    unlocked_at: string;
  }>(
    `SELECT character_id, skill_id, skill_level, unlocked_at
     FROM character_skills
     WHERE character_id = ?`,
    characterId,
  );
  return rows.map((row) => ({
    characterId: row.character_id,
    skillId: row.skill_id,
    level: row.skill_level ?? 1,
    unlockedAt: row.unlocked_at,
  }));
}

export async function upsertCharacterSkill(db: Database, skill: CharacterSkill): Promise<void> {
  await db.runAsync(
    `INSERT INTO character_skills (character_id, skill_id, unlocked_at, skill_level)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(character_id, skill_id) DO UPDATE SET
       skill_level = excluded.skill_level`,
    skill.characterId,
    skill.skillId,
    skill.unlockedAt,
    skill.level,
  );
}

/** @deprecated Prefer upsertCharacterSkill for ranked skills. */
export async function insertCharacterSkill(db: Database, skill: CharacterSkill): Promise<void> {
  await upsertCharacterSkill(db, { ...skill, level: skill.level ?? 1 });
}

export async function listEquippedActiveSkills(db: Database, characterId: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ skill_id: string; slot: number }>(
    `SELECT skill_id, slot
     FROM character_equipped_skills
     WHERE character_id = ?
     ORDER BY slot ASC`,
    characterId,
  );
  return rows.map((row) => row.skill_id);
}

export async function saveEquippedActiveSkills(
  db: Database,
  characterId: string,
  skillIds: readonly string[],
): Promise<void> {
  await db.runAsync(`DELETE FROM character_equipped_skills WHERE character_id = ?`, characterId);
  for (let slot = 0; slot < skillIds.length; slot += 1) {
    const skillId = skillIds[slot];
    if (!skillId) {
      continue;
    }
    await db.runAsync(
      `INSERT INTO character_equipped_skills (character_id, skill_id, slot) VALUES (?, ?, ?)`,
      characterId,
      skillId,
      slot,
    );
  }
}
