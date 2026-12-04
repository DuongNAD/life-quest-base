import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Metric, Panel } from '@/components/ui';
import type { PartyBoardRow } from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { colors, spacing } from '@/theme';

interface MemberRowProps {
  row: PartyBoardRow;
}

export function MemberRow({ row }: MemberRowProps) {
  const { t } = useTranslation();

  const characterMeta = (() => {
    if (row.level === null) {
      return t('party.hidden');
    }
    if (row.classId) {
      return t('party.levelClass', {
        level: row.level,
        className: t(`classes.${row.classId}.name`),
      });
    }
    return t('party.levelOnly', { level: row.level });
  })();

  const todayText = row.todayDone === null ? t('party.hidden') : formatNumber(row.todayDone);
  const daysText =
    row.weekActiveDays === null ? t('party.hidden') : formatNumber(row.weekActiveDays);
  const weekText = row.weekDone === null ? t('party.hidden') : formatNumber(row.weekDone);
  const rankText = row.weekRank === null ? t('party.noRank') : `#${row.weekRank}`;

  return (
    <Panel style={row.isMe ? styles.mePanel : undefined}>
      <View style={styles.header}>
        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <AppText variant="heading" numberOfLines={1} style={styles.nickname}>
              {row.nickname}
            </AppText>
            {row.isMe ? <Badge label={t('party.youBadge')} color={colors.goldBright} /> : null}
          </View>
          <AppText variant="caption" color={colors.parchmentDim}>
            {characterMeta}
          </AppText>
        </View>
        <View style={styles.rankBox}>
          <AppText variant="label" color={colors.muted}>
            {t('party.rankLabel')}
          </AppText>
          <AppText variant="stat" color={row.weekRank === 1 ? colors.goldBright : colors.ivory}>
            {rankText}
          </AppText>
        </View>
      </View>

      <View style={styles.metrics}>
        <Metric label={t('party.todayLabel')} value={todayText} />
        <Metric label={t('party.weekDaysLabel')} value={daysText} />
        <Metric label={t('party.weekQuestsLabel')} value={weekText} />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  mePanel: {
    borderColor: colors.goldDeep,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  identity: {
    flex: 1,
    gap: spacing.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  nickname: {
    flexShrink: 1,
  },
  rankBox: {
    alignItems: 'flex-end',
    gap: 2,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
});