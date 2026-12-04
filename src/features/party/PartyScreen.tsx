import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { DestinationHeader } from '@/components/layout/DestinationHeader';
import { ResponsiveColumns } from '@/components/layout/ResponsiveColumns';
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  InlineFeedback,
  Panel,
  Screen,
  SectionHeader,
} from '@/components/ui';
import { PartyError } from '@/domain/services/partyService';
import { ChallengeBar } from '@/features/party/ChallengeBar';
import { InviteSheet } from '@/features/party/InviteSheet';
import { MemberRow } from '@/features/party/MemberRow';
import { usePartyRealtime } from '@/features/party/usePartyRealtime';
import { WeeklyRanking } from '@/features/party/WeeklyRanking';
import {
  createInvite,
  leaveParty,
  loadMyParties,
  recordPartyEvent,
  refreshParty,
  selectParty,
  setWeeklyGoal,
} from '@/game/commands/party';
import { formatNumber } from '@/lib/format';
import { usePartyStore } from '@/stores/partyStore';
import { colors, radius, spacing } from '@/theme';

export function PartyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const parties = usePartyStore((state) => state.parties);
  const activePartyId = usePartyStore((state) => state.activePartyId);
  const overview = usePartyStore((state) => state.overview);
  const board = usePartyStore((state) => state.board);
  const invites = usePartyStore((state) => state.invites);
  const loading = usePartyStore((state) => state.loading);
  const errorCode = usePartyStore((state) => state.errorCode);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState(false);

  usePartyRealtime(activePartyId);

  useFocusEffect(
    useCallback(() => {
      void loadMyParties().catch(() => undefined);
      void recordPartyEvent('board_viewed');
    }, []),
  );

  const activeInviteCode = useMemo(() => {
    if (generatedCode) {
      return generatedCode;
    }
    const nowMs = Date.now();
    const usable = invites.find(
      (item) => new Date(item.expiresAt).getTime() > nowMs && item.uses < item.maxUses,
    );
    return usable?.code ?? null;
  }, [generatedCode, invites]);

  const handleOpenInvite = () => {
    setInviteError(null);
    setInviteOpen(true);
    if (!activeInviteCode && activePartyId) {
      void handleGenerateInvite();
    }
  };

  const handleGenerateInvite = async () => {
    if (!activePartyId) {
      return;
    }
    setGeneratingInvite(true);
    setInviteError(null);
    try {
      const code = await createInvite(activePartyId);
      setGeneratedCode(code);
    } catch (err: unknown) {
      if (err instanceof PartyError) {
        setInviteError(t(`party.errors.${err.code}`));
      } else {
        setInviteError(t('party.errors.unknown'));
      }
    } finally {
      setGeneratingInvite(false);
    }
  };

  const handleRefresh = async () => {
    if (!activePartyId) {
      return;
    }
    setRefreshing(true);
    try {
      await refreshParty(activePartyId);
    } catch {
      // Error code is stored in partyStore.
    } finally {
      setRefreshing(false);
    }
  };

  const handleLeave = async () => {
    if (!activePartyId) {
      return;
    }
    setLeaving(true);
    try {
      await leaveParty(activePartyId);
      setGeneratedCode(null);
    } catch {
      // Error code is stored in partyStore.
    } finally {
      setLeaving(false);
    }
  };

  const handleSelectParty = (partyId: string) => {
    setGeneratedCode(null);
    void selectParty(partyId).catch(() => undefined);
  };

  const errorMessage = errorCode ? t(`party.errors.${errorCode}`) : null;

  const topActions = (
    <View style={styles.actionRow}>
      <Button
        label={t('party.create')}
        onPress={() => {
          router.push('/party/create');
        }}
      />
      <Button
        tone="secondary"
        label={t('party.join')}
        onPress={() => {
          router.push('/party/join');
        }}
      />
    </View>
  );

  const partySwitcher =
    parties.length > 1 ? (
      <View style={styles.switcher}>
        {parties.map((item) => {
          const selected = item.id === activePartyId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                handleSelectParty(item.id);
              }}
              style={({ pressed }) => [
                styles.chip,
                selected ? styles.chipActive : null,
                pressed ? styles.chipPressed : null,
              ]}
            >
              <AppText
                variant="caption"
                color={selected ? colors.goldBright : colors.parchmentDim}
              >
                {item.name}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    ) : null;

  if (!loading && (!activePartyId || !overview)) {
    return (
      <Screen>
        <DestinationHeader
          eyebrow={t('party.eyebrow')}
          title={t('party.title')}
          subtitle={t('party.subtitle')}
        />
        <InlineFeedback message={errorMessage} tone="danger" />
        <Panel>
          <EmptyState
            icon="people-outline"
            title={t('party.emptyTitle')}
            message={t('party.emptyMessage')}
          />
          {topActions}
        </Panel>
      </Screen>
    );
  }

  const goalLabel = overview?.goalCategory
    ? t('party.goalLabel', {
        category: t(`quests.categories.${overview.goalCategory}`),
      })
    : t('party.goalAll');

  const summaryPanel = overview ? (
    <Panel style={styles.summaryPanel}>
      <View style={styles.summaryHeader}>
        <View style={styles.summaryText}>
          <AppText variant="heading">{overview.name}</AppText>
          <View style={styles.badgeRow}>
            <Badge label={goalLabel} color={colors.goldBright} />
            <Badge
              label={t('party.membersCount', {
                count: overview.memberCount,
                max: overview.maxMembers,
              })}
              color={colors.parchment}
            />
            {overview.isOwner ? (
              <Badge label={t('party.ownerBadge')} color={colors.sage} />
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.actionRow}>
        <Button label={t('party.invite')} onPress={handleOpenInvite} />
        <Button
          tone="secondary"
          label={t('party.refresh')}
          disabled={refreshing}
          onPress={() => {
            void handleRefresh();
          }}
        />
        <Button
          tone="secondary"
          label={leaving ? t('party.leaving') : t('party.leave')}
          disabled={leaving}
          onPress={() => {
            void handleLeave();
          }}
        />
      </View>
    </Panel>
  ) : null;

  const boardSection = (
    <View style={styles.section}>
      <SectionHeader title={t('party.boardTitle')} aside={formatNumber(board.length)} />
      {board.map((row) => (
        <MemberRow key={row.userId} row={row} />
      ))}
    </View>
  );

  const asideSection = (
    <View style={styles.section}>
      {overview && activePartyId ? (
        <ChallengeBar
          overview={overview}
          onSaveGoal={(goal) => setWeeklyGoal(activePartyId, goal)}
        />
      ) : null}
      <WeeklyRanking board={board} />
    </View>
  );

  return (
    <Screen>
      <DestinationHeader
        eyebrow={t('party.eyebrow')}
        title={t('party.title')}
        subtitle={t('party.subtitle')}
      />
      {topActions}
      {partySwitcher}
      <InlineFeedback message={errorMessage} tone="danger" />
      <ResponsiveColumns
        main={
          <View style={styles.section}>
            {summaryPanel}
            {boardSection}
          </View>
        }
        aside={asideSection}
      />
      {overview ? (
        <InviteSheet
          visible={inviteOpen}
          partyName={overview.name}
          inviteCode={activeInviteCode}
          myInviteCount={overview.myInviteCount}
          generating={generatingInvite}
          error={inviteError}
          onGenerate={handleGenerateInvite}
          onClose={() => {
            setInviteOpen(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  switcher: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surface,
  },
  chipActive: {
    borderColor: colors.gold,
    backgroundColor: colors.surfaceMuted,
  },
  chipPressed: {
    opacity: 0.78,
  },
  summaryPanel: {
    borderColor: colors.lineStrong,
  },
  summaryHeader: {
    gap: spacing.sm,
  },
  summaryText: {
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
});