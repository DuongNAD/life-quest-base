import { getDatabase } from '@/data/db/client';
import { migrate } from '@/data/db/migrate';
import {
  getCharacterByPlayerId,
  listCharacterSkills,
  listEquippedActiveSkills,
} from '@/data/repositories/characterRepository';
import { getInventory, listItems } from '@/data/repositories/inventoryRepository';
import { findPlayer } from '@/data/repositories/playerRepository';
import { listUnlockedAchievements } from '@/data/repositories/progressRepository';
import { assignSystemQuests } from '@/game/commands/assignSystemQuests';
import { loadCampaignProgress } from '@/game/commands/loadCampaignProgress';
import { syncAdventureSkills } from '@/game/skills/syncAdventureSkills';
import { getSetting } from '@/data/repositories/settingsRepository';
import { applySavedLanguage, i18n, isAppLanguage } from '@/i18n';
import { nowIso } from '@/lib/time';
import { useInventoryStore } from '@/stores/inventoryStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useProgressStore } from '@/stores/progressStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useSkillStore } from '@/stores/skillStore';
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
  const adventure = await syncAdventureSkills(db, character, ownedSkills, nowIso());
  const equippedActiveIds = await listEquippedActiveSkills(db, character.id);

  usePlayerStore.getState().setProfile(player, character);
  useSkillStore.getState().setSkills(adventure.skills);
  useSkillStore.getState().setEquippedActiveIds(equippedActiveIds);
  useInventoryStore.getState().setInventory(inventory, items);
  useProgressStore.getState().setUnlocked(unlockedAchievements);
  await loadCampaignProgress();
  useSessionStore.getState().setNeedsOnboarding(false);
}

export function bootstrapGame(): Promise<void> {
  bootstrapPromise ??= bootstrapOnce().catch((error: unknown) => {
    bootstrapPromise = null;
    throw error;
  });
  return bootstrapPromise;
}
