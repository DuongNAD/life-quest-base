import { requireUserId, supabase } from '@/data/supabase/client';
import {
  parseParty,
  parsePartyBoardRow,
  parsePartyInvite,
  parsePartyOverview,
  parseShareSettings,
} from '@/domain/schemas';
import { mapPartyRpcError, PartyError } from '@/domain/services/partyService';
import type {
  Party,
  PartyBoardRow,
  PartyInvite,
  PartyOverview,
  QuestCategory,
  ShareSettings,
} from '@/domain/types';

interface PartyRow {
  id: string;
  name: string;
  owner_id: string;
  goal_category: string | null;
  max_members: number;
  weekly_goal: number | null;
  created_at: string;
}

interface PartyBoardRowRaw {
  user_id: string;
  nickname: string;
  is_me: boolean;
  class_id: string | null;
  level: number | null;
  today_done: number | null;
  week_active_days: number | null;
  week_done: number | null;
  week_rank: number | null;
}

interface PartyOverviewRowRaw {
  name: string;
  goal_category: string | null;
  member_count: number;
  max_members: number;
  weekly_goal: number | null;
  team_week_done: number;
  my_invite_count: number;
  is_owner: boolean;
}

interface PartyInviteRow {
  code: string;
  party_id: string;
  created_by: string;
  max_uses: number;
  uses: number;
  expires_at: string;
  created_at: string;
}

interface ShareSettingsRow {
  user_id: string;
  share_today: boolean;
  share_week: boolean;
  share_character: boolean;
  show_rank: boolean;
  updated_at: string;
}

export interface ShareSettingsInput {
  shareToday: boolean;
  shareWeek: boolean;
  shareCharacter: boolean;
  showRank: boolean;
}

function throwIfPartyError(error: { message: string } | null, fallback: string): void {
  if (!error) {
    return;
  }
  const code = mapPartyRpcError(error.message);
  throw new PartyError(code, error.message || fallback);
}

function toParty(row: PartyRow): Party {
  return parseParty({
    id: row.id,
    name: row.name,
    ownerId: row.owner_id,
    goalCategory: row.goal_category,
    maxMembers: row.max_members,
    weeklyGoal: row.weekly_goal,
    createdAt: row.created_at,
  });
}

function toBoardRow(row: PartyBoardRowRaw): PartyBoardRow {
  return parsePartyBoardRow({
    userId: row.user_id,
    nickname: row.nickname,
    isMe: row.is_me,
    classId: row.class_id,
    level: row.level,
    todayDone: row.today_done,
    weekActiveDays: row.week_active_days,
    weekDone: row.week_done,
    weekRank: row.week_rank,
  });
}

function toOverview(row: PartyOverviewRowRaw): PartyOverview {
  return parsePartyOverview({
    name: row.name,
    goalCategory: row.goal_category,
    memberCount: row.member_count,
    maxMembers: row.max_members,
    weeklyGoal: row.weekly_goal,
    teamWeekDone: row.team_week_done,
    myInviteCount: row.my_invite_count,
    isOwner: row.is_owner,
  });
}

function toInvite(row: PartyInviteRow): PartyInvite {
  return parsePartyInvite({
    code: row.code,
    partyId: row.party_id,
    createdBy: row.created_by,
    maxUses: row.max_uses,
    uses: row.uses,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  });
}

function toShareSettings(row: ShareSettingsRow): ShareSettings {
  return parseShareSettings({
    userId: row.user_id,
    shareToday: row.share_today,
    shareWeek: row.share_week,
    shareCharacter: row.share_character,
    showRank: row.show_rank,
    updatedAt: row.updated_at,
  });
}

export async function listMyParties(): Promise<Party[]> {
  const { data, error } = await supabase
    .from('parties')
    .select('id, name, owner_id, goal_category, max_members, weekly_goal, created_at')
    .order('created_at', { ascending: false });
  throwIfPartyError(error, 'Could not load parties.');
  return (data ?? []).map((row) => toParty(row as PartyRow));
}

export async function listPartyInvites(partyId: string): Promise<PartyInvite[]> {
  const { data, error } = await supabase
    .from('party_invites')
    .select('code, party_id, created_by, max_uses, uses, expires_at, created_at')
    .eq('party_id', partyId)
    .order('created_at', { ascending: false });
  throwIfPartyError(error, 'Could not load party invites.');
  return (data ?? []).map((row) => toInvite(row as PartyInviteRow));
}

export async function rpcCreateParty(
  name: string,
  nickname: string,
  goalCategory: QuestCategory | null,
): Promise<string> {
  const { data, error } = await supabase.rpc('create_party', {
    p_name: name,
    p_nickname: nickname,
    p_goal_category: goalCategory,
  });
  throwIfPartyError(error, 'Could not create party.');
  const raw: unknown = data;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new PartyError('unknown', 'Invalid party id returned.');
  }
  return raw;
}

export async function rpcCreateInvite(partyId: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_invite', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not create invite.');
  const raw: unknown = data;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new PartyError('unknown', 'Invalid invite code returned.');
  }
  return raw;
}

export async function rpcJoinParty(code: string, nickname: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_party', {
    p_code: code,
    p_nickname: nickname,
  });
  throwIfPartyError(error, 'Could not join party.');
  const raw: unknown = data;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new PartyError('unknown', 'Invalid party id returned.');
  }
  return raw;
}

export async function rpcLeaveParty(partyId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_party', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not leave party.');
}

export async function rpcSetWeeklyGoal(partyId: string, goal: number | null): Promise<void> {
  const { error } = await supabase.rpc('set_weekly_goal', {
    p_party: partyId,
    p_goal: goal,
  });
  throwIfPartyError(error, 'Could not set weekly goal.');
}

export async function rpcGetPartyBoard(partyId: string): Promise<PartyBoardRow[]> {
  const { data, error } = await supabase.rpc('get_party_board', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not load party board.');
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toBoardRow(row as PartyBoardRowRaw));
}

export async function rpcGetPartyOverview(partyId: string): Promise<PartyOverview> {
  const { data, error } = await supabase.rpc('get_party_overview', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not load party overview.');
  const raw: unknown = data;
  const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const first = rows[0] as PartyOverviewRowRaw | undefined;
  if (!first) {
    throw new PartyError('not_a_member', 'Party overview was empty.');
  }
  return toOverview(first);
}

export async function getShareSettings(): Promise<ShareSettings | null> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from('share_settings')
    .select('user_id, share_today, share_week, share_character, show_rank, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  throwIfPartyError(error, 'Could not load share settings.');
  return data ? toShareSettings(data as ShareSettingsRow) : null;
}

export async function saveShareSettings(input: ShareSettingsInput): Promise<ShareSettings> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from('share_settings')
    .upsert(
      {
        user_id: userId,
        share_today: input.shareToday,
        share_week: input.shareWeek,
        share_character: input.shareCharacter,
        show_rank: input.showRank,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('user_id, share_today, share_week, share_character, show_rank, updated_at')
    .single();
  throwIfPartyError(error, 'Could not save share settings.');
  return toShareSettings(data as ShareSettingsRow);
}

export async function insertPartyEvent(name: 'app_open' | 'board_viewed'): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from('app_events').insert({
    user_id: userId,
    name,
  });
  throwIfPartyError(error, 'Could not record event.');
}
export function subscribePartyPings(partyId: string, onPing: () => void): () => void {
  const channel = supabase
    .channel(`party-pings:${partyId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'party_pings',
        filter: `party_id=eq.${partyId}`,
      },
      () => {
        onPing();
      },
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}