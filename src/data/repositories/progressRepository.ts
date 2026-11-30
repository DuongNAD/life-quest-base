import type { Database } from '@/data/db/client';
import { achievementStreakSchema, parseUnlockedAchievement } from '@/domain/schemas';
import type { AchievementStreak, UnlockedAchievement } from '@/domain/types';

interface UnlockedRow {
  player_id: string;
  achievement_id: string;
  milestone_id: string;
  unlocked_at: string;
  gold_awarded: number;
  experience_awarded: number;
}

interface StreakRow {
  player_id: string;
  daily_streak: number;
  daily_last_period: string | null;
  weekly_streak: number;
  weekly_last_period: string | null;
}

function toUnlocked(row: UnlockedRow): UnlockedAchievement {
  return parseUnlockedAchievement({
    playerId: row.player_id,
    achievementId: row.achievement_id,
    milestoneId: row.milestone_id,
    unlockedAt: row.unlocked_at,
    goldAwarded: row.gold_awarded,
    experienceAwarded: row.experience_awarded,
  });
}

export async function listUnlockedAchievements(
  db: Database,
  playerId: string,
): Promise<UnlockedAchievement[]> {
  const rows = await db.getAllAsync<UnlockedRow>(
    `SELECT player_id, achievement_id, milestone_id, unlocked_at, gold_awarded, experience_awarded
     FROM achievement_unlocks
     WHERE player_id = ?
     ORDER BY unlocked_at ASC, milestone_id ASC`,
    playerId,
  );
  return rows.map((row) => toUnlocked(row));
}

export async function insertUnlockedAchievement(
  db: Database,
  unlocked: UnlockedAchievement,
): Promise<void> {
  parseUnlockedAchievement(unlocked);
  await db.runAsync(
    `INSERT INTO achievement_unlocks (
       player_id, achievement_id, milestone_id, unlocked_at, gold_awarded, experience_awarded
     ) VALUES (?, ?, ?, ?, ?, ?)`,
    unlocked.playerId,
    unlocked.achievementId,
    unlocked.milestoneId,
    unlocked.unlockedAt,
    unlocked.goldAwarded,
    unlocked.experienceAwarded,
  );
}

export async function saveAchievementStreak(db: Database, streak: AchievementStreak): Promise<void> {
  achievementStreakSchema.parse(streak);
  await db.runAsync(
    `INSERT INTO achievement_streaks (
       player_id, daily_streak, daily_last_period, weekly_streak, weekly_last_period
     ) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(player_id) DO UPDATE SET
       daily_streak = excluded.daily_streak,
       daily_last_period = excluded.daily_last_period,
       weekly_streak = excluded.weekly_streak,
       weekly_last_period = excluded.weekly_last_period`,
    streak.playerId,
    streak.dailyStreak,
    streak.dailyLastPeriod,
    streak.weeklyStreak,
    streak.weeklyLastPeriod,
  );
}

export async function getAchievementStreak(db: Database, playerId: string): Promise<AchievementStreak | null> {
  const row = await db.getFirstAsync<StreakRow>(
    `SELECT player_id, daily_streak, daily_last_period, weekly_streak, weekly_last_period
     FROM achievement_streaks
     WHERE player_id = ?`,
    playerId,
  );
  if (!row) {
    return null;
  }
  return achievementStreakSchema.parse({
    playerId: row.player_id,
    dailyStreak: row.daily_streak,
    dailyLastPeriod: row.daily_last_period,
    weeklyStreak: row.weekly_streak,
    weeklyLastPeriod: row.weekly_last_period,
  });
}
