import type { Database } from '@/data/db/client';
import { PersistenceError } from '@/data/errors';
import { parsePlayer } from '@/domain/schemas';
import type { Player } from '@/domain/types';

interface PlayerRow {
  id: string;
  display_name: string;
  gold: number;
  lifetime_gold_earned: number;
  onboarding_completed: number;
  created_at: string;
  updated_at: string;
}

function toPlayer(row: PlayerRow): Player {
  return parsePlayer({
    id: row.id,
    displayName: row.display_name,
    gold: row.gold,
    lifetimeGoldEarned: row.lifetime_gold_earned,
    onboardingCompleted: row.onboarding_completed === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export async function findPlayer(db: Database): Promise<Player | null> {
  const row = await db.getFirstAsync<PlayerRow>(
    `SELECT id, display_name, gold, lifetime_gold_earned, onboarding_completed, created_at, updated_at
     FROM players
     LIMIT 1`,
  );
  return row ? toPlayer(row) : null;
}

export async function getPlayer(db: Database): Promise<Player> {
  const player = await findPlayer(db);
  if (!player) {
    throw new PersistenceError('No player save exists.');
  }
  return player;
}

export async function insertPlayer(db: Database, player: Player): Promise<void> {
  await db.runAsync(
    `INSERT INTO players (
       id, display_name, gold, lifetime_gold_earned, onboarding_completed, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    player.id,
    player.displayName,
    player.gold,
    player.lifetimeGoldEarned,
    player.onboardingCompleted ? 1 : 0,
    player.createdAt,
    player.updatedAt,
  );
}

export async function savePlayer(db: Database, player: Player): Promise<void> {
  const result = await db.runAsync(
    `UPDATE players
     SET display_name = ?, gold = ?, lifetime_gold_earned = ?, updated_at = ?
     WHERE id = ?`,
    player.displayName,
    player.gold,
    player.lifetimeGoldEarned,
    player.updatedAt,
    player.id,
  );
  if (result.changes !== 1) {
    throw new PersistenceError('The player save could not be updated.');
  }
}
