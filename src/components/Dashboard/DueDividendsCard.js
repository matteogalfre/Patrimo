/**
 * Dividendes probablement reçus mais pas encore saisis (voir dueDividends) :
 * « Saisir » ouvre le dividende pré-rempli, « Pas encore » le repropose dans
 * une semaine, « Pas reçu » l'écarte. Les deux derniers s'annulent ici, ou
 * plus tard depuis Revenus passifs.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../theme/theme';
import { useSettings } from '../../context/SettingsContext';
import { usePortfolio } from '../../context/PortfolioContext';
import { usePlanning } from '../../context/PlanningContext';
import AssetLogo from '../AssetLogo';
import { dueDividends, snoozeUntil } from '../../core/income';
import { ASSET_TYPES } from '../../core/assets';
import { formatDate } from '../../utils/formatters';

// Au premier lancement, plusieurs mois de dividendes peuvent manquer.
const SHOWN = 3;

const DueDividendsCard = ({ navigation }) => {
  const theme = useTheme();
  const { t, locale, formatMoney, abroad } = useSettings();
  const { dividends, transactions, dividendCalendar } = usePortfolio();
  const { dismissedDividends, snoozedDividends, dismissDividend, snoozeDividend, restoreDividend } = usePlanning();
  const due = useMemo(
    () => dueDividends({ dividends, transactions, calendar: dividendCalendar, abroad, dismissed: dismissedDividends, snoozed: snoozedDividends }),
    [dividends, transactions, dividendCalendar, abroad, dismissedDividends, snoozedDividends],
  );
  const [all, setAll] = useState(false);
  // Dernier dividende mis de côté, pour pouvoir revenir dessus tout de suite.
  const [last, setLast] = useState(null);
  useEffect(() => navigation.addListener('blur', () => setLast(null)), [navigation]);
  const hidden = all ? 0 : Math.max(0, due.length - SHOWN);
  const line = (d) => {
    const amount = formatMoney(d.amount, d.currency);
    if (!d.exDate) return t('income.due.line', { amount, date: formatDate(d.date, { locale }) });
    return t(d.isGross ? 'income.due.detachedGross' : 'income.due.detached', { amount, date: formatDate(d.exDate, { locale }) });
  };
  const setAside = (d, until) => {
    Haptics.selectionAsync();
    if (until) snoozeDividend(d.key);
    else dismissDividend(d.key);
    setLast({ keys: d.keys, name: d.name, until });
  };
  const undo = () => {
    Haptics.selectionAsync();
    restoreDividend(last.keys);
    setLast(null);
  };
  if (!due.length && !last) return null;

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.secondary }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('income.due.title')}</Text>
      {due.slice(0, due.length - hidden).map((d) => (
        <View key={d.key} style={styles.item}>
          <View style={styles.row}>
            <AssetLogo assetId={d.assetId} symbol={d.symbol} size={32} />
            <View style={styles.main}>
              <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>{d.name}</Text>
              <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>
                {line(d)}
              </Text>
            </View>
          </View>
          <View style={styles.actions}>
            <TouchableOpacity onPress={() => setAside(d, null)} style={styles.skip} accessibilityRole="button">
              <Text style={[styles.skipText, { color: theme.colors.textTertiary }]}>{t('income.due.dismiss')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setAside(d, snoozeUntil())} style={styles.skip} accessibilityRole="button">
              <Text style={[styles.skipText, { color: theme.colors.textSecondary }]}>{t('income.due.snooze')}</Text>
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
                  exDate: d.exDate || null,
                });
              }}
              style={[styles.go, { backgroundColor: theme.colors.secondary }]}
              accessibilityRole="button"
            >
              <Text style={[styles.goText, { color: '#FFFFFF' }]}>{t('income.due.enter')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
      {hidden > 0 && (
        <TouchableOpacity onPress={() => setAll(true)} style={styles.more} accessibilityRole="button">
          <Text style={[styles.moreText, { color: theme.colors.primary }]}>{t('common.showMore', { count: hidden })}</Text>
        </TouchableOpacity>
      )}
      {last && (
        <View style={styles.row}>
          <Text style={[styles.sub, styles.main, { color: theme.colors.textSecondary }]}>
            {last.until
              ? t('income.due.snoozed', { name: last.name, date: formatDate(`${last.until}T12:00:00`, { locale }) })
              : t('income.due.dismissed', { name: last.name })}
          </Text>
          <TouchableOpacity onPress={undo} style={styles.skip} accessibilityRole="button">
            <Text style={[styles.skipText, { color: theme.colors.primary }]}>{t('income.due.undo')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 12, borderRadius: 16, borderWidth: 1, padding: 16, gap: 8 },
  title: { fontSize: 15, fontWeight: '700' },
  item: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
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
