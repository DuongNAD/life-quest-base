import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  AppText,
  Button,
  InlineFeedback,
  Panel,
  Screen,
  ScreenHeader,
} from '@/components/ui';
import { TextField } from '@/components/ui/TextField';
import { PartyError } from '@/domain/services/partyService';
import { QUEST_CATEGORIES, type QuestCategory } from '@/domain/types';
import { createParty } from '@/game/commands/party';
import { usePlayerStore } from '@/stores/playerStore';
import { colors, radius, spacing } from '@/theme';

const CATEGORY_OPTIONS: readonly (QuestCategory | null)[] = [null, ...QUEST_CATEGORIES];

export function CreatePartyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const character = usePlayerStore((state) => state.character);

  const [name, setName] = useState('');
  const [nickname, setNickname] = useState(character?.name ?? '');
  const [goalCategory, setGoalCategory] = useState<QuestCategory | null>('learning');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await createParty({ name, nickname, goalCategory });
      router.replace('/party');
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setError(t(`party.errors.${err.code}`));
      } else {
        setError(t('party.errors.unknown'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow={t('party.eyebrow')}
        title={t('party.createForm.title')}
        subtitle={t('party.createForm.subtitle')}
      />

      <Panel>
        <TextField
          label={t('party.createForm.nameLabel')}
          value={name}
          onChangeText={setName}
          placeholder={t('party.createForm.namePlaceholder')}
        />

        <TextField
          label={t('party.createForm.nicknameLabel')}
          value={nickname}
          onChangeText={setNickname}
          placeholder={t('party.createForm.nicknamePlaceholder')}
        />

        <View style={styles.categoryBlock}>
          <AppText variant="label">{t('party.createForm.categoryLabel')}</AppText>
          <View style={styles.categoryGrid}>
            {CATEGORY_OPTIONS.map((category) => {
              const selected = goalCategory === category;
              const label =
                category === null ? t('party.goalAll') : t(`quests.categories.${category}`);
              return (
                <Pressable
                  key={category ?? 'all'}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setGoalCategory(category);
                  }}
                  style={({ pressed }) => [
                    styles.categoryChip,
                    selected ? styles.categoryChipActive : null,
                    pressed ? styles.categoryChipPressed : null,
                  ]}
                >
                  <AppText
                    variant="caption"
                    color={selected ? colors.goldBright : colors.parchmentDim}
                  >
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <InlineFeedback message={error} tone="danger" />

        <View style={styles.actions}>
          <Button
            label={
              submitting ? t('party.createForm.submitting') : t('party.createForm.submit')
            }
            disabled={submitting}
            onPress={() => {
              void handleSubmit();
            }}
          />
          <Button
            tone="secondary"
            label={t('onboarding.back')}
            disabled={submitting}
            onPress={() => {
              router.back();
            }}
          />
        </View>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  categoryBlock: {
    gap: spacing.sm,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  categoryChipActive: {
    borderColor: colors.gold,
    backgroundColor: colors.surface,
  },
  categoryChipPressed: {
    opacity: 0.78,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});