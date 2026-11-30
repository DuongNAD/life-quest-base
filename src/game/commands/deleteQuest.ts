import { getDatabase } from '@/data/db/client';
import {
  countCompletionsForQuest,
  deleteQuestById,
  getQuestById,
  listQuests,
} from '@/data/repositories/questRepository';
import { DomainError } from '@/domain/errors';
import { canDeleteQuest } from '@/domain/services/questService';
import { useQuestStore } from '@/stores/questStore';

export async function deleteQuest(questId: string): Promise<void> {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    const quest = await getQuestById(db, questId);
    if (!quest) {
      throw new DomainError('not_found');
    }
    const quests = await listQuests(db);
    const completions = await countCompletionsForQuest(db, questId);
    if (!canDeleteQuest(quest, quests, completions)) {
      throw new DomainError('not_deletable');
    }
    await deleteQuestById(db, questId);
  });

  useQuestStore.getState().removeQuest(questId);
}
