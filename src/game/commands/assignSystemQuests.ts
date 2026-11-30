import { getDatabase } from '@/data/db/client';
import { insertQuest, listQuestCompletions, listQuests, saveQuest } from '@/data/repositories/questRepository';
import { planSystemQuestChanges } from '@/domain/services/systemQuestService';
import type { Quest, QuestOccurrence } from '@/domain/types';
import { syncQuestOccurrences } from '@/game/commands/syncQuestOccurrences';
import { createId } from '@/lib/id';
import { nowIso } from '@/lib/time';
import { useQuestStore } from '@/stores/questStore';

let pendingAssignment: Promise<{ quests: Quest[]; occurrences: QuestOccurrence[] }> | null = null;

/**
 * Assigns the starter story, today's three dailies, and this week's three weeklies.
 * Calling it again on the same local day and week does not add quests or change the set.
 * Overlapping calls share one write so a reload cannot insert the same template twice.
 */
export function assignSystemQuests(now = new Date()): Promise<{
  quests: Quest[];
  occurrences: QuestOccurrence[];
}> {
  if (pendingAssignment) {
    return pendingAssignment;
  }
  pendingAssignment = assignOnce(now).finally(() => {
    pendingAssignment = null;
  });
  return pendingAssignment;
}

async function assignOnce(now: Date): Promise<{
  quests: Quest[];
  occurrences: QuestOccurrence[];
}> {
  const db = await getDatabase();
  const quests = await listQuests(db);
  const plan = planSystemQuestChanges(quests, now, nowIso(), createId);

  if (plan.created.length > 0 || plan.updated.length > 0) {
    await db.withTransactionAsync(async () => {
      for (const quest of plan.created) {
        await insertQuest(db, quest);
      }
      for (const quest of plan.updated) {
        await saveQuest(db, quest);
      }
    });
  }

  const next = plan.created.length > 0 || plan.updated.length > 0 ? await listQuests(db) : quests;
  const [occurrences, completions] = await Promise.all([
    syncQuestOccurrences(next),
    listQuestCompletions(db),
  ]);
  useQuestStore.getState().setLog(next, occurrences, completions);
  return { quests: next, occurrences };
}
