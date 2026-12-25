/**
 * Achats programmés (DCA) : ceux du mois à saisir, et ceux des prochains
 * jours, annoncés à l'avance pour prévoir l'argent sur le compte. L'app ne
 * passe aucun ordre : elle ouvre l'opération pré-remplie, à valider après
 * l'achat chez le courtier.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme/theme';
import { useSettings } from '../../context/SettingsContext';
import { usePlanning } from '../../context/PlanningContext';
import AssetLogo from '../AssetLogo';
import { duePlans, upcomingPlans } from '../../core/plans';
import { formatDate } from '../../utils/formatters';
import { useAccounts } from '../../hooks/useAccounts';

const DuePlansCard = ({ navigation }) => {
  const theme = useTheme();
  const { t, formatAmount, locale } = useSettings();
  const { label: accountLabel } = useAccounts();
  const { plans, handlePlan } = usePlanning();
  const due = duePlans(plans);
  const upcoming = upcomingPlans(plans);
  if (!due.length && !upcoming.length) return null;

  // Rien à saisir encore : un simple rappel de ce qui arrive.
  if (!due.length) {
    return (
      <TouchableOpacity
        style={[styles.card, styles.soon, { backgroundColor: theme.colors.primaryMuted, borderColor: theme.colors.primaryMuted }]}
        onPress={() => navigation.navigate('Plans')}
        accessibilityRole="button"
      >
        <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
        <View style={styles.main}>
          <Text style={[styles.soonTitle, { color: theme.colors.text }]}>{t('plans.soonTitle', { count: upcoming.length })}</Text>
          {upcoming.map((p) => (
            <Text key={p.id} style={[styles.sub, { color: theme.colors.textSecondary }]} numberOfLines={1}>
              {t('plans.soonLine', {
                name: p.name || p.symbol,
                amount: formatAmount(p.amount, { decimals: 0 }),
                date: formatDate(p.date, { locale, format: 'dayMonth' }),
                when: p.inDays === 0 ? t('plans.today') : p.inDays === 1 ? t('plans.tomorrow') : t('plans.inDays', { count: p.inDays }),
              })}
            </Text>
          ))}
        </View>
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('plans.dueTitle')}</Text>
      {due.map((p) => (
        <View key={`${p.id}-${p.dueMonth}`} style={styles.row}>
          <AssetLogo assetId={p.assetId} symbol={p.symbol} size={32} />
          <View style={styles.main}>
            <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>{p.name || p.symbol}</Text>
            <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>
              {formatAmount(p.amount, { decimals: 0 })} · {accountLabel(p.account, { short: true })}
            </Text>
            {p.late && (
              <Text style={[styles.sub, { color: theme.colors.warning }]}>
                {t('plans.late', { month: t('months.long')[Number(p.dueMonth.slice(5)) - 1] })}
              </Text>
            )}
          </View>
          <TouchableOpacity
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => handlePlan(p.id, p.dueMonth)}
            style={styles.skip}
            accessibilityRole="button"
          >
            <Text style={[styles.skipText, { color: theme.colors.textTertiary }]}>{t('plans.skip')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => {
              Haptics.selectionAsync();
              navigation.navigate('TransactionForm', {
                asset: { assetId: p.assetId, assetType: p.assetType, symbol: p.symbol, name: p.name },
                account: p.account,
                amount: p.amount,
                planId: p.id,
                planMonth: p.dueMonth,
              });
            }}
            style={[styles.go, { backgroundColor: theme.colors.primary }]}
            accessibilityRole="button"
          >
            <Text style={[styles.goText, { color: theme.colors.onPrimary }]}>{t('plans.enter')}</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 12, borderRadius: 16, borderWidth: 1, padding: 16, gap: 8 },
  title: { fontSize: 15, fontWeight: '700' },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  soonTitle: { fontSize: 14, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  main: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '600' },
  sub: { fontSize: 12 },
  skip: { minHeight: 40, paddingHorizontal: 8, justifyContent: 'center' },
  skipText: { fontSize: 13, fontWeight: '600' },
  go: { minHeight: 36, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center' },
  goText: { fontSize: 13, fontWeight: '700' },
});

export default DuePlansCard;
