import type { Database } from '@/data/db/client';
import type { CampaignProgress } from '@/domain/types';

interface ProgressRow {
  player_id: string;
  chapter_index: number;
  stages_cleared: number;
  updated_at: string;
}

function toProgress(row: ProgressRow): CampaignProgress {
  return {
    playerId: row.player_id,
    chapterIndex: row.chapter_index,
    stagesCleared: row.stages_cleared,
    updatedAt: row.updated_at,
  };
}

export async function getCampaignProgress(
  db: Database,
  playerId: string,
): Promise<CampaignProgress | null> {
  const row = await db.getFirstAsync<ProgressRow>(
    `SELECT player_id, chapter_index, stages_cleared, updated_at
     FROM campaign_progress
     WHERE player_id = ?`,
    playerId,
  );
  return row ? toProgress(row) : null;
}

export async function saveCampaignProgress(db: Database, progress: CampaignProgress): Promise<void> {
  await db.runAsync(
    `INSERT INTO campaign_progress (player_id, chapter_index, stages_cleared, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(player_id) DO UPDATE SET
       chapter_index = excluded.chapter_index,
       stages_cleared = excluded.stages_cleared,
       updated_at = excluded.updated_at`,
    progress.playerId,
    progress.chapterIndex,
    progress.stagesCleared,
    progress.updatedAt,
  );
}
