import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Button, InlineFeedback, Panel, ProgressBar } from '@/components/ui';
import { TextField } from '@/components/ui/TextField';
import { PARTY_WEEKLY_CONTRIBUTION_DIVISOR } from '@/domain/rules';
import { PartyError } from '@/domain/services/partyService';
import type { PartyOverview } from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { colors, spacing } from '@/theme';

interface ChallengeBarProps {
  overview: PartyOverview;
  onSaveGoal: (goal: number) => Promise<void>;
}

export function ChallengeBar({ overview, onSaveGoal }: ChallengeBarProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [goalText, setGoalText] = useState(
    overview.weeklyGoal !== null ? String(overview.weeklyGoal) : '',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weeklyGoal = overview.weeklyGoal;
  const reached = weeklyGoal !== null && overview.teamWeekDone >= weeklyGoal;
  const memberCap =
    weeklyGoal !== null ? Math.ceil(weeklyGoal / PARTY_WEEKLY_CONTRIBUTION_DIVISOR) : null;

  const handleSave = async () => {
    const parsed = Number(goalText.trim());
    if (!Number.isInteger(parsed) || parsed < 1) {
      setError(t('party.errors.goal_invalid'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveGoal(parsed);
      setEditing(false);
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setError(t(`party.errors.${err.code}`));
      } else {
        setError(t('party.errors.unknown'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel>
      <View style={styles.header}>
        <AppText variant="heading">{t('party.challenge.title')}</AppText>
        {reached ? <Badge label={t('party.challenge.reached')} color={colors.sage} /> : null}
      </View>

      {weeklyGoal !== null ? (
        <View style={styles.progressBlock}>
          <ProgressBar
            value={overview.teamWeekDone}
            max={weeklyGoal}
            fill={reached ? colors.sage : colors.gold}
          />
          <View style={styles.progressFooter}>
            <AppText variant="caption" color={colors.ivory}>
              {t('party.challenge.progress', {
                current: formatNumber(overview.teamWeekDone),
                goal: formatNumber(weeklyGoal),
              })}
            </AppText>
            {memberCap !== null ? (
              <AppText variant="caption" color={colors.muted}>
                {t('party.challenge.capHint', { cap: formatNumber(memberCap) })}
              </AppText>
            ) : null}
          </View>
        </View>
      ) : (
        <AppText variant="caption" color={colors.parchmentDim}>
          {t('party.challenge.unset')}
        </AppText>
      )}

      {overview.isOwner && !editing ? (
        <View style={styles.actions}>
          <Button
            tone="secondary"
            label={t('party.challenge.setGoal')}
            onPress={() => {
              setGoalText(weeklyGoal !== null ? String(weeklyGoal) : '');
              setError(null);
              setEditing(true);
            }}
          />
        </View>
      ) : null}

      {overview.isOwner && editing ? (
        <View style={styles.editor}>
          <TextField
            label={t('party.challenge.setGoal')}
            value={goalText}
            onChangeText={setGoalText}
            placeholder={t('party.challenge.goalPlaceholder')}
            keyboardType="number-pad"
            error={error}
          />
          <InlineFeedback message={error} tone="danger" />
          <View style={styles.editorButtons}>
            <Button
              label={saving ? t('party.challenge.savingGoal') : t('party.challenge.saveGoal')}
              disabled={saving}
              onPress={() => {
                void handleSave();
              }}
            />
            <Button
              tone="secondary"
              label={t('party.inviteSheet.close')}
              disabled={saving}
              onPress={() => {
                setEditing(false);
                setError(null);
              }}
            />
          </View>
        </View>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  progressBlock: {
    gap: spacing.sm,
  },
  progressFooter: {
    gap: spacing.xs,
  },
  actions: {
    alignItems: 'flex-start',
  },
  editor: {
    gap: spacing.sm,
  },
  editorButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});