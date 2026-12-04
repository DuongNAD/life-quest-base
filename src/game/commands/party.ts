import {
  getShareSettings,
  insertPartyEvent,
  listMyParties,
  listPartyInvites,
  rpcCreateInvite,
  rpcCreateParty,
  rpcGetPartyBoard,
  rpcGetPartyOverview,
  rpcJoinParty,
  rpcLeaveParty,
  rpcSetWeeklyGoal,
  saveShareSettings,
  subscribePartyPings,
  type ShareSettingsInput,
} from '@/data/repositories/partyRepository';
import {
  normalizeInviteCode,
  normalizePartyName,
  normalizePartyNickname,
  PartyError,
  validateGoalCategory,
  validateWeeklyGoal,
} from '@/domain/services/partyService';
import type { Party, QuestCategory, ShareSettings } from '@/domain/types';
import { usePartyStore } from '@/stores/partyStore';

function toPartyError(error: unknown): PartyError {
  if (error instanceof PartyError) {
    return error;
  }
  const message = error instanceof Error ? error.message : 'Unexpected party error.';
  return new PartyError('unknown', message);
}

export async function refreshParty(partyId?: string): Promise<void> {
  const store = usePartyStore.getState();
  const targetId = partyId ?? store.activePartyId;
  if (!targetId) {
    return;
  }

  try {
    const [overview, board, invites] = await Promise.all([
      rpcGetPartyOverview(targetId),
      rpcGetPartyBoard(targetId),
      listPartyInvites(targetId),
    ]);
    usePartyStore.getState().setActivePartyData(targetId, overview, board, invites);
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function loadMyParties(): Promise<Party[]> {
  usePartyStore.getState().setLoading(true);
  usePartyStore.getState().setErrorCode(null);

  try {
    const [parties, shareSettings] = await Promise.all([listMyParties(), getShareSettings()]);
    const currentActiveId = usePartyStore.getState().activePartyId;
    const stillMember = parties.some((item) => item.id === currentActiveId);
    const nextActiveId = stillMember ? currentActiveId : (parties[0]?.id ?? null);

    usePartyStore.getState().setParties(parties);
    usePartyStore.getState().setShareSettings(shareSettings);
    usePartyStore.getState().setActivePartyId(nextActiveId);

    if (nextActiveId) {
      await refreshParty(nextActiveId);
    } else {
      usePartyStore.setState({ overview: null, board: [], invites: [] });
    }
    return parties;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  } finally {
    usePartyStore.getState().setLoading(false);
  }
}

export async function selectParty(partyId: string): Promise<void> {
  usePartyStore.getState().setActivePartyId(partyId);
  await refreshParty(partyId);
}

export async function createParty(input: {
  name: string;
  nickname: string;
  goalCategory: QuestCategory | null;
}): Promise<string> {
  try {
    const name = normalizePartyName(input.name);
    const nickname = normalizePartyNickname(input.nickname);
    const goalCategory = validateGoalCategory(input.goalCategory);

    const partyId = await rpcCreateParty(name, nickname, goalCategory);
    const parties = await listMyParties();
    usePartyStore.getState().setParties(parties);
    usePartyStore.getState().setActivePartyId(partyId);
    await refreshParty(partyId);
    return partyId;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function joinPartyByCode(input: {
  code: string;
  nickname: string;
}): Promise<string> {
  try {
    const code = normalizeInviteCode(input.code);
    const nickname = normalizePartyNickname(input.nickname);

    const partyId = await rpcJoinParty(code, nickname);
    const parties = await listMyParties();
    usePartyStore.getState().setParties(parties);
    usePartyStore.getState().setActivePartyId(partyId);
    await refreshParty(partyId);
    return partyId;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function createInvite(partyId: string): Promise<string> {
  try {
    const code = await rpcCreateInvite(partyId);
    await refreshParty(partyId);
    return code;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function leaveParty(partyId: string): Promise<void> {
  try {
    await rpcLeaveParty(partyId);
    const parties = await listMyParties();
    const nextActiveId = parties[0]?.id ?? null;
    usePartyStore.getState().setParties(parties);
    usePartyStore.getState().setActivePartyId(nextActiveId);
    if (nextActiveId) {
      await refreshParty(nextActiveId);
    } else {
      usePartyStore.setState({ overview: null, board: [], invites: [] });
    }
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function setWeeklyGoal(partyId: string, goal: number | null): Promise<void> {
  try {
    const validGoal = validateWeeklyGoal(goal);
    await rpcSetWeeklyGoal(partyId, validGoal);
    await refreshParty(partyId);
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function updateShareSettings(input: ShareSettingsInput): Promise<ShareSettings> {
  try {
    const saved = await saveShareSettings(input);
    usePartyStore.getState().setShareSettings(saved);
    const activePartyId = usePartyStore.getState().activePartyId;
    if (activePartyId) {
      await refreshParty(activePartyId);
    }
    return saved;
  } catch (error: unknown) {
    const partyError = toPartyError(error);
    usePartyStore.getState().setErrorCode(partyError.code);
    throw partyError;
  }
}

export async function recordPartyEvent(name: 'app_open' | 'board_viewed'): Promise<void> {
  try {
    await insertPartyEvent(name);
  } catch {
    // Best-effort analytics; never block user flow.
  }
}

export function watchPartyPings(partyId: string, onPing: () => void): () => void {
  return subscribePartyPings(partyId, onPing);
}