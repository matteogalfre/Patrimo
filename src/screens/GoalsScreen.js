/**
 * Objectifs : un montant à atteindre à une date, avec la progression et ce
 * qu'il faudrait épargner chaque mois pour y arriver. Plus l'épargne de
 * précaution : combien de mois de dépenses les liquidités couvrent.
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../theme/theme';
import { usePortfolio } from '../context/PortfolioContext';
import { useSettings } from '../context/SettingsContext';
import { usePlanning } from '../context/PlanningContext';
import Details from '../components/Details';
import DateField from '../components/Transaction/DateField';
import { ConfirmModal } from '../components';
import { useMyNumbers } from '../hooks/useMyNumbers';
import { averageCashRate, realRate, SCENARIOS } from '../core/projection';
import { emergencyFund, goalMoney, goalStatus, sharedSources } from '../core/goals';
import { availableCash, splitCash } from '../core/cash';
import { reserveMonths } from '../core/profile';
import { formatDate, formatPercent } from '../utils/formatters';
import { normalizeNumber } from '../utils/parseNumber';
import { useAccounts } from '../hooks/useAccounts';
import { BACK_IF_OPEN } from '../constants/navigation';

const parseNum = (s) => {
  const n = Number(normalizeNumber(s ?? ''));
  return Number.isFinite(n) ? n : null;
};

const inFiveYears = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 5);
  return d;
};

const GoalsScreen = ({ navigation }) => {
  const theme = useTheme();
  const { t, locale, formatAmount, currencySymbol } = useSettings();
  const { label: accountLabel, envelopes } = useAccounts();
  const { overview, cash, positions } = usePortfolio();
  const { goals, addGoal, updateGoal, removeGoal, monthlyExpenses, setMonthlyExpenses, profile } = usePlanning();
  // La même règle que Projection : l'investi va aux placements, le reste du budget dort sur les comptes.
  const numbers = useMyNumbers();
  const monthly = numbers.monthlyInvest || 0;
  const monthlyKept = numbers.monthlyKept || 0;
  // Avec un budget, ses dépenses font foi (lecture seule ici) ; sinon on les saisit.
  const expensesFromBudget = numbers.expensesFrom === 'budget';

  const [expensesInput, setExpensesInput] = useState(monthlyExpenses ? String(monthlyExpenses) : '');
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState(inFiveYears());
  const [error, setError] = useState(null);
  const [kind, setKind] = useState(null);
  // Objectif en cours de modification (null : nouvel objectif) et comptes qu'il compte (vide : tout).
  const [editingId, setEditingId] = useState(null);
  const [sources, setSources] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Le formulaire ne s'ouvre qu'à la demande, puis la page va jusqu'à lui.
  const [formOpen, setFormOpen] = useState(false);
  const scrollRef = useRef(null);
  const formY = useRef(null);
  const scrollToForm = () => scrollRef.current?.scrollTo({ y: Math.max(0, formY.current - 8), animated: true });
  const openForm = () => {
    if (formOpen) scrollToForm();
    else setFormOpen(true);
  };

  // PEE et PERCOL comptent avec les placements, pas avec les liquidités.
  const split = useMemo(() => splitCash(cash.accounts), [cash.accounts]);
  const base = useMemo(() => ({
    invested: Math.max(0, overview.investedValue ?? overview.value - cash.total) + split.funds,
    cash: split.liquid,
    // En euros d'aujourd'hui : la cible garde son pouvoir d'achat.
    cashRate: realRate(averageCashRate(split.liquid, cash.yearlyInterest)),
    annualRate: SCENARIOS.median,
    monthly,
    monthlyCash: monthlyKept,
  }), [overview, cash, monthly, monthlyKept, split]);

  // Seul l'argent disponible tout de suite compte ; la cible suit le profil
  // (6 mois pour des revenus irréguliers, plus avec des enfants).
  const fund = emergencyFund({
    cash: availableCash(cash.accounts),
    monthlyExpenses: numbers.expenses,
    target: reserveMonths(profile?.answers),
  });
  const gaugeMax = fund ? Math.max(12, fund.high + 3) : 12;
  const gaugePos = fund ? Math.min(1, fund.months / gaugeMax) : 0;
  const cardStyle = [styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }];
  const levelColor = { low: theme.colors.warning, ok: theme.colors.success, high: theme.colors.primary };

  const saveExpenses = () => {
    const n = parseNum(expensesInput);
    setMonthlyExpenses(n);
    if (!(n > 0)) setExpensesInput('');
  };

  // Projets cochés dans le questionnaire, pas encore devenus des objectifs :
  // un toucher pré-remplit le nom et l'échéance, il reste le montant à mettre.
  const monthsFromNow = (months) => {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    return d;
  };
  const answers = profile?.answers || {};
  const suggestions = [
    answers.projects?.includes('home') && { kind: 'home', months: answers.homeWhen === 'soon' ? 18 : 48 },
    answers.projects?.includes('car') && { kind: 'car', months: 24 },
    answers.projects?.includes('bigSpend') && { kind: 'bigSpend', months: 12 },
  ].filter((x) => x && !goals.some((g) => g.kind === x.kind));
  const applySuggestion = (sug) => {
    Haptics.selectionAsync();
    setKind(sug.kind);
    setName(t(`goals.suggest.${sug.kind}.name`));
    setDate(monthsFromNow(sug.months));
    setError(null);
  };
  const suggestionHint = kind ? t(`goals.suggest.${kind}.hint`) : null;

  const resetForm = () => {
    setName('');
    setTarget('');
    setDate(inFiveYears());
    setError(null);
    setKind(null);
    setEditingId(null);
    setSources([]);
    setFormOpen(false);
    formY.current = null;
  };

  const submitGoal = () => {
    const amount = parseNum(target);
    if (!name.trim() || !(amount > 0)) {
      setError(t('goals.errors.form'));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    const fields = { name: name.trim(), target: amount, date: date.toISOString(), sources, ...(kind ? { kind } : {}) };
    if (editingId) updateGoal(editingId, fields);
    else addGoal(fields);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    resetForm();
  };

  // Toucher un objectif l'ouvre dans le formulaire.
  const editGoal = (goal) => {
    Haptics.selectionAsync();
    setEditingId(goal.id);
    setName(goal.name);
    setTarget(String(goal.target));
    setDate(new Date(goal.date));
    setKind(goal.kind || null);
    setSources(goal.sources || []);
    setError(null);
    openForm();
  };

  // Comptes qu'un objectif peut compter : les enveloppes détenues, puis chaque compte.
  const sourceOptions = useMemo(() => [
    ...envelopes
      .filter((acc) => positions.some((p) => p.isHeld && p.account === acc))
      .map((acc) => ({ key: `acc:${acc}`, label: accountLabel(acc, { short: true }) })),
    ...cash.accounts.map((a) => ({ key: `cash:${a.id}`, label: a.name })),
  ], [positions, cash.accounts, envelopes, accountLabel]);
  const toggleSource = (key) => {
    Haptics.selectionAsync();
    setSources((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };
  const shared = useMemo(() => new Set(sharedSources(goals)), [goals]);
  const labelOf = (key) => sourceOptions.find((o) => o.key === key)?.label || null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['top']}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back} accessibilityRole="button" accessibilityLabel={t('common.back')}>
            <Ionicons name="chevron-back" size={26} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: theme.colors.text }]}>{t('goals.title')}</Text>
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Épargne de précaution */}
          <View style={cardStyle}>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>{t('goals.fund.title')}</Text>
            {!fund && <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>{t('goals.fund.intro')}</Text>}
            <Text style={[styles.fieldLabel, { color: theme.colors.text }]}>{t('goals.fund.expenses')}</Text>
            {expensesFromBudget ? (
              <TouchableOpacity onPress={() => navigation.navigate('Budget', undefined, BACK_IF_OPEN)} accessibilityRole="button" style={styles.link}>
                <Text style={[styles.sub, { color: theme.colors.text }]}>
                  {t('goals.fund.fromBudget', { amount: formatAmount(numbers.expenses, { decimals: 0 }) })}
                </Text>
              </TouchableOpacity>
            ) : (
            <View style={[styles.inputRow, { borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}>
              <TextInput
                value={expensesInput}
                onChangeText={setExpensesInput}
                onEndEditing={saveExpenses}
                onSubmitEditing={saveExpenses}
                keyboardType="decimal-pad"
                returnKeyType="done"
                placeholder="0"
                placeholderTextColor={theme.colors.textTertiary}
                style={[styles.input, { color: theme.colors.text }]}
                accessibilityLabel={t('goals.fund.expenses')}
              />
              <Text style={[styles.suffix, { color: theme.colors.textTertiary }]}>{currencySymbol} / {t('projection.perMonth')}</Text>
            </View>
            )}
            {fund && (
              <>
                <Text style={[styles.big, { color: levelColor[fund.level] }]}>
                  {t('goals.fund.months', { value: fund.months.toLocaleString(locale, { maximumFractionDigits: 1 }) })}
                </Text>
                {/* Trois zones, et un repère qui dit où tu en es. */}
                <View style={styles.gauge}>
                  <View
                    style={[
                      styles.pin,
                      gaugePos < 0.15 ? { left: 0 } : gaugePos > 0.85 ? { right: 0 } : { left: `${gaugePos * 100}%`, transform: [{ translateX: -36 }] },
                    ]}
                  >
                    <View style={[styles.pinBubble, { backgroundColor: levelColor[fund.level] }]}>
                      <Text style={[styles.pinText, { color: theme.colors.onPrimary }]}>
                        {t('goals.fund.you', { value: fund.months.toLocaleString(locale, { maximumFractionDigits: 1 }) })}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.zones}>
                    <View style={[styles.zone, { flex: fund.low, backgroundColor: theme.colors.warningBg, borderColor: theme.colors.warning }]} />
                    <View style={[styles.zone, { flex: fund.high - fund.low, backgroundColor: theme.colors.successBg, borderColor: theme.colors.success }]} />
                    <View style={[styles.zone, { flex: gaugeMax - fund.high, backgroundColor: theme.colors.primaryMuted, borderColor: theme.colors.primary }]} />
                  </View>
                  <View style={[styles.marker, { left: `${gaugePos * 100}%`, backgroundColor: levelColor[fund.level], borderColor: theme.colors.surface }]} />
                </View>
                <View style={styles.zoneLabels}>
                  <Text style={[styles.zoneLabel, { flex: fund.low, color: fund.level === 'low' ? theme.colors.warning : theme.colors.textTertiary }]} numberOfLines={2}>{t('goals.fund.zones.low')}</Text>
                  <Text style={[styles.zoneLabel, styles.zoneCenter, { flex: fund.high - fund.low, color: fund.level === 'ok' ? theme.colors.success : theme.colors.textTertiary }]} numberOfLines={2}>
                    {t('goals.fund.zones.ok', { low: fund.low, high: fund.high })}
                  </Text>
                  <Text style={[styles.zoneLabel, styles.zoneRight, { flex: gaugeMax - fund.high, color: fund.level === 'high' ? theme.colors.primary : theme.colors.textTertiary }]} numberOfLines={2}>{t('goals.fund.zones.high')}</Text>
                </View>
                <Text style={[styles.sub, { color: theme.colors.text }]}>
                  {fund.level === 'low' && t('goals.fund.low', { amount: formatAmount(fund.shortfall, { decimals: 0 }), months: fund.low })}
                  {fund.level === 'ok' && t('goals.fund.ok')}
                  {fund.level === 'high' && t('goals.fund.high', { amount: formatAmount(fund.surplus, { decimals: 0 }), months: fund.high })}
                </Text>
                {fund.level === 'high' && (
                  <TouchableOpacity onPress={() => navigation.navigate('Projection', undefined, BACK_IF_OPEN)} accessibilityRole="button" style={styles.link}>
                    <Text style={[styles.linkText, { color: theme.colors.primary }]}>{t('goals.fund.simulate')}</Text>
                  </TouchableOpacity>
                )}
                <Details texts={[t('goals.fund.intro'), t('goals.fund.counted')]} />
              </>
            )}
          </View>

          {/* Objectifs */}
          {goals.map((goal) => {
            const money = goalMoney(goal, { positions, cashAccounts: cash.accounts, fallback: { invested: base.invested, cash: base.cash } });
            const s = goalStatus({ goal, base: { ...base, ...money } });
            const counted = (goal.sources || []).map(labelOf).filter(Boolean);
            const overlap = (goal.sources || []).filter((src) => shared.has(src)).map(labelOf).filter(Boolean);
            return (
              <TouchableOpacity key={goal.id} style={cardStyle} onPress={() => editGoal(goal)} activeOpacity={0.7} accessibilityRole="button" accessibilityHint={t('goals.editHint')}>
                <View style={styles.goalHead}>
                  <Text style={[styles.cardTitle, styles.flex, { color: theme.colors.text }]} numberOfLines={1}>{goal.name}</Text>
                  <Ionicons name="create-outline" size={18} color={theme.colors.textTertiary} />
                </View>
                <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>
                  {t('goals.targetLine', { amount: formatAmount(goal.target, { decimals: 0 }), date: formatDate(goal.date, { locale }) })}
                </Text>
                <View style={[styles.track, { backgroundColor: theme.colors.backgroundSecondary }]}>
                  <View style={[styles.fill, { width: `${s.progress}%`, backgroundColor: s.onTrack ? theme.colors.success : theme.colors.warning }]} />
                </View>
                <Text style={[styles.progress, { color: theme.colors.text }]}>
                  {t('goals.progress', { value: Math.round(s.progress) })}
                </Text>
                <Text style={[styles.sub, { color: s.onTrack ? theme.colors.success : theme.colors.warning }]}>
                  {s.reached
                    ? t('goals.reached')
                    : s.onTrack
                      ? t('goals.onTrack', { amount: formatAmount(s.projected, { decimals: 0 }) })
                      : t('goals.behind', { amount: formatAmount(s.neededMonthly, { decimals: 0 }), current: formatAmount(monthly, { decimals: 0 }) })}
                </Text>
                <Text style={[styles.counted, { color: theme.colors.textTertiary }]}>
                  {counted.length ? t('goals.countedFrom', { list: counted.join(', ') }) : t('goals.countedAll')}
                </Text>
                {overlap.length > 0 && (
                  <Text style={[styles.counted, { color: theme.colors.warning }]}>{t('goals.overlap', { list: overlap.join(', ') })}</Text>
                )}
              </TouchableOpacity>
            );
          })}

          {formOpen ? (
            <View
              style={cardStyle}
              onLayout={(e) => {
                const first = formY.current === null;
                formY.current = e.nativeEvent.layout.y;
                if (first) scrollToForm();
              }}
            >
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>{editingId ? t('goals.editTitle') : t('goals.newTitle')}</Text>
              {!editingId && suggestions.length > 0 && (
                <>
                  <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>{t('goals.suggest.intro')}</Text>
                  <View style={styles.suggestions}>
                    {suggestions.map((sug) => {
                      const active = kind === sug.kind;
                      return (
                        <TouchableOpacity
                          key={sug.kind}
                          onPress={() => applySuggestion(sug)}
                          style={[styles.suggestion, { borderColor: active ? theme.colors.primary : theme.colors.border, backgroundColor: active ? theme.colors.primaryMuted : theme.colors.background }]}
                          accessibilityRole="button"
                        >
                          <Ionicons name={{ home: 'key-outline', car: 'car-outline', bigSpend: 'sparkles-outline' }[sug.kind]} size={15} color={theme.colors.primary} />
                          <Text style={[styles.suggestionText, { color: theme.colors.text }]}>{t(`goals.suggest.${sug.kind}.name`)}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
              <Text style={[styles.fieldLabel, { color: theme.colors.text }]}>{t('goals.name')}</Text>
              <View style={[styles.inputRow, { borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder={t('goals.namePlaceholder')}
                  placeholderTextColor={theme.colors.textTertiary}
                  style={[styles.input, { color: theme.colors.text }]}
                  accessibilityLabel={t('goals.name')}
                />
              </View>
              <Text style={[styles.fieldLabel, { color: theme.colors.text }]}>{t('goals.target')}</Text>
              <View style={[styles.inputRow, { borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}>
                <TextInput
                  value={target}
                  onChangeText={setTarget}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={theme.colors.textTertiary}
                  style={[styles.input, { color: theme.colors.text }]}
                  accessibilityLabel={t('goals.target')}
                />
                <Text style={[styles.suffix, { color: theme.colors.textTertiary }]}>{currencySymbol}</Text>
              </View>
              {!!suggestionHint && <Text style={[styles.counted, { color: theme.colors.textTertiary }]}>{suggestionHint}</Text>}
              {kind === 'home' && (
                <TouchableOpacity onPress={() => navigation.navigate('HomeBuy', undefined, BACK_IF_OPEN)} accessibilityRole="button" style={styles.link}>
                  <Text style={[styles.linkText, { color: theme.colors.primary }]}>{t('homeBuy.fromGoal')}</Text>
                </TouchableOpacity>
              )}
              <Text style={[styles.fieldLabel, { color: theme.colors.text }]}>{t('goals.date')}</Text>
              <DateField value={date} onChange={setDate} label={t('goals.date')} allowFuture />
              {sourceOptions.length > 0 && (
                <>
                  <Text style={[styles.fieldLabel, { color: theme.colors.text }]}>{t('goals.sources')}</Text>
                  <Text style={[styles.counted, { color: theme.colors.textTertiary }]}>{t('goals.sourcesHint')}</Text>
                  <View style={styles.suggestions}>
                    {sourceOptions.map((o) => {
                      const on = sources.includes(o.key);
                      return (
                        <TouchableOpacity
                          key={o.key}
                          onPress={() => toggleSource(o.key)}
                          style={[styles.suggestion, { borderColor: on ? theme.colors.primary : theme.colors.border, backgroundColor: on ? theme.colors.primaryMuted : theme.colors.background }]}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                        >
                          {on && <Ionicons name="checkmark" size={15} color={theme.colors.primary} />}
                          <Text style={[styles.suggestionText, { color: theme.colors.text }]}>{o.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
              {!!error && <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text>}
              <TouchableOpacity style={[styles.button, { backgroundColor: theme.colors.primary }]} onPress={submitGoal} accessibilityRole="button">
                <Text style={[styles.buttonText, { color: theme.colors.onPrimary }]}>{editingId ? t('common.save') : t('goals.add')}</Text>
              </TouchableOpacity>
              <View style={styles.editActions}>
                <TouchableOpacity onPress={resetForm} style={styles.editAction} accessibilityRole="button">
                  <Text style={[styles.linkText, { color: theme.colors.textSecondary }]}>{t('common.cancel')}</Text>
                </TouchableOpacity>
                {!!editingId && (
                  <TouchableOpacity onPress={() => setConfirmDelete(true)} style={styles.editAction} accessibilityRole="button">
                    <Text style={[styles.linkText, { color: theme.colors.error }]}>{t('common.delete')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => {
                Haptics.selectionAsync();
                openForm();
              }}
              style={[styles.addBtn, { borderColor: theme.colors.primary }]}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={18} color={theme.colors.primary} />
              <Text style={[styles.addText, { color: theme.colors.primary }]}>{t('goals.add')}</Text>
            </TouchableOpacity>
          )}

          {goals.length > 0 && (
            <Details
              texts={[t('goals.note', {
                monthly: formatAmount(monthly, { decimals: 0 }),
                rate: formatPercent(SCENARIOS.median, { showSign: false, decimals: 0 }),
              })]}
              style={styles.details}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <ConfirmModal
        visible={confirmDelete}
        title={t('goals.deleteTitle', { name })}
        message={t('goals.deleteMsg')}
        confirmText={t('common.delete')}
        destructive
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (editingId) removeGoal(editingId);
          resetForm();
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, gap: 4 },
  back: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700' },
  content: { padding: 16, paddingBottom: 40 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  sub: { fontSize: 13, lineHeight: 18, marginTop: 6 },
  fieldLabel: { fontSize: 14, fontWeight: '600', marginTop: 14, marginBottom: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, paddingRight: 12 },
  input: { flex: 1, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12 },
  suffix: { fontSize: 13, fontWeight: '600' },
  big: { fontSize: 26, fontWeight: '700', marginTop: 14, marginBottom: 8, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 10 },
  fill: { height: 8, borderRadius: 4 },
  gauge: { marginTop: 14, paddingTop: 30, height: 30 + 14 },
  zones: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 },
  zone: { height: 14, borderBottomWidth: 2 },
  marker: { position: 'absolute', top: 26, width: 6, height: 22, marginLeft: -3, borderRadius: 3, borderWidth: 1.5 },
  pin: { position: 'absolute', top: 0, width: 72, alignItems: 'center' },
  pinBubble: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  pinText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  zoneLabels: { flexDirection: 'row', gap: 2, marginTop: 6 },
  zoneLabel: { fontSize: 10.5, fontWeight: '600' },
  zoneCenter: { textAlign: 'center' },
  zoneRight: { textAlign: 'right' },
  counted: { fontSize: 11, lineHeight: 15, marginTop: 8 },
  link: { minHeight: 40, justifyContent: 'center' },
  linkText: { fontSize: 14, fontWeight: '600' },
  editActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  editAction: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 4 },
  goalHead: { flexDirection: 'row', alignItems: 'center' },
  progress: { fontSize: 13, fontWeight: '600', marginTop: 6 },
  error: { fontSize: 12, fontWeight: '600', marginTop: 8 },
  button: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  details: { paddingHorizontal: 4 },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', paddingVertical: 14, marginBottom: 12 },
  addText: { fontSize: 15, fontWeight: '600' },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  suggestionText: { fontSize: 13, fontWeight: '600' },
});

export default GoalsScreen;
