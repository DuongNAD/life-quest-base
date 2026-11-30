import type { Database } from '@/data/db/client';
import { getCharacterByPlayerId } from '@/data/repositories/characterRepository';
import { getInventory, listItems } from '@/data/repositories/inventoryRepository';
import { getPlayer } from '@/data/repositories/playerRepository';
import { listUnlockedAchievements } from '@/data/repositories/progressRepository';
import { listOccurrences, listQuests } from '@/data/repositories/questRepository';
import type {
  Character,
  Item,
  Player,
  PlayerInventory,
  Quest,
  QuestOccurrence,
  UnlockedAchievement,
} from '@/domain/types';

export interface GameSnapshot {
  player: Player;
  character: Character;
  quests: Quest[];
  occurrences: QuestOccurrence[];
  inventory: PlayerInventory;
  items: Item[];
  unlockedAchievements: UnlockedAchievement[];
}

export async function loadSnapshot(db: Database): Promise<GameSnapshot> {
  const player = await getPlayer(db);
  const [character, quests, occurrences, inventory, items, unlockedAchievements] = await Promise.all([
    getCharacterByPlayerId(db, player.id),
    listQuests(db),
    listOccurrences(db),
    getInventory(db, player.id),
    listItems(db),
    listUnlockedAchievements(db, player.id),
  ]);

  return { player, character, quests, occurrences, inventory, items, unlockedAchievements };
}
