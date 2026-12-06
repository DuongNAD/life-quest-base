import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Button, Panel } from '@/components/ui';
import type { PartyQuestOffer } from '@/domain/types';
import { colors, radius, spacing } from '@/theme';

interface QuestOffersPanelProps {
  offers: readonly PartyQuestOffer[];
  busy: boolean;
  onRespond: (offerId: string, accept: boolean) => Promise<void>;
}

export function QuestOffersPanel({ offers, busy, onRespond }: QuestOffersPanelProps) {
  const { t } = useTranslation();

  if (offers.length === 0) {
    return null;
  }

  const incomingPending = offers.filter((offer) => offer.isIncoming && offer.status === 'pending');
  const recentOthers = offers
    .filter((offer) => !(offer.isIncoming && offer.status === 'pending'))
    .slice(0, 4);

  return (
    <Panel style={styles.panel}>
      <View style={styles.header}>
        <Ionicons name="mail-unread-outline" size={16} color={colors.goldBright} />
        <AppText variant="label" color={colors.goldBright}>
          {t('party.offers.panelTitle')}
        </AppText>
        {incomingPending.length > 0 ? (
          <Badge label={`${incomingPending.length}`} color={colors.goldBright} />
        ) : null}
      </View>

      {incomingPending.map((offer) => (
        <View key={offer.id} style={styles.pendingCard}>
          <View style={styles.cardTop}>
            <AppText variant="body" color={colors.ivory}>
              {offer.title}
            </AppText>
            <View style={styles.metaRow}>
              <Badge label={t(`quests.categories.${offer.category}`)} color={colors.parchment} />
              <Badge label={t(`quests.difficulties.${offer.difficulty}`)} color={colors.gold} />
            </View>
          </View>
          {offer.description.length > 0 ? (
            <AppText variant="caption" color={colors.parchmentDim}>
              {offer.description}
            </AppText>
          ) : null}
          <AppText variant="caption" color={colors.sage}>
            {t('party.offers.fromLine', {
              from: offer.fromNickname,
              due: offer.dueOn ? ` · ${t('quests.due', { date: offer.dueOn })}` : '',
            })}
          </AppText>
          <View style={styles.buttonRow}>
            <Button
              label={t('party.offers.accept')}
              disabled={busy}
              onPress={() => {
                void onRespond(offer.id, true);
              }}
            />
            <Button
              tone="secondary"
              label={t('party.offers.decline')}
              disabled={busy}
              onPress={() => {
                void onRespond(offer.id, false);
              }}
            />
          </View>
        </View>
      ))}

      {recentOthers.length > 0 ? (
        <View style={styles.historyList}>
          {recentOthers.map((offer) => {
            const statusColor =
              offer.status === 'completed'
                ? colors.sage
                : offer.status === 'accepted'
                  ? colors.goldBright
                  : offer.status === 'declined'
                    ? colors.muted
                    : colors.parchmentDim;
            return (
              <View key={offer.id} style={styles.historyRow}>
                <View style={styles.historyText}>
                  <AppText variant="caption" color={colors.parchment} numberOfLines={1}>
                    {offer.isIncoming
                      ? t('party.offers.historyIncoming', {
                          from: offer.fromNickname,
                          title: offer.title,
                        })
                      : t('party.offers.historyOutgoing', {
                          to: offer.toNickname,
                          title: offer.title,
                        })}
                  </AppText>
                </View>
                <Badge label={t(`party.offers.statuses.${offer.status}`)} color={statusColor} />
              </View>
            );
          })}
        </View>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderColor: colors.lineStrong,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pendingCard: {
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.goldDeep,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.xs,
  },
  cardTop: {
    gap: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  historyList: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyText: {
    flex: 1,
  },
});
