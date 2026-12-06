import { requireUserId, supabase } from '@/data/supabase/client';
import {
  parseOccasionChallenge,
  parseParty,
  parsePartyBoardRow,
  parsePartyBossAttack,
  parsePartyBossState,
  parsePartyBossStrikeResult,
  parsePartyInvite,
  parsePartyOverview,
  parsePartyQuestOffer,
  parsePartySignal,
  parsePartyStreakStatus,
  parsePartyWeeklyBadge,
  parseSeasonalCollectionItem,
  parseShareSettings,
} from '@/domain/schemas';
import { mapPartyRpcError, PartyError } from '@/domain/services/partyService';
import type { PartyWeeklySummaryInput } from '@/domain/services/partySummaryService';
import type {
  AssignableQuestDifficulty,
  CheerEmoji,
  OccasionChallenge,
  Party,
  PartyBoardRow,
  PartyBossAttack,
  PartyBossAttackKind,
  PartyBossState,
  PartyBossStrikeResult,
  PartyInvite,
  PartyOverview,
  PartyQuestOffer,
  PartySignal,
  PartyStreakStatus,
  PartyWeeklyBadge,
  QuestCategory,
  SeasonalCollectionItem,
  ShareSettings,
} from '@/domain/types';

interface PartyRow {
  id: string;
  name: string;
  owner_id: string;
  goal_category: string | null;
  occasion_id?: string | null;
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
  streak_days?: number | null;
  can_recover_streak?: boolean;
  can_be_vouched?: boolean;
  today_moment_path?: string | null;
  today_cheer_count?: number;
  allow_nudges?: boolean;
  nudged_by_me_today?: boolean;
  weapon_item_id?: string | null;
  armor_item_id?: string | null;
  accessory_item_id?: string | null;
  allow_quest_assign?: boolean;
}

interface PartyOverviewRowRaw {
  name: string;
  goal_category: string | null;
  occasion_id?: string | null;
  member_count: number;
  max_members: number;
  weekly_goal: number | null;
  team_week_done: number;
  my_invite_count: number;
  is_owner: boolean;
  weekly_badge_key?: string | null;
  unity_today?: boolean;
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
  share_streak?: boolean;
  allow_nudges?: boolean;
  allow_quest_assign?: boolean;
  updated_at: string;
}

interface OccasionChallengeRow {
  id: string;
  title_key: string;
  description_key: string;
  badge_key: string;
  suggested_months: number[];
  default_category: string | null;
  target_quests: number;
  min_active_days: number;
  icon: string;
  accent_color: string;
}

interface PartyWeeklyBadgeRow {
  party_id: string;
  party_name: string;
  week_start: string;
  badge_key: string;
  occasion_id: string | null;
  goal_target: number;
  earned_at: string;
}

interface SeasonalCollectionRow {
  item_id: string;
  season_key: string;
  sort_order: number;
  title_key: string;
  drop_source: string;
  item_kind: string;
  icon: string;
  accent_color: string;
  earned_day: string | null;
  earned_at: string | null;
}

interface PartyStreakStatusRow {
  party_id: string;
  current_streak: number;
  best_streak: number;
  last_active_day: string | null;
  season_key: string;
  recoveries_left: number;
  max_recoveries: number;
  next_recovery_in_days: number;
  can_recover: boolean;
  vouched_this_season: boolean;
}

interface PartySignalRow {
  id: number;
  kind: string;
  emoji_code: string | null;
  from_nickname: string;
  to_nickname: string;
  is_for_me: boolean;
  created_at: string;
}

export interface ShareSettingsInput {
  shareToday: boolean;
  shareWeek: boolean;
  shareCharacter: boolean;
  showRank: boolean;
  shareStreak: boolean;
  allowNudges: boolean;
  allowQuestAssign: boolean;
}

interface PartyBossStateRow {
  boss_id: string;
  party_id: string;
  week_start: string;
  boss_key: string;
  tier: string;
  max_hp: number;
  current_hp: number;
  shield_stacks: number;
  mage_empower_pending: boolean;
  mage_empower_by: string | null;
  mage_empower_from_nickname: string | null;
  status: string;
  gold_reward: number;
  defeated_at: string | null;
  earned_today: number;
  used_today: number;
  charges_left: number;
  my_damage_dealt: number;
  my_damage_cap: number;
  has_delegated_combo: boolean;
}

interface PartyBossAttackRow {
  id: number;
  user_id: string;
  nickname: string;
  attack_kind: string;
  class_id: string | null;
  weapon_item_id: string | null;
  damage: number;
  is_crit: boolean;
  synergy_tag: string | null;
  delegated_combo: boolean;
  created_at: string;
}

interface PartyBossStrikeRow {
  damage: number;
  is_crit: boolean;
  synergy_tag: string | null;
  delegated_combo: boolean;
  boss_remaining_hp: number;
  boss_defeated: boolean;
  gold_awarded: number;
}

interface PartyQuestOfferRow {
  id: string;
  party_id: string;
  from_user_id: string;
  from_nickname: string;
  to_user_id: string;
  to_nickname: string;
  is_incoming: boolean;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  due_on: string | null;
  status: string;
  accepted_quest_id: string | null;
  created_at: string;
  responded_at: string | null;
  completed_at: string | null;
}

const MOMENTS_BUCKET = 'party-moments';
const MOMENT_SIGNED_URL_SECONDS = 3600;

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
    occasionId: row.occasion_id ?? null,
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
    streakDays: row.streak_days ?? null,
    canRecoverStreak: row.can_recover_streak ?? false,
    canBeVouched: row.can_be_vouched ?? false,
    todayMomentPath: row.today_moment_path ?? null,
    todayCheerCount: row.today_cheer_count ?? 0,
    allowNudges: row.allow_nudges ?? true,
    nudgedByMeToday: row.nudged_by_me_today ?? false,
    weaponItemId: row.weapon_item_id ?? null,
    armorItemId: row.armor_item_id ?? null,
    accessoryItemId: row.accessory_item_id ?? null,
    allowQuestAssign: row.allow_quest_assign ?? true,
  });
}

function toOverview(row: PartyOverviewRowRaw): PartyOverview {
  return parsePartyOverview({
    name: row.name,
    goalCategory: row.goal_category,
    occasionId: row.occasion_id ?? null,
    memberCount: row.member_count,
    maxMembers: row.max_members,
    weeklyGoal: row.weekly_goal,
    teamWeekDone: row.team_week_done,
    myInviteCount: row.my_invite_count,
    isOwner: row.is_owner,
    weeklyBadgeKey: row.weekly_badge_key ?? null,
    unityToday: row.unity_today ?? false,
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
    shareStreak: row.share_streak ?? true,
    allowNudges: row.allow_nudges ?? true,
    allowQuestAssign: row.allow_quest_assign ?? true,
    updatedAt: row.updated_at,
  });
}

function toBossState(row: PartyBossStateRow): PartyBossState {
  return parsePartyBossState({
    bossId: row.boss_id,
    partyId: row.party_id,
    weekStart: row.week_start,
    bossKey: row.boss_key,
    tier: row.tier,
    maxHp: row.max_hp,
    currentHp: row.current_hp,
    shieldStacks: row.shield_stacks,
    mageEmpowerPending: row.mage_empower_pending,
    mageEmpowerBy: row.mage_empower_by,
    mageEmpowerFromNickname: row.mage_empower_from_nickname,
    status: row.status,
    goldReward: row.gold_reward,
    defeatedAt: row.defeated_at,
    earnedToday: row.earned_today,
    usedToday: row.used_today,
    chargesLeft: row.charges_left,
    myDamageDealt: row.my_damage_dealt,
    myDamageCap: row.my_damage_cap,
    hasDelegatedCombo: row.has_delegated_combo,
  });
}

function toBossAttack(row: PartyBossAttackRow): PartyBossAttack {
  return parsePartyBossAttack({
    id: row.id,
    userId: row.user_id,
    nickname: row.nickname,
    attackKind: row.attack_kind,
    classId: row.class_id,
    weaponItemId: row.weapon_item_id,
    damage: row.damage,
    isCrit: row.is_crit,
    synergyTag: row.synergy_tag,
    delegatedCombo: row.delegated_combo,
    createdAt: row.created_at,
  });
}

function toBossStrikeResult(row: PartyBossStrikeRow): PartyBossStrikeResult {
  return parsePartyBossStrikeResult({
    damage: row.damage,
    isCrit: row.is_crit,
    synergyTag: row.synergy_tag,
    delegatedCombo: row.delegated_combo,
    bossRemainingHp: row.boss_remaining_hp,
    bossDefeated: row.boss_defeated,
    goldAwarded: row.gold_awarded,
  });
}

function toQuestOffer(row: PartyQuestOfferRow): PartyQuestOffer {
  return parsePartyQuestOffer({
    id: row.id,
    partyId: row.party_id,
    fromUserId: row.from_user_id,
    fromNickname: row.from_nickname,
    toUserId: row.to_user_id,
    toNickname: row.to_nickname,
    isIncoming: row.is_incoming,
    title: row.title,
    description: row.description,
    category: row.category,
    difficulty: row.difficulty,
    dueOn: row.due_on,
    status: row.status,
    acceptedQuestId: row.accepted_quest_id,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
    completedAt: row.completed_at,
  });
}

function toOccasion(row: OccasionChallengeRow): OccasionChallenge {
  return parseOccasionChallenge({
    id: row.id,
    titleKey: row.title_key,
    descriptionKey: row.description_key,
    badgeKey: row.badge_key,
    suggestedMonths: row.suggested_months,
    defaultCategory: row.default_category,
    targetQuests: row.target_quests,
    minActiveDays: row.min_active_days,
    icon: row.icon,
    accentColor: row.accent_color,
  });
}

function toWeeklyBadge(row: PartyWeeklyBadgeRow): PartyWeeklyBadge {
  return parsePartyWeeklyBadge({
    partyId: row.party_id,
    partyName: row.party_name,
    weekStart: row.week_start,
    badgeKey: row.badge_key,
    occasionId: row.occasion_id,
    goalTarget: row.goal_target,
    earnedAt: row.earned_at,
  });
}

function toCollectionItem(row: SeasonalCollectionRow): SeasonalCollectionItem {
  return parseSeasonalCollectionItem({
    itemId: row.item_id,
    seasonKey: row.season_key,
    sortOrder: row.sort_order,
    titleKey: row.title_key,
    dropSource: row.drop_source,
    itemKind: row.item_kind,
    icon: row.icon,
    accentColor: row.accent_color,
    earnedDay: row.earned_day,
    earnedAt: row.earned_at,
  });
}

function toStreakStatus(row: PartyStreakStatusRow): PartyStreakStatus {
  return parsePartyStreakStatus({
    partyId: row.party_id,
    currentStreak: row.current_streak,
    bestStreak: row.best_streak,
    lastActiveDay: row.last_active_day,
    seasonKey: row.season_key,
    recoveriesLeft: row.recoveries_left,
    maxRecoveries: row.max_recoveries,
    nextRecoveryInDays: row.next_recovery_in_days,
    canRecover: row.can_recover,
    vouchedThisSeason: row.vouched_this_season,
  });
}

function toSignal(row: PartySignalRow): PartySignal {
  return parsePartySignal({
    id: row.id,
    kind: row.kind,
    emojiCode: row.emoji_code,
    fromNickname: row.from_nickname,
    toNickname: row.to_nickname,
    isForMe: row.is_for_me,
    createdAt: row.created_at,
  });
}

export async function listMyParties(): Promise<Party[]> {
  const { data, error } = await supabase
    .from('parties')
    .select('id, name, owner_id, goal_category, occasion_id, max_members, weekly_goal, created_at')
    .order('created_at', { ascending: false });

  if (error && error.message.includes('occasion_id')) {
    const fallback = await supabase
      .from('parties')
      .select('id, name, owner_id, goal_category, max_members, weekly_goal, created_at')
      .order('created_at', { ascending: false });
    throwIfPartyError(fallback.error, 'Could not load parties.');
    return (fallback.data ?? []).map((row) => toParty(row as PartyRow));
  }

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

export async function listOccasionChallenges(): Promise<OccasionChallenge[]> {
  const { data, error } = await supabase
    .from('occasion_challenges')
    .select(
      'id, title_key, description_key, badge_key, suggested_months, default_category, target_quests, min_active_days, icon, accent_color',
    )
    .eq('active', true);
  if (error) {
    return [];
  }
  return (data ?? []).map((row) => toOccasion(row as OccasionChallengeRow));
}

export async function rpcCreateParty(
  name: string,
  nickname: string,
  goalCategory: QuestCategory | null,
  weeklyGoal: number | null = null,
  occasionId: string | null = null,
): Promise<string> {
  const params =
    weeklyGoal !== null || occasionId !== null
      ? {
          p_name: name,
          p_nickname: nickname,
          p_goal_category: goalCategory,
          p_weekly_goal: weeklyGoal,
          p_occasion_id: occasionId,
        }
      : {
          p_name: name,
          p_nickname: nickname,
          p_goal_category: goalCategory,
        };
  const { data, error } = await supabase.rpc('create_party', params);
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

export async function rpcSetWeeklyGoal(
  partyId: string,
  goal: number | null,
  occasionId: string | null = null,
): Promise<void> {
  const params =
    occasionId !== null
      ? {
          p_party: partyId,
          p_goal: goal,
          p_occasion_id: occasionId,
        }
      : {
          p_party: partyId,
          p_goal: goal,
        };
  const { error } = await supabase.rpc('set_weekly_goal', params);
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

export async function rpcGetMySeasonalCollection(
  seasonKey: string | null = null,
): Promise<SeasonalCollectionItem[]> {
  const { data, error } = await supabase.rpc('get_my_seasonal_collection', {
    p_season_key: seasonKey,
  });
  if (error) {
    return [];
  }
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toCollectionItem(row as SeasonalCollectionRow));
}

export async function rpcGetMyStreakStatus(partyId: string): Promise<PartyStreakStatus | null> {
  const { data, error } = await supabase.rpc('get_my_streak_status', {
    p_party: partyId,
  });
  if (error) {
    return null;
  }
  const raw: unknown = data;
  const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const first = rows[0] as PartyStreakStatusRow | undefined;
  return first ? toStreakStatus(first) : null;
}

export async function rpcRecoverMyStreak(partyId: string): Promise<number> {
  const { data, error } = await supabase.rpc('recover_my_streak', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not recover streak.');
  return typeof data === 'number' ? data : 0;
}

export async function rpcVouchTeammateStreak(
  partyId: string,
  targetUserId: string,
): Promise<number> {
  const { data, error } = await supabase.rpc('vouch_teammate_streak', {
    p_party: partyId,
    p_target: targetUserId,
  });
  throwIfPartyError(error, 'Could not vouch teammate streak.');
  return typeof data === 'number' ? data : 0;
}

export async function rpcSendPartyCheer(
  partyId: string,
  toUserId: string,
  emoji: CheerEmoji,
): Promise<void> {
  const { error } = await supabase.rpc('send_party_cheer', {
    p_party: partyId,
    p_to_user: toUserId,
    p_emoji: emoji,
  });
  throwIfPartyError(error, 'Could not send cheer.');
}

export async function rpcSendPartyNudge(partyId: string, toUserId: string): Promise<void> {
  const { error } = await supabase.rpc('send_party_nudge', {
    p_party: partyId,
    p_to_user: toUserId,
  });
  throwIfPartyError(error, 'Could not send nudge.');
}

export async function rpcGetPartySignals(partyId: string): Promise<PartySignal[]> {
  const { data, error } = await supabase.rpc('get_party_signals', {
    p_party: partyId,
  });
  if (error) {
    return [];
  }
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toSignal(row as PartySignalRow));
}

export async function rpcGetPartyBadges(
  partyId: string | null = null,
): Promise<PartyWeeklyBadge[]> {
  const { data, error } = await supabase.rpc('get_party_badges', {
    p_party: partyId,
  });
  if (error) {
    return [];
  }
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toWeeklyBadge(row as PartyWeeklyBadgeRow));
}

export async function uploadMomentObject(
  storagePath: string,
  body: Blob | ArrayBuffer,
  contentType: string,
): Promise<void> {
  const { error } = await supabase.storage.from(MOMENTS_BUCKET).upload(storagePath, body, {
    contentType,
    upsert: true,
  });
  if (error) {
    throw new PartyError('moment_upload_failed', error.message || 'Moment upload failed.');
  }
}

export async function rpcRecordPartyMoment(partyId: string, storagePath: string): Promise<string> {
  const { data, error } = await supabase.rpc('record_party_moment', {
    p_party: partyId,
    p_storage_path: storagePath,
  });
  throwIfPartyError(error, 'Could not save moment.');
  const raw: unknown = data;
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new PartyError('unknown', 'Invalid moment id returned.');
  }
  return raw;
}

export async function rpcDeletePartyMoment(partyId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_party_moment', {
    p_party: partyId,
  });
  throwIfPartyError(error, 'Could not delete moment.');
}

export async function createSignedMomentUrls(
  paths: readonly string[],
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((path) => path.length > 0))];
  if (unique.length === 0) {
    return {};
  }

  const { data, error } = await supabase.storage
    .from(MOMENTS_BUCKET)
    .createSignedUrls(unique, MOMENT_SIGNED_URL_SECONDS);
  if (error || !data) {
    return {};
  }

  const mapped: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      mapped[item.path] = item.signedUrl;
    }
  }
  return mapped;
}

export async function getShareSettings(): Promise<ShareSettings | null> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from('share_settings')
    .select(
      'user_id, share_today, share_week, share_character, show_rank, share_streak, allow_nudges, allow_quest_assign, updated_at',
    )
    .eq('user_id', userId)
    .maybeSingle();

  if (error && error.message.includes('allow_quest_assign')) {
    const mid = await supabase
      .from('share_settings')
      .select(
        'user_id, share_today, share_week, share_character, show_rank, share_streak, allow_nudges, updated_at',
      )
      .eq('user_id', userId)
      .maybeSingle();
    if (!mid.error) {
      return mid.data ? toShareSettings(mid.data as ShareSettingsRow) : null;
    }
  }

  if (error && (error.message.includes('share_streak') || error.message.includes('allow_quest_assign'))) {
    const fallback = await supabase
      .from('share_settings')
      .select('user_id, share_today, share_week, share_character, show_rank, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    throwIfPartyError(fallback.error, 'Could not load share settings.');
    return fallback.data ? toShareSettings(fallback.data as ShareSettingsRow) : null;
  }

  throwIfPartyError(error, 'Could not load share settings.');
  return data ? toShareSettings(data as ShareSettingsRow) : null;
}

export async function saveShareSettings(input: ShareSettingsInput): Promise<ShareSettings> {
  const userId = await requireUserId();
  const updatedAt = new Date().toISOString();
  const payload = {
    user_id: userId,
    share_today: input.shareToday,
    share_week: input.shareWeek,
    share_character: input.shareCharacter,
    show_rank: input.showRank,
    share_streak: input.shareStreak,
    allow_nudges: input.allowNudges,
    allow_quest_assign: input.allowQuestAssign,
    updated_at: updatedAt,
  };
  const { data, error } = await supabase
    .from('share_settings')
    .upsert(payload, { onConflict: 'user_id' })
    .select(
      'user_id, share_today, share_week, share_character, show_rank, share_streak, allow_nudges, allow_quest_assign, updated_at',
    )
    .single();

  if (error && error.message.includes('allow_quest_assign')) {
    const mid = await supabase
      .from('share_settings')
      .upsert(
        {
          user_id: userId,
          share_today: input.shareToday,
          share_week: input.shareWeek,
          share_character: input.shareCharacter,
          show_rank: input.showRank,
          share_streak: input.shareStreak,
          allow_nudges: input.allowNudges,
          updated_at: updatedAt,
        },
        { onConflict: 'user_id' },
      )
      .select(
        'user_id, share_today, share_week, share_character, show_rank, share_streak, allow_nudges, updated_at',
      )
      .single();
    if (!mid.error) {
      return toShareSettings(mid.data as ShareSettingsRow);
    }
  }

  if (error && (error.message.includes('share_streak') || error.message.includes('allow_quest_assign'))) {
    const fallback = await supabase
      .from('share_settings')
      .upsert(
        {
          user_id: userId,
          share_today: input.shareToday,
          share_week: input.shareWeek,
          share_character: input.shareCharacter,
          show_rank: input.showRank,
          updated_at: updatedAt,
        },
        { onConflict: 'user_id' },
      )
      .select('user_id, share_today, share_week, share_character, show_rank, updated_at')
      .single();
    throwIfPartyError(fallback.error, 'Could not save share settings.');
    return toShareSettings(fallback.data as ShareSettingsRow);
  }

  throwIfPartyError(error, 'Could not save share settings.');
  return toShareSettings(data as ShareSettingsRow);
}

export async function rpcGetPartyBossState(partyId: string): Promise<PartyBossState | null> {
  const { data, error } = await supabase.rpc('get_party_boss_state', {
    p_party: partyId,
  });
  if (error) {
    return null;
  }
  const raw: unknown = data;
  const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const first = rows[0] as PartyBossStateRow | undefined;
  return first ? toBossState(first) : null;
}

export async function rpcGetPartyBossAttacks(
  partyId: string,
  limit = 12,
): Promise<PartyBossAttack[]> {
  const { data, error } = await supabase.rpc('get_party_boss_attacks', {
    p_party: partyId,
    p_limit: limit,
  });
  if (error) {
    return [];
  }
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toBossAttack(row as PartyBossAttackRow));
}

export async function rpcStrikePartyBoss(
  partyId: string,
  attackKind: PartyBossAttackKind,
): Promise<PartyBossStrikeResult> {
  const { data, error } = await supabase.rpc('strike_party_boss', {
    p_party: partyId,
    p_attack_kind: attackKind,
  });
  throwIfPartyError(error, 'Could not strike party boss.');
  const raw: unknown = data;
  const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const first = rows[0] as PartyBossStrikeRow | undefined;
  if (!first) {
    throw new PartyError('unknown', 'No boss strike result returned.');
  }
  return toBossStrikeResult(first);
}

export async function rpcListPartyQuestOffers(partyId: string): Promise<PartyQuestOffer[]> {
  const { data, error } = await supabase.rpc('list_party_quest_offers', {
    p_party: partyId,
  });
  if (error) {
    return [];
  }
  const raw: unknown = data;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((row) => toQuestOffer(row as PartyQuestOfferRow));
}

export async function rpcSendPartyQuestOffer(input: {
  partyId: string;
  toUserId: string | null;
  title: string;
  description: string;
  category: QuestCategory;
  difficulty: AssignableQuestDifficulty;
  dueOn: string | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc('send_party_quest_offer', {
    p_party: input.partyId,
    p_to_user: input.toUserId,
    p_title: input.title,
    p_description: input.description,
    p_category: input.category,
    p_difficulty: input.difficulty,
    p_due_on: input.dueOn,
  });
  throwIfPartyError(error, 'Could not assign quest.');
  return typeof data === 'number' ? data : 1;
}

export async function rpcRespondPartyQuestOffer(
  offerId: string,
  accept: boolean,
): Promise<string | null> {
  const { data, error } = await supabase.rpc('respond_party_quest_offer', {
    p_offer_id: offerId,
    p_accept: accept,
  });
  throwIfPartyError(error, 'Could not respond to quest offer.');
  const raw: unknown = data;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

export async function insertPartyEvent(name: 'app_open' | 'board_viewed'): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from('app_events').insert({
    user_id: userId,
    name,
  });
  throwIfPartyError(error, 'Could not record event.');
}

export async function invokeWeeklySummaryFunction(
  metrics: PartyWeeklySummaryInput,
  language: 'en' | 'vi',
): Promise<unknown> {
  try {
    const { data, error } = await supabase.functions.invoke('party-weekly-summary', {
      body: { metrics, language },
    });
    if (error || !data || typeof data !== 'object') {
      return null;
    }
    const candidate = (data as { summary?: unknown }).summary;
    return candidate ?? null;
  } catch {
    return null;
  }
}

export async function currentPartyUserId(): Promise<string> {
  return requireUserId();
}

let pingSubscriptionSeq = 0;

export function subscribePartyPings(partyId: string, onPing: () => void): () => void {
  pingSubscriptionSeq += 1;
  const channel = supabase
    .channel(`party-pings:${partyId}:${pingSubscriptionSeq}`)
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
