import { PartyError } from '@/domain/services/partyService';
import {
  ASSIGNABLE_QUEST_DIFFICULTIES,
  QUEST_CATEGORIES,
  type AssignableQuestDifficulty,
  type CharacterStats,
  type PartyBossAttackKind,
  type PartyBossSynergyTag,
  type PartyBossTier,
  type QuestCategory,
  type StoredClassId,
} from '@/domain/types';

export const PARTY_BOSS_DAILY_CHARGE_CAP = 3;
export const PARTY_BOSS_CONTRIBUTION_CAP_RATIO = 0.4;
export const PARTY_OFFER_TITLE_MAX = 80;
export const PARTY_OFFER_DESC_MAX = 240;
export const PARTY_OFFER_DAILY_LIMIT = 3;

export interface BossScaleConfig {
  tier: PartyBossTier;
  maxHp: number;
  goldReward: number;
  contributionCap: number;
}

export function calculateBossMaxHp(memberCount: number): BossScaleConfig {
  const safeMembers = Math.max(1, Math.floor(memberCount));
  const tier: PartyBossTier = safeMembers <= 2 ? 'mini' : 'weekly';
  const maxHp =
    tier === 'mini'
      ? Math.max(220, safeMembers * 180)
      : Math.min(5000, Math.max(360, safeMembers * 240));
  const goldReward = 50 + safeMembers * 15;
  const contributionCap = Math.ceil(maxHp * PARTY_BOSS_CONTRIBUTION_CAP_RATIO);
  return { tier, maxHp, goldReward, contributionCap };
}

export interface PartyBossDamageInput {
  classId: StoredClassId | null;
  level: number;
  baseStats: CharacterStats;
  gearBonuses: CharacterStats;
  attackKind: PartyBossAttackKind;
  currentStreak: number;
  consumeMageEmpower: boolean;
  hasDelegatedCombo: boolean;
  remainingCap?: number;
  bossCurrentHp?: number;
}

export interface PartyBossDamagePreview {
  damage: number;
  gearPower: number;
  isCrit: boolean;
  synergyTag: PartyBossSynergyTag | null;
  delegatedCombo: boolean;
}

export function calculatePartyBossDamage(input: PartyBossDamageInput): PartyBossDamagePreview {
  const classId = input.classId ?? 'warrior';
  const level = Math.max(1, Math.floor(input.level));
  const effStr = input.baseStats.strength + input.gearBonuses.strength;
  const effVit = input.baseStats.vitality + input.gearBonuses.vitality;
  const effInt = input.baseStats.intelligence + input.gearBonuses.intelligence;
  const effAgi = input.baseStats.agility + input.gearBonuses.agility;
  const effWis = input.baseStats.wisdom + input.gearBonuses.wisdom;
  const gearPower =
    input.gearBonuses.strength +
    input.gearBonuses.vitality +
    input.gearBonuses.intelligence +
    input.gearBonuses.agility +
    input.gearBonuses.wisdom;

  let baseDamage: number;
  if (classId === 'mage') {
    baseDamage = 18 + effInt * 2 + effWis + gearPower * 2 + level * 2;
  } else if (classId === 'assassin' || classId === 'rogue') {
    baseDamage = 18 + effAgi * 2 + effStr + gearPower * 2 + level * 2;
  } else if (classId === 'ranger') {
    baseDamage = 18 + effAgi * 2 + effWis + gearPower * 2 + level * 2;
  } else {
    baseDamage = 18 + effStr * 2 + effVit + gearPower * 2 + level * 2;
  }

  let isCrit = false;
  let synergyTag: PartyBossSynergyTag | null = null;

  if (input.consumeMageEmpower) {
    baseDamage *= 1.2;
    synergyTag = 'mage_combo';
  }

  if (input.attackKind === 'skill') {
    if (classId === 'mage') {
      baseDamage *= 1.1;
      synergyTag = 'mage_empower';
    } else if (classId === 'assassin' || classId === 'rogue') {
      baseDamage *= 1.5;
      isCrit = true;
      synergyTag = 'assassin_crit';
    } else if (classId === 'ranger') {
      const streakPct = Math.min(30, Math.max(0, input.currentStreak) * 10);
      baseDamage *= 1 + streakPct / 100;
      synergyTag = 'ranger_streak';
    } else {
      baseDamage *= 1.15;
      synergyTag = 'warrior_guard';
    }
  }

  let delegatedCombo = false;
  if (input.hasDelegatedCombo) {
    baseDamage *= 1.25;
    delegatedCombo = true;
  }

  let finalDamage = Math.max(1, Math.round(baseDamage));
  if (typeof input.remainingCap === 'number') {
    finalDamage = Math.min(finalDamage, Math.max(1, input.remainingCap));
  }
  if (typeof input.bossCurrentHp === 'number') {
    finalDamage = Math.min(finalDamage, Math.max(1, input.bossCurrentHp));
  }

  return {
    damage: finalDamage,
    gearPower,
    isCrit,
    synergyTag,
    delegatedCombo,
  };
}

export interface ClassBossSkillMeta {
  nameKey: string;
  descKey: string;
  icon: 'shield-checkmark-outline' | 'sparkles-outline' | 'flash-outline' | 'locate-outline';
}

export function getClassBossSkillMeta(classId: StoredClassId | null): ClassBossSkillMeta {
  if (classId === 'mage') {
    return {
      nameKey: 'party.boss.skills.mage.name',
      descKey: 'party.boss.skills.mage.desc',
      icon: 'sparkles-outline',
    };
  }
  if (classId === 'assassin' || classId === 'rogue') {
    return {
      nameKey: 'party.boss.skills.assassin.name',
      descKey: 'party.boss.skills.assassin.desc',
      icon: 'flash-outline',
    };
  }
  if (classId === 'ranger') {
    return {
      nameKey: 'party.boss.skills.ranger.name',
      descKey: 'party.boss.skills.ranger.desc',
      icon: 'locate-outline',
    };
  }
  return {
    nameKey: 'party.boss.skills.warrior.name',
    descKey: 'party.boss.skills.warrior.desc',
    icon: 'shield-checkmark-outline',
  };
}

export interface QuestOfferDraftInput {
  toUserId: string | null;
  title: string;
  description: string;
  category: QuestCategory;
  difficulty: string;
  dueOn: string | null;
}

export interface ValidatedQuestOfferInput {
  toUserId: string | null;
  title: string;
  description: string;
  category: QuestCategory;
  difficulty: AssignableQuestDifficulty;
  dueOn: string | null;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validateQuestOfferInput(input: QuestOfferDraftInput): ValidatedQuestOfferInput {
  const title = input.title.trim();
  if (title.length < 1 || title.length > PARTY_OFFER_TITLE_MAX) {
    throw new PartyError('offer_title_invalid');
  }

  const description = input.description.trim().slice(0, PARTY_OFFER_DESC_MAX);

  if (!QUEST_CATEGORIES.includes(input.category)) {
    throw new PartyError('category_invalid');
  }

  if (!ASSIGNABLE_QUEST_DIFFICULTIES.includes(input.difficulty as AssignableQuestDifficulty)) {
    throw new PartyError('offer_difficulty_invalid');
  }

  const dueTrimmed = input.dueOn?.trim() ?? '';
  const dueOn = dueTrimmed.length > 0 && DATE_PATTERN.test(dueTrimmed) ? dueTrimmed : null;

  return {
    toUserId: input.toUserId?.trim() || null,
    title,
    description,
    category: input.category,
    difficulty: input.difficulty as AssignableQuestDifficulty,
    dueOn,
  };
}
