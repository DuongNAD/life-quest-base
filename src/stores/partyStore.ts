import { create } from 'zustand';

import type { PartyErrorCode } from '@/domain/services/partyService';
import type {
  Party,
  PartyBoardRow,
  PartyInvite,
  PartyOverview,
  ShareSettings,
} from '@/domain/types';

interface PartyState {
  parties: Party[];
  activePartyId: string | null;
  overview: PartyOverview | null;
  board: PartyBoardRow[];
  invites: PartyInvite[];
  shareSettings: ShareSettings | null;
  loading: boolean;
  errorCode: PartyErrorCode | null;
  setParties: (parties: Party[]) => void;
  setActivePartyId: (partyId: string | null) => void;
  setActivePartyData: (
    partyId: string,
    overview: PartyOverview,
    board: PartyBoardRow[],
    invites: PartyInvite[],
  ) => void;
  setShareSettings: (settings: ShareSettings | null) => void;
  setLoading: (loading: boolean) => void;
  setErrorCode: (errorCode: PartyErrorCode | null) => void;
  reset: () => void;
}

const initialState = {
  parties: [] as Party[],
  activePartyId: null as string | null,
  overview: null as PartyOverview | null,
  board: [] as PartyBoardRow[],
  invites: [] as PartyInvite[],
  shareSettings: null as ShareSettings | null,
  loading: false,
  errorCode: null as PartyErrorCode | null,
};

export const usePartyStore = create<PartyState>((set) => ({
  ...initialState,
  setParties: (parties) => set({ parties }),
  setActivePartyId: (activePartyId) => set({ activePartyId }),
  setActivePartyData: (activePartyId, overview, board, invites) =>
    set({ activePartyId, overview, board, invites, errorCode: null }),
  setShareSettings: (shareSettings) => set({ shareSettings }),
  setLoading: (loading) => set({ loading }),
  setErrorCode: (errorCode) => set({ errorCode }),
  reset: () => set(initialState),
}));