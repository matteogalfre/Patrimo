/**
 * Dividendes probablement reçus mais pas encore saisis (voir dueDividends) :
 * « Saisir » ouvre le dividende pré-rempli, « Pas reçu » l'écarte.
 */

import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../theme/theme';
import { useSettings } from '../../context/SettingsContext';
import { usePortfolio } from '../../context/PortfolioContext';
import { usePlanning } from '../../context/PlanningContext';
import AssetLogo from '../AssetLogo';
import { dueDividends } from '../../core/income';
import { ASSET_TYPES } from '../../core/assets';
import { formatDate } from '../../utils/formatters';

// Au premier lancement, plusieurs mois de dividendes peuvent manquer.
const SHOWN = 3;

const DueDividendsCard = ({ navigation }) => {
  const theme = useTheme();
  const { t, locale, formatMoney, abroad } = useSettings();
  const { dividends, transactions, dividendCalendar } = usePortfolio();
  const { dismissedDividends, dismissDividend } = usePlanning();
  const due = useMemo(
    () => dueDividends({ dividends, transactions, calendar: dividendCalendar, abroad, dismissed: dismissedDividends }),
    [dividends, transactions, dividendCalendar, abroad, dismissedDividends],
  );
  const [all, setAll] = useState(false);
  const hidden = all ? 0 : Math.max(0, due.length - SHOWN);
  const line = (d) => {
    const amount = formatMoney(d.amount, d.currency);
    if (!d.exDate) return t('income.due.line', { amount, date: formatDate(d.date, { locale }) });
    return t(d.isGross ? 'income.due.detachedGross' : 'income.due.detached', { amount, date: formatDate(d.exDate, { locale }) });
  };
  if (!due.length) return null;

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.secondary }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('income.due.title')}</Text>
      {due.slice(0, due.length - hidden).map((d) => (
        <View key={d.key} style={styles.row}>
          <AssetLogo assetId={d.assetId} symbol={d.symbol} size={32} />
          <View style={styles.main}>
            <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>{d.name}</Text>
            <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>
              {line(d)}
            </Text>
          </View>
          <TouchableOpacity onPress={() => dismissDividend(d.key)} style={styles.skip} accessibilityRole="button">
            <Text style={[styles.skipText, { color: theme.colors.textTertiary }]}>{t('income.due.dismiss')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => {
              Haptics.selectionAsync();
              navigation.navigate('TransactionForm', {
                mode: 'dividend',
                asset: { assetId: d.assetId, assetType: ASSET_TYPES.STOCK, symbol: d.symbol, name: d.name },
                account: d.account,
                // Brut étranger : le net reçu dépend du pays, on le laisse saisir.
                dividendAmount: d.isGross ? null : d.amount,
                dividendCurrency: d.currency,
                date: d.date,
              });
            }}
            style={[styles.go, { backgroundColor: theme.colors.secondary }]}
            accessibilityRole="button"
          >
            <Text style={[styles.goText, { color: '#FFFFFF' }]}>{t('income.due.enter')}</Text>
          </TouchableOpacity>
        </View>
      ))}
      {hidden > 0 && (
        <TouchableOpacity onPress={() => setAll(true)} style={styles.more} accessibilityRole="button">
          <Text style={[styles.moreText, { color: theme.colors.primary }]}>{t('common.showMore', { count: hidden })}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 12, borderRadius: 16, borderWidth: 1, padding: 16, gap: 8 },
  title: { fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  main: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '600' },
  sub: { fontSize: 12 },
  more: { minHeight: 40, justifyContent: 'center' },
  moreText: { fontSize: 13, fontWeight: '600' },
  skip: { minHeight: 40, paddingHorizontal: 8, justifyContent: 'center' },
  skipText: { fontSize: 13, fontWeight: '600' },
  go: { minHeight: 36, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center' },
  goText: { fontSize: 13, fontWeight: '700' },
});

export default DueDividendsCard;
