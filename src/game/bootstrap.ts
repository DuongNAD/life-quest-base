import { getDatabase } from '@/data/db/client';
import { migrate } from '@/data/db/migrate';
import {
  getCharacterByPlayerId,
  insertCharacterSkill,
  listCharacterSkills,
} from '@/data/repositories/characterRepository';
import { getInventory, listItems } from '@/data/repositories/inventoryRepository';
import { findPlayer } from '@/data/repositories/playerRepository';
import { listUnlockedAchievements } from '@/data/repositories/progressRepository';
import { planSkillUnlocks } from '@/domain/services/skillService';
import { assignSystemQuests } from '@/game/commands/assignSystemQuests';
import { nowIso } from '@/lib/time';
import { getSetting } from '@/data/repositories/settingsRepository';
import { applySavedLanguage, i18n, isAppLanguage } from '@/i18n';
import { useInventoryStore } from '@/stores/inventoryStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useProgressStore } from '@/stores/progressStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useSkillNoticeStore, useSkillStore } from '@/stores/skillStore';
import { useSettingsStore } from '@/stores/settingsStore';

let bootstrapPromise: Promise<void> | null = null;

async function bootstrapOnce(): Promise<void> {
  const db = await getDatabase();
  await migrate(db);

  const savedLanguage = await getSetting(db, 'language');
  if (isAppLanguage(savedLanguage)) {
    await applySavedLanguage(savedLanguage);
  } else if (isAppLanguage(i18n.language)) {
    useSettingsStore.getState().setLanguage(i18n.language);
  }

  const player = await findPlayer(db);
  if (!player || !player.onboardingCompleted) {
    useSessionStore.getState().setNeedsOnboarding(true);
    return;
  }

  const [character, inventory, items, unlockedAchievements] = await Promise.all([
    getCharacterByPlayerId(db, player.id),
    getInventory(db, player.id),
    listItems(db),
    listUnlockedAchievements(db, player.id),
  ]);
  await assignSystemQuests();

  const ownedSkills = await listCharacterSkills(db, character.id);
  const repairedSkills = planSkillUnlocks(character, ownedSkills, nowIso());
  if (repairedSkills.length > 0) {
    await db.withTransactionAsync(async () => {
      for (const row of repairedSkills) {
        await insertCharacterSkill(db, row);
      }
    });
  }
  const skills = [...ownedSkills, ...repairedSkills];

  usePlayerStore.getState().setProfile(player, character);
  useSkillStore.getState().setSkills(skills);
  if (repairedSkills.length > 0) {
    useSkillNoticeStore.getState().show(repairedSkills.map((row) => row.skillId));
  }
  useInventoryStore.getState().setInventory(inventory, items);
  useProgressStore.getState().setUnlocked(unlockedAchievements);
  useSessionStore.getState().setNeedsOnboarding(false);
}

export function bootstrapGame(): Promise<void> {
  bootstrapPromise ??= bootstrapOnce().catch((error: unknown) => {
    bootstrapPromise = null;
    throw error;
  });
  return bootstrapPromise;
}
