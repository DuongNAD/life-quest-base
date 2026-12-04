import {
  PARTY_INVITE_CODE_LENGTH,
  PARTY_NAME_MAX,
  PARTY_NAME_MIN,
  PARTY_NICKNAME_MAX,
  PARTY_NICKNAME_MIN,
  PARTY_WEEKLY_GOAL_MAX,
  PARTY_WEEKLY_GOAL_MIN,
} from '@/domain/rules';
import { QUEST_CATEGORIES, type QuestCategory } from '@/domain/types';

export const PARTY_ERROR_CODES = [
  'name_invalid',
  'nickname_invalid',
  'code_invalid',
  'goal_invalid',
  'category_invalid',
  'too_many_parties',
  'not_a_member',
  'invite_invalid',
  'invite_used_up',
  'party_full',
  'only_owner',
  'not_authenticated',
  'unknown',
] as const;

export type PartyErrorCode = (typeof PARTY_ERROR_CODES)[number];

export class PartyError extends Error {
  readonly code: PartyErrorCode;

  constructor(code: PartyErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PartyError';
    this.code = code;
  }
}

const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

export function normalizePartyName(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < PARTY_NAME_MIN || trimmed.length > PARTY_NAME_MAX) {
    throw new PartyError('name_invalid');
  }
  return trimmed;
}

export function normalizePartyNickname(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < PARTY_NICKNAME_MIN || trimmed.length > PARTY_NICKNAME_MAX) {
    throw new PartyError('nickname_invalid');
  }
  return trimmed;
}

export function normalizeInviteCode(raw: string): string {
  const normalized = raw.trim().toUpperCase();
  if (normalized.length !== PARTY_INVITE_CODE_LENGTH || !INVITE_CODE_PATTERN.test(normalized)) {
    throw new PartyError('code_invalid');
  }
  return normalized;
}

export function validateGoalCategory(category: QuestCategory | null): QuestCategory | null {
  if (category === null) {
    return null;
  }
  if (!QUEST_CATEGORIES.includes(category)) {
    throw new PartyError('category_invalid');
  }
  return category;
}

export function validateWeeklyGoal(goal: number | null): number | null {
  if (goal === null) {
    return null;
  }
  if (!Number.isInteger(goal) || goal < PARTY_WEEKLY_GOAL_MIN || goal > PARTY_WEEKLY_GOAL_MAX) {
    throw new PartyError('goal_invalid');
  }
  return goal;
}

const RPC_ERROR_TOKENS: readonly PartyErrorCode[] = [
  'too_many_parties',
  'not_a_member',
  'invite_invalid',
  'invite_used_up',
  'party_full',
  'only_owner',
  'not_authenticated',
];

export function mapPartyRpcError(message: string): PartyErrorCode {
  for (const token of RPC_ERROR_TOKENS) {
    if (message.includes(token)) {
      return token;
    }
  }
  return 'unknown';
}