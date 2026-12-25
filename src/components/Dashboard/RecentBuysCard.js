/**
 * Derniers achats sur l'accueil : quoi, quand et combien, d'un coup d'œil.
 * Un appui ouvre la fiche de l'actif, où l'opération se modifie.
 */

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../theme/theme';
import { useSettings } from '../../context/SettingsContext';
import { usePortfolio } from '../../context/PortfolioContext';
import AssetLogo from '../AssetLogo';
import { recentBuys } from '../../core/activity';
import { formatDate } from '../../utils/formatters';
import { useAccounts } from '../../hooks/useAccounts';

const RecentBuysCard = ({ navigation, account = null, limit = 4 }) => {
  const theme = useTheme();
  const { t, locale, formatAmount, formatMoney, formatQty } = useSettings();
  const { label: accountLabel } = useAccounts();
  const { transactions, fx } = usePortfolio();
  const buys = useMemo(() => recentBuys(transactions, { account, limit }), [transactions, account, limit]);
  if (!buys.length) return null;

  // Montant dans la devise de référence au taux du jour de l'achat, sinon dans celle de l'opération.
  const amountOf = (tx) => {
    if (tx.total == null) return t('detail.pricePendingShort');
    const rate = fx.at(tx.currency, tx.date);
    if (rate > 0) return formatAmount(tx.total * rate, { decimals: tx.total * rate >= 100 ? 0 : 2 });
    return formatMoney(tx.total, tx.currency);
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('dashboard.recentBuys')}</Text>
      {buys.map((tx, i) => (
        <TouchableOpacity
          key={tx.id}
          style={[styles.row, i < buys.length - 1 && { borderBottomColor: theme.colors.borderLight, borderBottomWidth: StyleSheet.hairlineWidth }]}
          onPress={() => {
            Haptics.selectionAsync();
            navigation.navigate('AssetDetail', { assetId: tx.assetId, account: tx.account || null });
          }}
          activeOpacity={0.6}
          accessibilityRole="button"
        >
          <AssetLogo assetId={tx.assetId} symbol={tx.symbol} size={32} />
          <View style={styles.main}>
            <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>{tx.name || tx.symbol}</Text>
            <Text style={[styles.sub, { color: theme.colors.textSecondary }]} numberOfLines={1}>
              {formatDate(tx.date, { locale })} · {accountLabel(tx.account, { short: true })} · {formatQty(Math.abs(tx.quantity), tx.assetType)}
            </Text>
          </View>
          <Text style={[styles.amount, { color: tx.total == null ? theme.colors.warning : theme.colors.text }]}>{amountOf(tx)}</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 12, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, minHeight: 56 },
  main: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '600' },
  sub: { fontSize: 12 },
  amount: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

export default RecentBuysCard;
