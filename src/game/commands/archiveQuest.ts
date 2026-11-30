import { getDatabase } from '@/data/db/client';
import { getQuestById, saveQuest } from '@/data/repositories/questRepository';
import { DomainError } from '@/domain/errors';
import { archiveQuestRecord } from '@/domain/services/questService';
import { nowIso } from '@/lib/time';
import { useQuestStore } from '@/stores/questStore';

export async function archiveQuest(questId: string): Promise<void> {
  const db = await getDatabase();
  const current = await getQuestById(db, questId);
  if (!current) {
    throw new DomainError('not_found');
  }
  const quest = archiveQuestRecord(current, nowIso());

  await db.withTransactionAsync(async () => {
    await saveQuest(db, quest);
  });
  useQuestStore.getState().replaceQuest(quest);
}
