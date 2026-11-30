import type { Database } from '@/data/db/client';
import { PersistenceError } from '@/data/errors';
import { parseQuest, parseQuestCompletion, parseQuestOccurrence } from '@/domain/schemas';
import type { Quest, QuestCompletion, QuestOccurrence } from '@/domain/types';

interface QuestRow {
  id: string;
  title: string;
  description: string;
  category: string;
  quest_type: string;
  source: string;
  template_id: string | null;
  assigned_period: string | null;
  difficulty: string;
  status: string;
  parent_quest_id: string | null;
  due_on: string | null;
  recurrence: string;
  is_required: number;
  experience_reward: number;
  gold_reward: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  archived_at: string | null;
}

interface OccurrenceRow {
  id: string;
  quest_id: string;
  period_key: string;
  status: string;
  experience_reward: number;
  gold_reward: number;
  created_at: string;
  completed_at: string | null;
}

interface CountRow {
  count: number;
}

interface CompletionRow {
  id: string;
  quest_id: string;
  player_id: string;
  occurrence_id: string | null;
  experience_awarded: number;
  gold_awarded: number;
  base_experience: number;
  bonus_experience: number;
  bonus_lines: string;
  completed_at: string;
  quest_type: string | null;
  category: string | null;
  period_key: string | null;
}

const QUEST_COLUMNS = `id, title, description, category, quest_type, source, template_id,
  assigned_period, difficulty, status, parent_quest_id, due_on, recurrence, is_required,
  experience_reward, gold_reward, created_at, updated_at, completed_at, archived_at`;

function toQuest(row: QuestRow): Quest {
  return parseQuest({
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    questType: row.quest_type,
    source: row.source,
    templateId: row.template_id,
    assignedPeriod: row.assigned_period,
    difficulty: row.difficulty,
    status: row.status,
    parentQuestId: row.parent_quest_id,
    dueOn: row.due_on,
    recurrence: row.recurrence,
    required: row.is_required === 1,
    experienceReward: row.experience_reward,
    goldReward: row.gold_reward,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    archivedAt: row.archived_at,
  });
}

function toOccurrence(row: OccurrenceRow): QuestOccurrence {
  return parseQuestOccurrence({
    id: row.id,
    questId: row.quest_id,
    periodKey: row.period_key,
    status: row.status,
    experienceReward: row.experience_reward,
    goldReward: row.gold_reward,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  });
}

export async function listQuests(db: Database): Promise<Quest[]> {
  const rows = await db.getAllAsync<QuestRow>(
    `SELECT ${QUEST_COLUMNS} FROM quests ORDER BY created_at DESC`,
  );
  return rows.map((row) => toQuest(row));
}

export async function getQuestById(db: Database, questId: string): Promise<Quest | null> {
  const row = await db.getFirstAsync<QuestRow>(
    `SELECT ${QUEST_COLUMNS} FROM quests WHERE id = ?`,
    questId,
  );
  return row ? toQuest(row) : null;
}

export async function countCompletedQuests(db: Database): Promise<number> {
  const row = await db.getFirstAsync<CountRow>(`SELECT COUNT(*) AS count FROM quest_completions`);
  return row?.count ?? 0;
}

export async function countCompletionsForQuest(db: Database, questId: string): Promise<number> {
  const row = await db.getFirstAsync<CountRow>(
    `SELECT COUNT(*) AS count FROM quest_completions WHERE quest_id = ?`,
    questId,
  );
  return row?.count ?? 0;
}

export async function saveQuest(db: Database, quest: Quest): Promise<void> {
  const result = await db.runAsync(
    `UPDATE quests
     SET title = ?, description = ?, category = ?, quest_type = ?, source = ?, template_id = ?,
         assigned_period = ?, difficulty = ?, status = ?,
         parent_quest_id = ?, due_on = ?, recurrence = ?, is_required = ?,
         experience_reward = ?, gold_reward = ?, updated_at = ?, completed_at = ?, archived_at = ?
     WHERE id = ?`,
    quest.title,
    quest.description,
    quest.category,
    quest.questType,
    quest.source,
    quest.templateId,
    quest.assignedPeriod,
    quest.difficulty,
    quest.status,
    quest.parentQuestId,
    quest.dueOn,
    quest.recurrence,
    quest.required ? 1 : 0,
    quest.experienceReward,
    quest.goldReward,
    quest.updatedAt,
    quest.completedAt,
    quest.archivedAt,
    quest.id,
  );
  if (result.changes !== 1) {
    throw new PersistenceError('The quest could not be updated.');
  }
}

export async function insertQuest(db: Database, quest: Quest): Promise<void> {
  await db.runAsync(
    `INSERT INTO quests (
       id, title, description, category, quest_type, source, template_id, assigned_period,
       difficulty, status, parent_quest_id, due_on, recurrence, is_required,
       experience_reward, gold_reward, created_at, updated_at, completed_at, archived_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    quest.id,
    quest.title,
    quest.description,
    quest.category,
    quest.questType,
    quest.source,
    quest.templateId,
    quest.assignedPeriod,
    quest.difficulty,
    quest.status,
    quest.parentQuestId,
    quest.dueOn,
    quest.recurrence,
    quest.required ? 1 : 0,
    quest.experienceReward,
    quest.goldReward,
    quest.createdAt,
    quest.updatedAt,
    quest.completedAt,
    quest.archivedAt,
  );
}

export async function deleteQuestById(db: Database, questId: string): Promise<void> {
  await db.runAsync(`DELETE FROM quest_occurrences WHERE quest_id = ? AND status = 'active'`, questId);
  const result = await db.runAsync(`DELETE FROM quests WHERE id = ?`, questId);
  if (result.changes !== 1) {
    throw new PersistenceError('The quest could not be deleted.');
  }
}

export async function listOccurrences(db: Database): Promise<QuestOccurrence[]> {
  const rows = await db.getAllAsync<OccurrenceRow>(
    `SELECT id, quest_id, period_key, status, experience_reward, gold_reward, created_at, completed_at
     FROM quest_occurrences
     ORDER BY created_at DESC`,
  );
  return rows.map((row) => toOccurrence(row));
}

export async function insertOccurrence(db: Database, occurrence: QuestOccurrence): Promise<void> {
  parseQuestOccurrence(occurrence);
  await db.runAsync(
    `INSERT OR IGNORE INTO quest_occurrences (
       id, quest_id, period_key, status, experience_reward, gold_reward, created_at, completed_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    occurrence.id,
    occurrence.questId,
    occurrence.periodKey,
    occurrence.status,
    occurrence.experienceReward,
    occurrence.goldReward,
    occurrence.createdAt,
    occurrence.completedAt,
  );
}

export async function saveOccurrence(db: Database, occurrence: QuestOccurrence): Promise<void> {
  const result = await db.runAsync(
    `UPDATE quest_occurrences
     SET status = ?, experience_reward = ?, gold_reward = ?, completed_at = ?
     WHERE id = ?`,
    occurrence.status,
    occurrence.experienceReward,
    occurrence.goldReward,
    occurrence.completedAt,
    occurrence.id,
  );
  if (result.changes !== 1) {
    throw new PersistenceError('The quest occurrence could not be updated.');
  }
}

function completionFromRow(row: CompletionRow): QuestCompletion {
  return parseQuestCompletion({
    id: row.id,
    questId: row.quest_id,
    playerId: row.player_id,
    occurrenceId: row.occurrence_id,
    baseExperience: row.base_experience,
    bonusExperience: row.bonus_experience,
    bonusLines: JSON.parse(row.bonus_lines) as unknown,
    experienceAwarded: row.experience_awarded,
    goldAwarded: row.gold_awarded,
    completedAt: row.completed_at,
    recordedQuestType: row.quest_type,
    recordedCategory: row.category,
    recordedPeriodKey: row.period_key,
  });
}

export async function listQuestCompletions(db: Database): Promise<QuestCompletion[]> {
  const rows = await db.getAllAsync<CompletionRow>(
    `SELECT id, quest_id, player_id, occurrence_id, experience_awarded, gold_awarded,
            base_experience, bonus_experience, bonus_lines, completed_at,
            quest_type, category, period_key
     FROM quest_completions
     ORDER BY completed_at DESC`,
  );
  return rows.map((row) => completionFromRow(row));
}

export async function insertQuestCompletion(
  db: Database,
  completion: QuestCompletion,
): Promise<void> {
  parseQuestCompletion(completion);
  await db.runAsync(
    `INSERT INTO quest_completions (
       id, quest_id, player_id, occurrence_id, experience_awarded, gold_awarded,
       base_experience, bonus_experience, bonus_lines, completed_at,
       quest_type, category, period_key
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    completion.id,
    completion.questId,
    completion.playerId,
    completion.occurrenceId,
    completion.experienceAwarded,
    completion.goldAwarded,
    completion.baseExperience,
    completion.bonusExperience,
    JSON.stringify(completion.bonusLines),
    completion.completedAt,
    completion.recordedQuestType,
    completion.recordedCategory,
    completion.recordedPeriodKey,
  );
}
