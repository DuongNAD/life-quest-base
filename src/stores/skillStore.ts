import { create } from 'zustand';

import type { CharacterSkill } from '@/domain/types';

interface SkillState {
  skills: CharacterSkill[];
  setSkills: (skills: CharacterSkill[]) => void;
}

export const useSkillStore = create<SkillState>((set) => ({
  skills: [],
  setSkills: (skills) => set({ skills }),
}));

interface SkillNoticeState {
  skillIds: string[];
  show: (skillIds: readonly string[]) => void;
  dismiss: () => void;
}

export const useSkillNoticeStore = create<SkillNoticeState>((set) => ({
  skillIds: [],
  show: (skillIds) => set({ skillIds: [...skillIds] }),
  dismiss: () => set({ skillIds: [] }),
}));
