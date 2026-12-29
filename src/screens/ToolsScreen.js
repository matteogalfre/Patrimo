/**
 * Onglet « Outils » : une ligne par outil, avec son chiffre clé à droite
 * (reste du budget, prochain achat, frais de l'année). On sait où on en est
 * sans ouvrir l'outil, et on n'ouvre que celui qui mérite un coup d'œil.
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../theme/theme';
import { usePortfolio } from '../context/PortfolioContext';
import { useSettings } from '../context/SettingsContext';
import { useToolValues } from '../hooks/useToolValues';

// L'ordre compte : ce qu'on ouvre le plus souvent d'abord.
// `needsData` : analyser n'a de sens qu'avec un patrimoine saisi.
const GROUPS = [
  {
    key: 'daily',
    tools: [
      { route: 'Budget', icon: 'git-network-outline', key: 'budget' },
      { route: 'Plans', icon: 'repeat-outline', key: 'plans' },
      { route: 'PassiveIncome', icon: 'cash-outline', key: 'income', needsData: true },
    ],
  },
  {
    key: 'analyze',
    tools: [
      { route: 'Diversification', icon: 'globe-outline', key: 'diversification', needsData: true },
      { route: 'Rebalance', icon: 'pie-chart-outline', key: 'rebalance' },
      { route: 'Fees', icon: 'receipt-outline', key: 'fees', needsData: true },
      { route: 'Benchmark', icon: 'git-compare-outline', key: 'benchmark', needsData: true },
      { route: 'Markets', icon: 'pulse-outline', key: 'markets', needsData: true },
      { route: 'Tax', icon: 'document-text-outline', key: 'tax', needsData: true, france: true },
    ],
  },
  {
    key: 'future',
    tools: [
      { route: 'Goals', icon: 'flag-outline', key: 'goals' },
      { route: 'Projection', icon: 'trending-up', key: 'projection' },
      { route: 'Independence', icon: 'sunny-outline', key: 'independence' },
      { route: 'HomeBuy', icon: 'key-outline', key: 'homeBuy' },
    ],
  },
  {
    key: 'situation',
    tools: [
      { route: 'Profile', icon: 'compass-outline', key: 'profile' },
      { route: 'Wealth', icon: 'home-outline', key: 'wealth' },
    ],
  },
];

const ToolsScreen = ({ navigation }) => {
  const theme = useTheme();
  const { t, abroad } = useSettings();
  const { totals, cash } = usePortfolio();
  const values = useToolValues();
  const hasAnything = totals.heldCount > 0 || cash.accounts.length > 0;
  const shown = (tool) => (hasAnything || !tool.needsData) && !(tool.france && abroad);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]} accessibilityRole="header">{t('nav.tools')}</Text>
      </View>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {GROUPS.map((group) => (
          <View key={group.key} style={styles.group}>
            <Text style={[styles.groupTitle, { color: theme.colors.textSecondary }]}>{t(`tools.groups.${group.key}`)}</Text>
            <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              {group.tools.filter(shown).map((tool, i) => {
                const value = values[tool.key];
                const title = t(`${tool.key}.title`);
                return (
                  <TouchableOpacity
                    key={tool.route}
                    onPress={() => {
                      Haptics.selectionAsync();
                      navigation.navigate(tool.route);
                    }}
                    activeOpacity={0.6}
                    accessibilityRole="button"
                    accessibilityLabel={value ? `${title}, ${value.text}` : title}
                    style={[styles.row, i > 0 && { borderTopColor: theme.colors.borderLight, borderTopWidth: StyleSheet.hairlineWidth }]}
                  >
                    <Ionicons name={tool.icon} size={20} color={theme.colors.primary} style={styles.icon} />
                    <Text style={[styles.label, { color: theme.colors.text }]} numberOfLines={1}>{title}</Text>
                    {value && (
                      <Text
                        style={[styles.value, { color: value.alert ? theme.colors.primary : theme.colors.textSecondary }, value.alert && styles.alert]}
                        numberOfLines={1}
                      >
                        {value.text}
                      </Text>
                    )}
                    <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8, minHeight: 44, justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  group: { marginBottom: 16 },
  groupTitle: { fontSize: 13, fontWeight: '700', marginBottom: 6, marginLeft: 4 },
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14 },
  icon: { width: 24, textAlign: 'center' },
  // Le nom prend la place libre ; un chiffre long ne l'écrase pas.
  label: { flex: 1, fontSize: 15, fontWeight: '600' },
  value: { fontSize: 13, maxWidth: '45%', textAlign: 'right', fontVariant: ['tabular-nums'] },
  alert: { fontWeight: '700' },
});

export default ToolsScreen;
