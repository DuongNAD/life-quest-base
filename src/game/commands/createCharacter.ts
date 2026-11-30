import { getDatabase } from '@/data/db/client';
import { insertCharacter } from '@/data/repositories/characterRepository';
import { insertEmptyEquipment } from '@/data/repositories/inventoryRepository';
import { findPlayer, insertPlayer } from '@/data/repositories/playerRepository';
import { insertQuest } from '@/data/repositories/questRepository';
import { PersistenceError } from '@/data/errors';
import { buildNewCharacter } from '@/domain/services/characterService';
import { planSystemQuestChanges } from '@/domain/services/systemQuestService';
import type { AvatarId, CharacterClassId } from '@/domain/types';
import { syncQuestOccurrences } from '@/game/commands/syncQuestOccurrences';
import { syncAdventureSkills } from '@/game/skills/syncAdventureSkills';
import { createId } from '@/lib/id';
import { nowIso } from '@/lib/time';
import { useInventoryStore } from '@/stores/inventoryStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useProgressStore } from '@/stores/progressStore';
import { useQuestStore } from '@/stores/questStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useSkillStore } from '@/stores/skillStore';
import { loadSnapshot } from '@/data/snapshot';

export async function createCharacter(input: {
  name: string;
  classId: CharacterClassId;
  avatarId: AvatarId;
}): Promise<void> {
  const db = await getDatabase();
  const existing = await findPlayer(db);
  if (existing) {
    throw new PersistenceError('save_exists');
  }

  const draft = buildNewCharacter({
    playerId: createId(),
    characterId: createId(),
    name: input.name,
    classId: input.classId,
    avatarId: input.avatarId,
    createdAt: nowIso(),
  });

  const starter = planSystemQuestChanges([], new Date(), draft.player.createdAt, createId);

  let starterSkills: Awaited<ReturnType<typeof syncAdventureSkills>>['skills'] = [];
  await db.withTransactionAsync(async () => {
    await insertPlayer(db, draft.player);
    await insertCharacter(db, draft.character);
    await insertEmptyEquipment(db, draft.player.id);
    for (const quest of starter.created) {
      await insertQuest(db, quest);
    }
    const synced = await syncAdventureSkills(db, draft.character, [], draft.character.createdAt);
    starterSkills = synced.skills;
  });

  await syncQuestOccurrences();
  const snapshot = await loadSnapshot(db);
  usePlayerStore.getState().setProfile(snapshot.player, snapshot.character);
  useSkillStore.getState().setSkills(starterSkills);
  useSkillStore.getState().setEquippedActiveIds([]);
  useQuestStore.getState().setLog(snapshot.quests, snapshot.occurrences, []);
  useInventoryStore.getState().setInventory(snapshot.inventory, snapshot.items);
  useProgressStore.getState().setUnlocked(snapshot.unlockedAchievements);
  useSessionStore.getState().setNeedsOnboarding(false);
}
