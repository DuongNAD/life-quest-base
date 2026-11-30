import type { Database } from '@/data/db/client';
import { insertCharacterSkill } from '@/data/repositories/characterRepository';
import { saveCharacter } from '@/data/repositories/characterRepository';
import { savePlayer } from '@/data/repositories/playerRepository';
import {
  insertUnlockedAchievement,
  listUnlockedAchievements,
  saveAchievementStreak,
} from '@/data/repositories/progressRepository';
import {
  activeDailyStreak,
  activeWeeklyStreak,
  applyAchievementRewards,
  latestDailyPeriod,
  latestWeeklyPeriod,
  occupiedSlotCount,
  ownedCatalogItemIds,
  planMilestoneUnlocks,
  pointsSpent,
  type AchievementScope,
  type CompletionFact,
  type MilestoneGrant,
} from '@/domain/services/achievementService';
import { planSkillUnlocks } from '@/domain/services/skillService';
import type { Character, CharacterSkill, Player, QuestCompletion, UnlockedAchievement } from '@/domain/types';

export interface AchievementSettlement {
  player: Player;
  character: Character;
  grants: MilestoneGrant[];
  unlocks: UnlockedAchievement[];
  skills: CharacterSkill[];
  newSkillIds: string[];
  levelsGained: number;
}

/**
 * Evaluates one scope, stores each new milestone with the reward copied at unlock time,
 * then grants that reward. It does not evaluate again after the grant.
 */
export async function settleAchievements(
  db: Database,
  input: {
    player: Player;
    character: Character;
    completions: readonly QuestCompletion[];
    skills: readonly CharacterSkill[];
    ownedItemIds: readonly string[];
    equippedSlots: number;
    scope: AchievementScope;
    now: Date;
    unlockedAt: string;
  },
): Promise<AchievementSettlement> {
  const existing = await listUnlockedAchievements(db, input.player.id);
  const facts: CompletionFact[] = input.completions.map((completion) => ({
    questId: completion.questId,
    questType: completion.recordedQuestType,
    category: completion.recordedCategory,
    periodKey: completion.recordedPeriodKey,
  }));
  const grants = planMilestoneUnlocks(
    {
      facts,
      level: input.character.level,
      lifetimeGoldEarned: input.player.lifetimeGoldEarned,
      pointsSpent: pointsSpent(input.character.stats),
      skillsUnlocked: input.skills.length,
      ownedItemIds: ownedCatalogItemIds(input.ownedItemIds),
      equippedSlots: input.equippedSlots,
      today: input.now,
    },
    existing.map((entry) => entry.milestoneId),
    input.scope,
  );
  const rewarded = applyAchievementRewards(input.player, input.character, grants, input.unlockedAt);
  const unlocks = grants.map((grant) => ({
    playerId: input.player.id,
    achievementId: grant.achievementId,
    milestoneId: grant.milestoneId,
    unlockedAt: input.unlockedAt,
    goldAwarded: grant.gold,
    experienceAwarded: grant.experience,
  }));
  if (grants.length > 0) {
    await savePlayer(db, rewarded.player);
    await saveCharacter(db, rewarded.character);
    for (const row of unlocks) {
      await insertUnlockedAchievement(db, row);
    }
  }
  if (input.scope === 'quest') {
    await saveAchievementStreak(db, {
      playerId: input.player.id,
      dailyStreak: activeDailyStreak(facts, input.now),
      dailyLastPeriod: latestDailyPeriod(facts),
      weeklyStreak: activeWeeklyStreak(facts, input.now),
      weeklyLastPeriod: latestWeeklyPeriod(facts),
    });
  }
  const extraSkills = planSkillUnlocks(rewarded.character, input.skills, input.unlockedAt);
  for (const row of extraSkills) {
    await insertCharacterSkill(db, row);
  }
  return {
    player: rewarded.player,
    character: rewarded.character,
    grants,
    unlocks,
    skills: [...input.skills, ...extraSkills],
    newSkillIds: extraSkills.map((row) => row.skillId),
    levelsGained: rewarded.levelsGained,
  };
}

export function equippedSlotsFrom(equipment: {
  weaponItemId: string | null;
  armorItemId: string | null;
  accessoryItemId: string | null;
}): number {
  return occupiedSlotCount([equipment.weaponItemId, equipment.armorItemId, equipment.accessoryItemId]);
}
