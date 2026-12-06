import type { PartyBossKey } from '@/domain/types';

export interface PartyBossDefinition {
  id: PartyBossKey;
  icon: 'flame-outline' | 'water-outline' | 'shield-outline' | 'flash-outline' | 'moon-outline';
  accentColor: string;
  titleKey: string;
  subtitleKey: string;
}

export const PARTY_BOSS_CATALOG: readonly PartyBossDefinition[] = [
  {
    id: 'ash_warden',
    icon: 'flame-outline',
    accentColor: '#D97A4A',
    titleKey: 'party.boss.catalog.ash_warden.title',
    subtitleKey: 'party.boss.catalog.ash_warden.subtitle',
  },
  {
    id: 'mire_hydra',
    icon: 'water-outline',
    accentColor: '#5BA882',
    titleKey: 'party.boss.catalog.mire_hydra.title',
    subtitleKey: 'party.boss.catalog.mire_hydra.subtitle',
  },
  {
    id: 'iron_colossus',
    icon: 'shield-outline',
    accentColor: '#A8B2C1',
    titleKey: 'party.boss.catalog.iron_colossus.title',
    subtitleKey: 'party.boss.catalog.iron_colossus.subtitle',
  },
  {
    id: 'storm_drake',
    icon: 'flash-outline',
    accentColor: '#D9B15F',
    titleKey: 'party.boss.catalog.storm_drake.title',
    subtitleKey: 'party.boss.catalog.storm_drake.subtitle',
  },
  {
    id: 'night_archon',
    icon: 'moon-outline',
    accentColor: '#9D7CE6',
    titleKey: 'party.boss.catalog.night_archon.title',
    subtitleKey: 'party.boss.catalog.night_archon.subtitle',
  },
];

const BY_KEY = new Map(PARTY_BOSS_CATALOG.map((entry) => [entry.id, entry]));

export function findPartyBoss(key: PartyBossKey): PartyBossDefinition {
  return BY_KEY.get(key) ?? PARTY_BOSS_CATALOG[0]!;
}
