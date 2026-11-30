import { equipmentCatalogInsertSql } from '@/domain/catalog/items';

export const MIGRATION_V1 = `
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  gold INTEGER NOT NULL DEFAULT 0 CHECK (gold >= 0),
  lifetime_gold_earned INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_gold_earned >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY NOT NULL,
  player_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  class_id TEXT CHECK (
    class_id IS NULL OR class_id IN ('warrior', 'mage', 'rogue', 'ranger', 'cleric')
  ),
  level INTEGER NOT NULL CHECK (level >= 1),
  experience INTEGER NOT NULL CHECK (experience >= 0),
  unspent_stat_points INTEGER NOT NULL CHECK (unspent_stat_points >= 0),
  strength INTEGER NOT NULL CHECK (strength >= 0),
  vitality INTEGER NOT NULL CHECK (vitality >= 0),
  intelligence INTEGER NOT NULL CHECK (intelligence >= 0),
  agility INTEGER NOT NULL CHECK (agility >= 0),
  wisdom INTEGER NOT NULL CHECK (wisdom >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players (id)
);

CREATE TABLE IF NOT EXISTS quests (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'health', 'fitness', 'learning', 'work',
      'mindfulness', 'social', 'creative', 'home'
    )
  ),
  difficulty TEXT NOT NULL CHECK (
    difficulty IN ('trivial', 'easy', 'normal', 'hard', 'epic', 'legendary')
  ),
  status TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  experience_reward INTEGER NOT NULL CHECK (experience_reward >= 0),
  gold_reward INTEGER NOT NULL CHECK (gold_reward >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_quests_status ON quests (status);

CREATE TABLE IF NOT EXISTS quest_completions (
  id TEXT PRIMARY KEY NOT NULL,
  quest_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  experience_awarded INTEGER NOT NULL CHECK (experience_awarded >= 0),
  gold_awarded INTEGER NOT NULL CHECK (gold_awarded >= 0),
  completed_at TEXT NOT NULL,
  FOREIGN KEY (quest_id) REFERENCES quests (id),
  FOREIGN KEY (player_id) REFERENCES players (id)
);

CREATE INDEX IF NOT EXISTS idx_quest_completions_player ON quest_completions (player_id);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  rarity TEXT NOT NULL CHECK (
    rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary')
  ),
  slot TEXT CHECK (slot IS NULL OR slot IN ('weapon', 'armor', 'accessory')),
  strength_bonus INTEGER NOT NULL DEFAULT 0 CHECK (strength_bonus >= 0),
  vitality_bonus INTEGER NOT NULL DEFAULT 0 CHECK (vitality_bonus >= 0),
  intelligence_bonus INTEGER NOT NULL DEFAULT 0 CHECK (intelligence_bonus >= 0),
  agility_bonus INTEGER NOT NULL DEFAULT 0 CHECK (agility_bonus >= 0),
  wisdom_bonus INTEGER NOT NULL DEFAULT 0 CHECK (wisdom_bonus >= 0),
  gold_value INTEGER NOT NULL DEFAULT 0 CHECK (gold_value >= 0)
);

CREATE TABLE IF NOT EXISTS inventory_entries (
  id TEXT PRIMARY KEY NOT NULL,
  player_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  acquired_at TEXT NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players (id),
  FOREIGN KEY (item_id) REFERENCES items (id)
);

CREATE INDEX IF NOT EXISTS idx_inventory_player ON inventory_entries (player_id);

CREATE TABLE IF NOT EXISTS equipment (
  player_id TEXT PRIMARY KEY NOT NULL,
  weapon_item_id TEXT,
  armor_item_id TEXT,
  accessory_item_id TEXT,
  FOREIGN KEY (player_id) REFERENCES players (id),
  FOREIGN KEY (weapon_item_id) REFERENCES items (id),
  FOREIGN KEY (armor_item_id) REFERENCES items (id),
  FOREIGN KEY (accessory_item_id) REFERENCES items (id)
);

CREATE TABLE IF NOT EXISTS character_skills (
  character_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (character_id, skill_id),
  FOREIGN KEY (character_id) REFERENCES characters (id)
);

CREATE TABLE IF NOT EXISTS unlocked_achievements (
  player_id TEXT NOT NULL,
  achievement_id TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (player_id, achievement_id),
  FOREIGN KEY (player_id) REFERENCES players (id)
);
`;

export const MIGRATION_V2 = `
BEGIN;
ALTER TABLE players ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0;
UPDATE players SET onboarding_completed = 1;

CREATE TABLE characters_next (
  id TEXT PRIMARY KEY NOT NULL,
  player_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  class_id TEXT CHECK (
    class_id IS NULL OR class_id IN ('warrior', 'mage', 'assassin', 'ranger', 'rogue', 'cleric')
  ),
  avatar_id TEXT CHECK (
    avatar_id IS NULL OR avatar_id IN ('crest', 'wolf', 'raven', 'flame', 'moon', 'stag')
  ),
  level INTEGER NOT NULL CHECK (level >= 1),
  experience INTEGER NOT NULL CHECK (experience >= 0),
  unspent_stat_points INTEGER NOT NULL CHECK (unspent_stat_points >= 0),
  strength INTEGER NOT NULL CHECK (strength >= 0),
  vitality INTEGER NOT NULL CHECK (vitality >= 0),
  intelligence INTEGER NOT NULL CHECK (intelligence >= 0),
  agility INTEGER NOT NULL CHECK (agility >= 0),
  wisdom INTEGER NOT NULL CHECK (wisdom >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players (id)
);

INSERT INTO characters_next (
  id, player_id, name, class_id, avatar_id, level, experience, unspent_stat_points,
  strength, vitality, intelligence, agility, wisdom, created_at, updated_at
)
SELECT
  id, player_id, name, class_id, NULL, level, experience, unspent_stat_points,
  strength, vitality, intelligence, agility, wisdom, created_at, updated_at
FROM characters;

DROP TABLE characters;
ALTER TABLE characters_next RENAME TO characters;

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

PRAGMA user_version = 2;
COMMIT;
`;

export const MIGRATION_V3 = `
BEGIN;

ALTER TABLE quests ADD COLUMN quest_type TEXT NOT NULL DEFAULT 'side'
  CHECK (quest_type IN ('main', 'side', 'daily', 'weekly'));
ALTER TABLE quests ADD COLUMN parent_quest_id TEXT REFERENCES quests (id);
ALTER TABLE quests ADD COLUMN due_on TEXT;
ALTER TABLE quests ADD COLUMN recurrence TEXT NOT NULL DEFAULT 'none'
  CHECK (recurrence IN ('none', 'daily', 'weekly'));
ALTER TABLE quests ADD COLUMN is_required INTEGER NOT NULL DEFAULT 0
  CHECK (is_required IN (0, 1));
ALTER TABLE quests ADD COLUMN archived_at TEXT;

CREATE TABLE IF NOT EXISTS quest_occurrences (
  id TEXT PRIMARY KEY NOT NULL,
  quest_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  experience_reward INTEGER NOT NULL CHECK (experience_reward >= 0),
  gold_reward INTEGER NOT NULL CHECK (gold_reward >= 0),
  created_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (quest_id) REFERENCES quests (id),
  UNIQUE (quest_id, period_key)
);

CREATE INDEX IF NOT EXISTS idx_quest_occurrences_quest ON quest_occurrences (quest_id);

ALTER TABLE quest_completions ADD COLUMN occurrence_id TEXT REFERENCES quest_occurrences (id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_quest_completions_once
  ON quest_completions (quest_id)
  WHERE occurrence_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_quest_completions_occurrence
  ON quest_completions (occurrence_id)
  WHERE occurrence_id IS NOT NULL;

PRAGMA user_version = 3;
COMMIT;
`;

export const MIGRATION_V4 = `
BEGIN;

ALTER TABLE quests ADD COLUMN source TEXT NOT NULL DEFAULT 'custom'
  CHECK (source IN ('system', 'custom'));
ALTER TABLE quests ADD COLUMN template_id TEXT;
ALTER TABLE quests ADD COLUMN assigned_period TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_quests_system_template
  ON quests (template_id)
  WHERE source = 'system' AND template_id IS NOT NULL;

PRAGMA user_version = 4;
COMMIT;
`;

export const MIGRATION_V5 = `
BEGIN;

ALTER TABLE quest_completions ADD COLUMN base_experience INTEGER NOT NULL DEFAULT 0;
ALTER TABLE quest_completions ADD COLUMN bonus_experience INTEGER NOT NULL DEFAULT 0;
ALTER TABLE quest_completions ADD COLUMN bonus_lines TEXT NOT NULL DEFAULT '[]';

UPDATE quest_completions
SET base_experience = experience_awarded,
    bonus_experience = 0,
    bonus_lines = '[]';

CREATE TABLE quests_next (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'health', 'fitness', 'learning', 'work',
      'mindfulness', 'social', 'creative', 'exploration', 'home'
    )
  ),
  difficulty TEXT NOT NULL CHECK (
    difficulty IN ('trivial', 'easy', 'normal', 'hard', 'epic', 'legendary')
  ),
  status TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  experience_reward INTEGER NOT NULL CHECK (experience_reward >= 0),
  gold_reward INTEGER NOT NULL CHECK (gold_reward >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  quest_type TEXT NOT NULL CHECK (quest_type IN ('main', 'side', 'daily', 'weekly')),
  parent_quest_id TEXT,
  due_on TEXT,
  recurrence TEXT NOT NULL CHECK (recurrence IN ('none', 'daily', 'weekly')),
  is_required INTEGER NOT NULL CHECK (is_required IN (0, 1)),
  archived_at TEXT,
  source TEXT NOT NULL CHECK (source IN ('system', 'custom')),
  template_id TEXT,
  assigned_period TEXT
);

INSERT INTO quests_next (
  id, title, description, category, difficulty, status, experience_reward, gold_reward,
  created_at, updated_at, completed_at, quest_type, parent_quest_id, due_on, recurrence,
  is_required, archived_at, source, template_id, assigned_period
)
SELECT
  id, title, description, category, difficulty, status, experience_reward, gold_reward,
  created_at, updated_at, completed_at, quest_type, parent_quest_id, due_on, recurrence,
  is_required, archived_at, source, template_id, assigned_period
FROM quests;

DROP TABLE quests;
ALTER TABLE quests_next RENAME TO quests;

CREATE INDEX IF NOT EXISTS idx_quests_status ON quests (status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_quests_system_template
  ON quests (template_id)
  WHERE source = 'system' AND template_id IS NOT NULL;

PRAGMA user_version = 5;
COMMIT;
`;

/** Seeds the fixed catalog and rejects duplicate ownership, cross-slot copies, and unowned equipment. */
export function migrationV6Sql(): string {
  return `
BEGIN;

${equipmentCatalogInsertSql()}

CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_unique_item
  ON inventory_entries (player_id, item_id);

CREATE TRIGGER IF NOT EXISTS equipment_distinct_insert
BEFORE INSERT ON equipment
WHEN (
    NEW.weapon_item_id IS NOT NULL
    AND NEW.weapon_item_id IN (NEW.armor_item_id, NEW.accessory_item_id)
  )
  OR (
    NEW.armor_item_id IS NOT NULL
    AND NEW.armor_item_id = NEW.accessory_item_id
  )
BEGIN
  SELECT RAISE(ABORT, 'slot_conflict');
END;

CREATE TRIGGER IF NOT EXISTS equipment_distinct_update
BEFORE UPDATE ON equipment
WHEN (
    NEW.weapon_item_id IS NOT NULL
    AND NEW.weapon_item_id IN (NEW.armor_item_id, NEW.accessory_item_id)
  )
  OR (
    NEW.armor_item_id IS NOT NULL
    AND NEW.armor_item_id = NEW.accessory_item_id
  )
BEGIN
  SELECT RAISE(ABORT, 'slot_conflict');
END;

CREATE TRIGGER IF NOT EXISTS equipment_owned_update
BEFORE UPDATE ON equipment
WHEN (
    NEW.weapon_item_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM inventory_entries
      WHERE player_id = NEW.player_id AND item_id = NEW.weapon_item_id
    )
  )
  OR (
    NEW.armor_item_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM inventory_entries
      WHERE player_id = NEW.player_id AND item_id = NEW.armor_item_id
    )
  )
  OR (
    NEW.accessory_item_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM inventory_entries
      WHERE player_id = NEW.player_id AND item_id = NEW.accessory_item_id
    )
  )
BEGIN
  SELECT RAISE(ABORT, 'not_owned');
END;

CREATE TRIGGER IF NOT EXISTS inventory_clear_equipment
BEFORE DELETE ON inventory_entries
BEGIN
  UPDATE equipment
  SET weapon_item_id = CASE WHEN weapon_item_id = OLD.item_id THEN NULL ELSE weapon_item_id END,
      armor_item_id = CASE WHEN armor_item_id = OLD.item_id THEN NULL ELSE armor_item_id END,
      accessory_item_id = CASE WHEN accessory_item_id = OLD.item_id THEN NULL ELSE accessory_item_id END
  WHERE player_id = OLD.player_id;
END;

PRAGMA user_version = 6;
COMMIT;
`;
}

/**
 * Copies existing achievement unlocks onto milestone rows without paying them again,
 * and snapshots the quest type, category, and period onto each completion.
 */
export function migrationV7Sql(): string {
  return `
BEGIN;

CREATE TABLE IF NOT EXISTS achievement_unlocks (
  player_id TEXT NOT NULL,
  achievement_id TEXT NOT NULL,
  milestone_id TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  gold_awarded INTEGER NOT NULL DEFAULT 0,
  experience_awarded INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, milestone_id),
  FOREIGN KEY (player_id) REFERENCES players (id)
);

INSERT OR IGNORE INTO achievement_unlocks (
  player_id, achievement_id, milestone_id, unlocked_at, gold_awarded, experience_awarded
)
SELECT
  player_id,
  CASE achievement_id
    WHEN 'seasoned' THEN 'first-steps'
    WHEN 'proven' THEN 'rising'
    ELSE achievement_id
  END,
  achievement_id,
  unlocked_at,
  0,
  0
FROM unlocked_achievements;

CREATE TABLE IF NOT EXISTS achievement_streaks (
  player_id TEXT PRIMARY KEY NOT NULL,
  daily_streak INTEGER NOT NULL DEFAULT 0,
  daily_last_period TEXT,
  weekly_streak INTEGER NOT NULL DEFAULT 0,
  weekly_last_period TEXT,
  FOREIGN KEY (player_id) REFERENCES players (id)
);

ALTER TABLE quest_completions ADD COLUMN quest_type TEXT;
ALTER TABLE quest_completions ADD COLUMN category TEXT;
ALTER TABLE quest_completions ADD COLUMN period_key TEXT;

UPDATE quest_completions
SET quest_type = (
  SELECT quests.quest_type FROM quests WHERE quests.id = quest_completions.quest_id
)
WHERE quest_type IS NULL;

UPDATE quest_completions
SET category = (
  SELECT quests.category FROM quests WHERE quests.id = quest_completions.quest_id
)
WHERE category IS NULL;

UPDATE quest_completions
SET period_key = (
  SELECT quest_occurrences.period_key
  FROM quest_occurrences
  WHERE quest_occurrences.id = quest_completions.occurrence_id
)
WHERE period_key IS NULL AND occurrence_id IS NOT NULL;

PRAGMA user_version = 7;
COMMIT;
`;
}

/** Campaign progress for the turn-based story loop. Independent of IRL Main Story quests. */
export function migrationV8Sql(): string {
  return `
BEGIN;

CREATE TABLE IF NOT EXISTS campaign_progress (
  player_id TEXT PRIMARY KEY NOT NULL,
  chapter_index INTEGER NOT NULL DEFAULT 1 CHECK (chapter_index >= 1),
  stages_cleared INTEGER NOT NULL DEFAULT 0 CHECK (stages_cleared >= 0),
  updated_at TEXT NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players (id)
);

PRAGMA user_version = 8;
COMMIT;
`;
}

/**
 * Skill tree currency, skill ranks, and equipped active loadout.
 * Existing character_skills rows stay unlocked at level 1. No new skills are auto-granted.
 * Existing characters receive 2 skill points per level already gained (after 1).
 */
export function migrationV9Sql(): string {
  return `
BEGIN;

ALTER TABLE characters ADD COLUMN unspent_skill_points INTEGER NOT NULL DEFAULT 0;
UPDATE characters SET unspent_skill_points = CASE WHEN level > 1 THEN 2 * (level - 1) ELSE 0 END;

ALTER TABLE character_skills ADD COLUMN skill_level INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS character_equipped_skills (
  character_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot >= 0 AND slot < 5),
  PRIMARY KEY (character_id, slot),
  UNIQUE (character_id, skill_id),
  FOREIGN KEY (character_id) REFERENCES characters (id)
);

PRAGMA user_version = 9;
COMMIT;
`;
}


