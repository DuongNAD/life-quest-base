import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/ui/AppText';
import { Panel } from '@/components/ui/Panel';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { PASSIVE_EXPERIENCE_RATE } from '@/domain/rules';
import { skillsForClass } from '@/domain/services/skillService';
import type { Character, CharacterSkill } from '@/domain/types';
import { useLayoutMode } from '@/layout/useLayoutMode';
import { formatNumber } from '@/lib/format';
import { colors, spacing } from '@/theme';

const SKILL_ICONS = {
  discipline: 'shield-outline',
  endurance: 'barbell-outline',
  unbreakable: 'infinite-outline',
  insight: 'book-outline',
  'deep-understanding': 'library-outline',
  'arcane-insight': 'sparkles-outline',
  veil: 'eye-outline',
  'silent-momentum': 'flash-outline',
  'perfect-execution': 'checkmark-done-outline',
  trail: 'compass-outline',
  adaptability: 'color-palette-outline',
  pathfinder: 'map-outline',
} as const satisfies Record<string, keyof typeof Ionicons.glyphMap>;

interface SkillTreeProps {
  character: Character;
  unlocked: readonly CharacterSkill[];
}

export function SkillTree({ character, unlocked }: SkillTreeProps) {
  const { t } = useTranslation();
  const { mode } = useLayoutMode();
  const classSkills = skillsForClass(character.classId);
  const owned = new Set(unlocked.map((row) => row.skillId));
  const next = classSkills.find((skill) => !owned.has(skill.id));
  const percent = formatNumber(Math.round(PASSIVE_EXPERIENCE_RATE * 100));
  const className = character.classId
    ? t(`classes.${character.classId}.name`)
    : t('character.unchosen');

  return (
    <View style={styles.section}>
      <SectionHeader title={t('character.skills')} aside={className} />
      <Panel>
        {character.classId ? (
          <AppText variant="caption">{t(`classes.${character.classId}.description`)}</AppText>
        ) : null}
        {next ? (
          <AppText variant="caption">
            {t('character.skillProgress', {
              current: formatNumber(character.level),
              required: formatNumber(next.requiredLevel),
            })}
            {' · '}
            {t('character.skillLevelsUntil', {
              count: formatNumber(Math.max(0, next.requiredLevel - character.level)),
            })}
          </AppText>
        ) : classSkills.length > 0 ? (
          <AppText variant="caption">{t('character.skillTreeOpen')}</AppText>
        ) : (
          <AppText variant="caption">{t('character.skillEmpty')}</AppText>
        )}
        <View style={mode === 'desktop' ? styles.row : styles.stack}>
          {classSkills.map((skill) => {
            const open = owned.has(skill.id);
            const icon = SKILL_ICONS[skill.id as keyof typeof SKILL_ICONS] ?? 'ribbon-outline';
            return (
              <View key={skill.id} style={[styles.card, open ? styles.open : styles.sealed]}>
                <View style={styles.cardHeader}>
                  <Ionicons name={icon} size={22} color={open ? colors.goldBright : colors.faint} />
                  <AppText variant="label" color={open ? colors.sage : colors.faint}>
                    {open ? t('character.open') : t('character.sealed', { level: skill.requiredLevel })}
                  </AppText>
                </View>
                <AppText variant="heading" color={open ? colors.ivory : colors.muted}>
                  {t(`skills.${skill.id}.name`)}
                </AppText>
                <AppText variant="caption">{t(`skills.${skill.id}.description`)}</AppText>
                <AppText variant="caption" color={open ? colors.gold : colors.muted}>
                  {t(`skills.${skill.id}.effect`, { percent })}
                </AppText>
              </View>
            );
          })}
        </View>
      </Panel>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  stack: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sm,
  },
  card: {
    flex: 1,
    gap: spacing.xs,
    borderWidth: 1,
    padding: spacing.md,
    backgroundColor: colors.surfaceMuted,
    minWidth: 0,
  },
  open: {
    borderColor: colors.gold,
  },
  sealed: {
    borderColor: colors.line,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
