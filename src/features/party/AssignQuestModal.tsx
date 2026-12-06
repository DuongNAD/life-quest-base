import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Button, InlineFeedback, Panel } from '@/components/ui';
import { TextField } from '@/components/ui/TextField';
import type { QuestOfferDraftInput } from '@/domain/services/partyBossService';
import { PartyError } from '@/domain/services/partyService';
import { rewardForDifficulty } from '@/domain/services/rewardService';
import {
  ASSIGNABLE_QUEST_DIFFICULTIES,
  QUEST_CATEGORIES,
  type AssignableQuestDifficulty,
  type PartyBoardRow,
  type QuestCategory,
} from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';

interface AssignQuestModalProps {
  visible: boolean;
  teammates: readonly PartyBoardRow[];
  initialTargetUserId: string | null;
  defaultCategory: QuestCategory | null;
  onSubmit: (draft: QuestOfferDraftInput) => Promise<number>;
  onClose: () => void;
}

export function AssignQuestModal({
  visible,
  teammates,
  initialTargetUserId,
  defaultCategory,
  onSubmit,
  onClose,
}: AssignQuestModalProps) {
  const { t } = useTranslation();
  const [targetUserId, setTargetUserId] = useState<string | null>(initialTargetUserId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<QuestCategory>(defaultCategory ?? 'learning');
  const [difficulty, setDifficulty] = useState<AssignableQuestDifficulty>('normal');
  const [dueOn, setDueOn] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (visible) {
      setTargetUserId(initialTargetUserId);
      setTitle('');
      setDescription('');
      setCategory(defaultCategory ?? 'learning');
      setDifficulty('normal');
      setDueOn('');
      setFeedback(null);
    }
  }, [visible, initialTargetUserId, defaultCategory]);

  const eligibleTeammates = teammates.filter((row) => !row.isMe && row.allowQuestAssign);
  const reward = rewardForDifficulty(difficulty);

  const handleSubmit = async () => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const sentCount = await onSubmit({
        toUserId: targetUserId,
        title,
        description,
        category,
        difficulty,
        dueOn: dueOn.trim() || null,
      });
      setFeedback({
        tone: 'success',
        text: t('party.offers.sentSuccess', { count: formatNumber(sentCount) }),
      });
      setTitle('');
      setDescription('');
      setTimeout(() => {
        onClose();
      }, 650);
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setFeedback({ tone: 'danger', text: t(`party.errors.${err.code}`) });
      } else {
        setFeedback({ tone: 'danger', text: t('party.errors.unknown') });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialog} onPress={() => undefined}>
          <Panel style={styles.panel}>
            <View style={styles.header}>
              <AppText variant="heading">{t('party.offers.modalTitle')}</AppText>
              <AppText variant="caption" color={colors.parchmentDim}>
                {t('party.offers.modalSubtitle')}
              </AppText>
            </View>

            <ScrollView style={styles.scroll} contentContainerStyle={styles.form}>
              <View style={styles.block}>
                <AppText variant="label">{t('party.offers.targetLabel')}</AppText>
                <View style={styles.chips}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: targetUserId === null }}
                    onPress={() => {
                      setTargetUserId(null);
                    }}
                    style={[styles.chip, targetUserId === null ? styles.chipActive : null]}
                  >
                    <AppText
                      variant="caption"
                      color={targetUserId === null ? colors.ink : colors.parchment}
                    >
                      {t('party.offers.targetAll', {
                        count: formatNumber(eligibleTeammates.length),
                      })}
                    </AppText>
                  </Pressable>
                  {eligibleTeammates.map((member) => {
                    const selected = targetUserId === member.userId;
                    return (
                      <Pressable
                        key={member.userId}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setTargetUserId(member.userId);
                        }}
                        style={[styles.chip, selected ? styles.chipActive : null]}
                      >
                        <AppText
                          variant="caption"
                          color={selected ? colors.ink : colors.parchment}
                        >
                          {member.nickname}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <TextField
                label={t('party.offers.titleLabel')}
                placeholder={t('party.offers.titlePlaceholder')}
                value={title}
                onChangeText={setTitle}
              />

              <TextField
                label={t('party.offers.descLabel')}
                placeholder={t('party.offers.descPlaceholder')}
                multiline
                value={description}
                onChangeText={setDescription}
              />

              <View style={styles.block}>
                <AppText variant="label">{t('quests.form.difficulty')}</AppText>
                <View style={styles.chips}>
                  {ASSIGNABLE_QUEST_DIFFICULTIES.map((value) => {
                    const selected = difficulty === value;
                    return (
                      <Pressable
                        key={value}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setDifficulty(value);
                        }}
                        style={[styles.chip, selected ? styles.chipActive : null]}
                      >
                        <AppText
                          variant="caption"
                          color={selected ? colors.ink : colors.parchment}
                        >
                          {t(`quests.difficulties.${value}`)}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
                <AppText variant="caption" color={colors.gold}>
                  {t('party.offers.rewardPreview', {
                    exp: formatNumber(reward.experience),
                    gold: formatNumber(reward.gold),
                    goldLabel: t('common.gold'),
                  })}
                </AppText>
              </View>

              <View style={styles.block}>
                <AppText variant="label">{t('quests.form.category')}</AppText>
                <View style={styles.chips}>
                  {QUEST_CATEGORIES.map((value) => {
                    const selected = category === value;
                    return (
                      <Pressable
                        key={value}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setCategory(value);
                        }}
                        style={[styles.chip, selected ? styles.chipActive : null]}
                      >
                        <AppText
                          variant="caption"
                          color={selected ? colors.ink : colors.parchment}
                        >
                          {t(`quests.categories.${value}`)}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <TextField
                label={t('quests.form.due')}
                placeholder={t('quests.form.duePlaceholder')}
                value={dueOn}
                onChangeText={setDueOn}
              />
            </ScrollView>

            <InlineFeedback message={feedback?.text ?? null} tone={feedback?.tone ?? 'success'} />

            <View style={styles.actions}>
              <Button
                label={submitting ? t('party.offers.sending') : t('party.offers.send')}
                disabled={submitting || eligibleTeammates.length === 0}
                onPress={() => {
                  void handleSubmit();
                }}
              />
              <Button
                tone="secondary"
                label={t('party.inviteSheet.close')}
                disabled={submitting}
                onPress={onClose}
              />
            </View>
          </Panel>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '92%',
  },
  panel: {
    borderColor: colors.goldDeep,
    gap: spacing.sm,
  },
  header: {
    gap: spacing.xs,
  },
  scroll: {
    maxHeight: 430,
  },
  form: {
    gap: spacing.md,
  },
  block: {
    gap: spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  chipActive: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  actions: {
    gap: spacing.sm,
  },
});
