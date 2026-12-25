/**
 * Onglet « Outils » : une grille de tuiles, une icône et un nom court par
 * outil, rangés en trois groupes. Pas de phrase sous chaque outil : on
 * reconnaît d'un coup d'œil, le détail est dans l'outil lui-même.
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../theme/theme';
import { usePortfolio } from '../context/PortfolioContext';
import { useSettings } from '../context/SettingsContext';

// L'ordre compte : ce qu'on ouvre le plus souvent d'abord.
const GROUPS = [
  {
    key: 'wealth',
    // Analyser n'a de sens qu'avec un patrimoine saisi.
    needsData: true,
    tools: [
      { route: 'PassiveIncome', icon: 'cash-outline', key: 'income' },
      { route: 'Diversification', icon: 'globe-outline', key: 'diversification' },
      { route: 'Fees', icon: 'receipt-outline', key: 'fees' },
      { route: 'Benchmark', icon: 'git-compare-outline', key: 'benchmark' },
      { route: 'Tax', icon: 'document-text-outline', key: 'tax', france: true },
      { route: 'Markets', icon: 'pulse-outline', key: 'markets' },
    ],
  },
  {
    key: 'projects',
    tools: [
      { route: 'Goals', icon: 'flag-outline', key: 'goals' },
      { route: 'Projection', icon: 'trending-up', key: 'projection' },
      { route: 'Independence', icon: 'sunny-outline', key: 'independence' },
      { route: 'HomeBuy', icon: 'key-outline', key: 'homeBuy' },
    ],
  },
  {
    key: 'manage',
    tools: [
      { route: 'Budget', icon: 'git-network-outline', key: 'budget' },
      { route: 'Plans', icon: 'repeat-outline', key: 'plans' },
      { route: 'Rebalance', icon: 'pie-chart-outline', key: 'rebalance' },
      { route: 'Wealth', icon: 'home-outline', key: 'wealth' },
      { route: 'Profile', icon: 'compass-outline', key: 'profile' },
    ],
  },
];

const ToolsScreen = ({ navigation }) => {
  const theme = useTheme();
  const { t, abroad } = useSettings();
  const { totals, cash } = usePortfolio();
  const hasAnything = totals.heldCount > 0 || cash.accounts.length > 0;
  // Trois tuiles par ligne, quelle que soit la largeur de l'écran.
  const { width } = useWindowDimensions();
  const tileWidth = Math.floor((width - PADDING * 2 - GAP * 2) / 3);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]} accessibilityRole="header">{t('nav.tools')}</Text>
      </View>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {GROUPS.filter((g) => !g.needsData || hasAnything).map((group) => (
          <View key={group.key} style={styles.group}>
            <Text style={[styles.groupTitle, { color: theme.colors.textSecondary }]}>{t(`tools.groups.${group.key}`)}</Text>
            <View style={styles.grid}>
              {group.tools.filter((tool) => !(tool.france && abroad)).map((tool) => (
                <TouchableOpacity
                  key={tool.route}
                  onPress={() => {
                    Haptics.selectionAsync();
                    navigation.navigate(tool.route);
                  }}
                  activeOpacity={0.6}
                  accessibilityRole="button"
                  accessibilityLabel={t(`${tool.key}.title`)}
                  style={[styles.tile, { width: tileWidth, backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                >
                  <View style={[styles.icon, { backgroundColor: theme.colors.primaryMuted }]}>
                    <Ionicons name={tool.icon} size={20} color={theme.colors.primary} />
                  </View>
                  <Text style={[styles.label, { color: theme.colors.text }]} numberOfLines={2}>{t(`tools.names.${tool.key}`)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const GAP = 10;
const PADDING = 16;

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8, minHeight: 44, justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  content: { paddingHorizontal: PADDING, paddingBottom: 32 },
  group: { marginBottom: 20 },
  groupTitle: { fontSize: 13, fontWeight: '700', marginBottom: 10, marginLeft: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: {
    minHeight: 96,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, fontWeight: '600', textAlign: 'center', lineHeight: 17 },
});

export default ToolsScreen;
