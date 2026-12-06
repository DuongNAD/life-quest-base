import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Badge, Button, Panel, ProgressBar } from '@/components/ui';
import { findPartyBoss } from '@/domain/catalog/partyBosses';
import {
  calculatePartyBossDamage,
  getClassBossSkillMeta,
  PARTY_BOSS_DAILY_CHARGE_CAP,
} from '@/domain/services/partyBossService';
import { equippedItems } from '@/domain/services/statsService';
import type {
  CharacterStats,
  PartyBossAttack,
  PartyBossAttackKind,
  PartyBossState,
} from '@/domain/types';
import { formatNumber } from '@/lib/format';
import { useInventoryStore } from '@/stores/inventoryStore';
import { usePlayerStore } from '@/stores/playerStore';
import { colors, radius, spacing } from '@/theme';

interface PartyBossCardProps {
  boss: PartyBossState;
  attacks: readonly PartyBossAttack[];
  myStreakDays: number;
  busy: boolean;
  onStrike: (attackKind: PartyBossAttackKind) => Promise<void>;
}

const ZERO_STATS: CharacterStats = {
  strength: 0,
  vitality: 0,
  intelligence: 0,
  agility: 0,
  wisdom: 0,
};

export function PartyBossCard({
  boss,
  attacks,
  myStreakDays,
  busy,
  onStrike,
}: PartyBossCardProps) {
  const { t } = useTranslation();
  const character = usePlayerStore((state) => state.character);
  const inventory = useInventoryStore((state) => state.inventory);
  const items = useInventoryStore((state) => state.items);

  const meta = findPartyBoss(boss.bossKey);
  const equipped = inventory ? equippedItems(inventory, items) : [];
  const gearBonuses: CharacterStats = equipped.reduce<CharacterStats>(
    (acc, item) => ({
      strength: acc.strength + item.statBonuses.strength,
      vitality: acc.vitality + item.statBonuses.vitality,
      intelligence: acc.intelligence + item.statBonuses.intelligence,
      agility: acc.agility + item.statBonuses.agility,
      wisdom: acc.wisdom + item.statBonuses.wisdom,
    }),
    ZERO_STATS,
  );

  const baseStats: CharacterStats = character
    ? character.stats
    : { strength: 5, vitality: 5, intelligence: 5, agility: 5, wisdom: 5 };
  const classId = character?.classId ?? null;
  const level = character?.level ?? 1;
  const myUserId = character?.playerId ?? null;
  const consumeMageEmpower =
    boss.mageEmpowerPending && boss.mageEmpowerBy !== null && boss.mageEmpowerBy !== myUserId;

  const remainingCap = Math.max(0, boss.myDamageCap - boss.myDamageDealt);
  const basicPreview = calculatePartyBossDamage({
    classId,
    level,
    baseStats,
    gearBonuses,
    attackKind: 'basic',
    currentStreak: myStreakDays,
    consumeMageEmpower,
    hasDelegatedCombo: boss.hasDelegatedCombo,
    remainingCap: Math.max(1, remainingCap),
    bossCurrentHp: Math.max(1, boss.currentHp),
  });
  const skillPreview = calculatePartyBossDamage({
    classId,
    level,
    baseStats,
    gearBonuses,
    attackKind: 'skill',
    currentStreak: myStreakDays,
    consumeMageEmpower,
    hasDelegatedCombo: boss.hasDelegatedCombo,
    remainingCap: Math.max(1, remainingCap),
    bossCurrentHp: Math.max(1, boss.currentHp),
  });

  const skillMeta = getClassBossSkillMeta(classId);
  const isDefeated = boss.status === 'defeated' || boss.currentHp <= 0;
  const capReached = boss.myDamageDealt >= boss.myDamageCap;
  const canStrike = !busy && !isDefeated && boss.chargesLeft > 0 && !capReached;

  const equippedNames = equipped.map((item) =>
    t(`items.${item.id}.name`, { defaultValue: item.name }),
  );

  return (
    <Panel style={[styles.panel, isDefeated ? styles.defeatedPanel : null]}>
      <View style={styles.headerRow}>
        <View style={[styles.iconBox, { borderColor: meta.accentColor }]}>
          <Ionicons name={meta.icon} size={22} color={meta.accentColor} />
        </View>
        <View style={styles.titleBox}>
          <View style={styles.badgeRow}>
            <AppText variant="label" color={colors.goldBright}>
              {t('party.boss.eyebrow')}
            </AppText>
            <Badge
              label={t(`party.boss.tiers.${boss.tier}`)}
              color={boss.tier === 'mini' ? colors.sage : meta.accentColor}
            />
            {isDefeated ? (
              <Badge label={t('party.boss.defeatedBadge')} color={colors.sage} />
            ) : null}
          </View>
          <AppText variant="heading">{t(meta.titleKey)}</AppText>
          <AppText variant="caption" color={colors.parchmentDim}>
            {t(meta.subtitleKey)}
          </AppText>
        </View>
      </View>

      <View style={styles.hpSection}>
        <View style={styles.hpHeader}>
          <AppText variant="caption" color={colors.ivory}>
            {t('party.boss.hpLabel', {
              current: formatNumber(boss.currentHp),
              max: formatNumber(boss.maxHp),
            })}
          </AppText>
          <AppText variant="caption" color={colors.gold}>
            {t('party.boss.rewardLabel', {
              gold: formatNumber(boss.goldReward),
              goldLabel: t('common.gold'),
            })}
          </AppText>
        </View>
        <ProgressBar
          value={boss.currentHp}
          max={boss.maxHp}
          fill={isDefeated ? colors.sage : meta.accentColor}
        />
      </View>

      <View style={styles.buffRow}>
        {boss.shieldStacks > 0 ? (
          <Badge
            label={t('party.boss.buffs.warriorShield', { count: formatNumber(boss.shieldStacks) })}
            color={colors.parchment}
          />
        ) : null}
        {consumeMageEmpower ? (
          <Badge
            label={t('party.boss.buffs.mageEmpower', {
              name: boss.mageEmpowerFromNickname ?? t('party.boss.teammateFallback'),
            })}
            color={colors.goldBright}
          />
        ) : null}
        {boss.hasDelegatedCombo ? (
          <Badge label={t('party.boss.buffs.delegatedCombo')} color={colors.sage} />
        ) : null}
      </View>

      <View style={styles.loadoutBox}>
        <AppText variant="caption" color={colors.parchment}>
          {equippedNames.length > 0
            ? t('party.boss.yourGear', {
                gear: equippedNames.join(' · '),
                bonus: formatNumber(basicPreview.gearPower),
              })
            : t('party.boss.noGear')}
        </AppText>
        <AppText variant="caption" color={colors.parchmentDim}>
          {t('party.boss.chargesStatus', {
            left: formatNumber(boss.chargesLeft),
            max: formatNumber(PARTY_BOSS_DAILY_CHARGE_CAP),
            dealt: formatNumber(boss.myDamageDealt),
            cap: formatNumber(boss.myDamageCap),
          })}
        </AppText>
        <AppText variant="caption" color={colors.muted}>
          {t(skillMeta.descKey)}
        </AppText>
      </View>

      {isDefeated ? (
        <View style={styles.defeatNote}>
          <Ionicons name="trophy-outline" size={16} color={colors.sage} />
          <AppText variant="caption" color={colors.sage} style={styles.flexText}>
            {t('party.boss.defeatedNote', {
              gold: formatNumber(boss.goldReward),
              goldLabel: t('common.gold'),
            })}
          </AppText>
        </View>
      ) : (
        <View style={styles.actionRow}>
          <Button
            label={t('party.boss.basicAction', { dmg: formatNumber(basicPreview.damage) })}
            disabled={!canStrike}
            tone="secondary"
            onPress={() => {
              void onStrike('basic');
            }}
          />
          <Button
            label={t('party.boss.skillAction', {
              skill: t(skillMeta.nameKey),
              dmg: formatNumber(skillPreview.damage),
            })}
            disabled={!canStrike}
            onPress={() => {
              void onStrike('skill');
            }}
          />
        </View>
      )}

      {!isDefeated && boss.chargesLeft === 0 ? (
        <AppText variant="caption" color={colors.muted}>
          {t('party.boss.earnChargesHint')}
        </AppText>
      ) : null}

      {!isDefeated && capReached ? (
        <AppText variant="caption" color={colors.gold}>
          {t('party.boss.capReachedHint')}
        </AppText>
      ) : null}

      {attacks.length > 0 ? (
        <View style={styles.logSection}>
          <AppText variant="label" color={colors.muted}>
            {t('party.boss.logTitle')}
          </AppText>
          {attacks.slice(0, 5).map((atk) => {
            const classLabel = atk.classId ? t(`classes.${atk.classId}.name`) : '';
            const weaponLabel = atk.weaponItemId
              ? t(`items.${atk.weaponItemId}.name`, { defaultValue: atk.weaponItemId })
              : null;
            const tags: string[] = [];
            if (atk.isCrit) {
              tags.push(t('party.boss.tags.crit'));
            }
            if (atk.synergyTag) {
              tags.push(t(`party.boss.tags.${atk.synergyTag}`));
            }
            if (atk.delegatedCombo) {
              tags.push(t('party.boss.tags.delegated_combo'));
            }

            return (
              <View key={atk.id} style={styles.logRow}>
                <Ionicons
                  name={atk.attackKind === 'skill' ? 'sparkles-outline' : 'flash-outline'}
                  size={14}
                  color={atk.isCrit || atk.delegatedCombo ? colors.goldBright : colors.parchmentDim}
                />
                <AppText variant="caption" color={colors.parchment} style={styles.flexText}>
                  {weaponLabel
                    ? t('party.boss.logEntryWithWeapon', {
                        name: atk.nickname,
                        className: classLabel,
                        weapon: weaponLabel,
                        dmg: formatNumber(atk.damage),
                      })
                    : t('party.boss.logEntry', {
                        name: atk.nickname,
                        className: classLabel,
                        dmg: formatNumber(atk.damage),
                      })}
                  {tags.length > 0 ? ` [${tags.join(' · ')}]` : ''}
                </AppText>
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
    borderColor: colors.goldDeep,
    gap: spacing.sm,
  },
  defeatedPanel: {
    borderColor: colors.sage,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBox: {
    flex: 1,
    gap: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  hpSection: {
    gap: spacing.xs,
  },
  hpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  buffRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  loadoutBox: {
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
    gap: 4,
  },
  defeatNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.sage,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceMuted,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  logSection: {
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: spacing.xs,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  flexText: {
    flex: 1,
  },
});
