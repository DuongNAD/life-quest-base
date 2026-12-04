import { useEffect } from 'react';

import { refreshParty, watchPartyPings } from '@/game/commands/party';

const PING_DEBOUNCE_MS = 400;

export function usePartyRealtime(partyId: string | null): void {
  useEffect(() => {
    if (!partyId) {
      return undefined;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;

    const unsubscribe = watchPartyPings(partyId, () => {
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        timer = null;
        void refreshParty(partyId).catch(() => undefined);
      }, PING_DEBOUNCE_MS);
    });

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
      unsubscribe();
    };
  }, [partyId]);
}