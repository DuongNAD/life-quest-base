import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { CharacterMark } from '@/components/character/CharacterMark';
import { DestinationHeader } from '@/components/layout/DestinationHeader';
import { ResponsiveColumns } from '@/components/layout/ResponsiveColumns';
import { Panel, ProgressBar, Rule, Screen } from '@/components/ui';
import { AppText } from '@/components/ui/AppText';
import { experienceToAdvance } from '@/domain/services/levelService';
import { skillsForClass } from '@/domain/services/skillService';
import { AttributeAllocation } from '@/features/character/AttributeAllocation';
import { EquipmentBoard } from '@/features/character/EquipmentBoard';
import { ProfileEditor } from '@/features/character/ProfileEditor';
import { SkillTree } from '@/features/character/SkillTree';
import { formatNumber } from '@/lib/format';
import { useInventoryStore } from '@/stores/inventoryStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useSkillStore } from '@/stores/skillStore';
import { colors, spacing } from '@/theme';

export function CharacterScreen() {
  const { t } = useTranslation();
  const character = usePlayerStore((state) => state.character);
  const inventory = useInventoryStore((state) => state.inventory);
  const items = useInventoryStore((state) => state.items);
  const unlockedSkills = useSkillStore((state) => state.skills);

  if (!character || !inventory) {
    return (
      <Screen>
        <DestinationHeader
          eyebrow={t('character.eyebrow')}
          title={t('character.title')}
          subtitle={t('character.saveNotReady')}
        />
      </Screen>
    );
  }

  const required = experienceToAdvance(character.level);
  const className = character.classId
    ? t(`classes.${character.classId}.name`)
    : t('character.unchosen');
  const startingSkill = skillsForClass(character.classId).find((skill) => skill.requiredLevel === 1);

  const identity = (
    <Panel style={styles.identityPanel}>
      <View style={styles.identity}>
        <CharacterMark avatarId={character.avatarId} name={character.name} />
        <View style={styles.identityText}>
          <AppText variant="heading" numberOfLines={2}>
            {character.name}
          </AppText>
          <AppText variant="caption">{className}</AppText>
        </View>
        <View style={styles.level}>
          <AppText variant="label">{t('character.levelShort')}</AppText>
          <AppText variant="stat">{character.level}</AppText>
        </View>
      </View>
      <ProgressBar value={character.experience} max={required} />
      <AppText variant="caption">
        {t('character.expProgress', {
          current: formatNumber(character.experience),
          required: formatNumber(required),
        })}
      </AppText>
      {startingSkill ? (
        <View style={styles.skill}>
          <Rule />
          <AppText variant="label">{t('character.startingSkill')}</AppText>
          <AppText variant="heading">{t(`skills.${startingSkill.id}.name`)}</AppText>
          <AppText variant="caption">{t(`skills.${startingSkill.id}.description`)}</AppText>
        </View>
      ) : null}
    </Panel>
  );

  return (
    <Screen>
      <DestinationHeader
        eyebrow={t('character.eyebrow')}
        title={t('character.title')}
        subtitle={t('character.subtitle')}
      />
      <ResponsiveColumns
        main={
          <>
            {identity}
            <EquipmentBoard />
            <AttributeAllocation character={character} inventory={inventory} items={items} />
          </>
        }
        aside={
          <>
            <ProfileEditor character={character} />
            <SkillTree character={character} unlocked={unlockedSkills} />
          </>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identityPanel: {
    borderColor: colors.lineStrong,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  identityText: {
    flex: 1,
    flexShrink: 1,
    gap: spacing.xs,
  },
  level: {
    alignItems: 'flex-end',
    gap: 2,
  },
  skill: {
    gap: spacing.sm,
  },
});
