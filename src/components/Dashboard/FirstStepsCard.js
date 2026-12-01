/**
 * Premiers pas, en haut de l'accueil tant que le patrimoine est vide : les
 * quelques saisies qui rendent l'app utile, cochées au fur et à mesure, et
 * la restauration d'une sauvegarde pour qui change de téléphone.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../theme/theme';
import { useSettings } from '../../context/SettingsContext';
import { usePortfolio } from '../../context/PortfolioContext';
import { usePlanning } from '../../context/PlanningContext';

const FirstStepsCard = ({ navigation }) => {
  const theme = useTheme();
  const { t } = useSettings();
  const { transactions, cashAccounts } = usePortfolio();
  const { accountInstitutions } = usePlanning();

  const steps = [
    { key: 'accounts', icon: 'briefcase-outline', done: Object.values(accountInstitutions || {}).some(Boolean), go: () => navigation.navigate('AccountsSettings') },
    { key: 'cash', icon: 'wallet-outline', done: cashAccounts.length > 0, go: () => navigation.navigate('CashAccount', {}) },
    { key: 'buy', icon: 'add-circle-outline', done: transactions.length > 0, go: () => navigation.navigate('TransactionForm') },
  ];

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('firstSteps.title')}</Text>
      {steps.map((s) => (
        <TouchableOpacity
          key={s.key}
          style={styles.row}
          onPress={() => {
            Haptics.selectionAsync();
            s.go();
          }}
          accessibilityRole="button"
          accessibilityState={{ checked: s.done }}
        >
          <View style={[styles.icon, { backgroundColor: s.done ? theme.colors.successBg : theme.colors.primaryMuted }]}>
            <Ionicons name={s.done ? 'checkmark' : s.icon} size={18} color={s.done ? theme.colors.success : theme.colors.primary} />
          </View>
          <View style={styles.main}>
            <Text style={[styles.name, { color: s.done ? theme.colors.textSecondary : theme.colors.text }]}>{t(`firstSteps.${s.key}`)}</Text>
            <Text style={[styles.sub, { color: theme.colors.textTertiary }]}>{t(`firstSteps.${s.key}Sub`)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      ))}
      <TouchableOpacity
        onPress={() => navigation.navigate('Settings', { open: 'import' })}
        style={styles.restore}
        accessibilityRole="button"
      >
        <Ionicons name="cloud-download-outline" size={16} color={theme.colors.primary} />
        <Text style={[styles.restoreText, { color: theme.colors.primary }]}>{t('firstSteps.restore')}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginBottom: 12, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 56 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '600' },
  sub: { fontSize: 12 },
  restore: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  restoreText: { fontSize: 14, fontWeight: '600' },
});

export default FirstStepsCard;
