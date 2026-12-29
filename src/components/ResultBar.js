/**
 * Rappel du résultat en haut d'un simulateur, quand le vrai est sorti de
 * l'écran. Un toucher y remonte. Voir hooks/useResultBar.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useTheme } from '../theme/theme';

export const RESULT_BAR_HEIGHT = 58;

const ResultBar = ({ visible, label, value, color, sideLabel, sideValue, sideColor, onPress }) => {
  const theme = useTheme();
  if (!visible) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(120)}
      exiting={FadeOut.duration(120)}
      style={[styles.bar, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}
    >
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={styles.row} accessibilityRole="button">
        <View style={styles.main}>
          <Text style={[styles.label, { color: theme.colors.textSecondary }]} numberOfLines={1}>{label}</Text>
          <Text style={[styles.value, { color: color || theme.colors.text }]} numberOfLines={1}>{value}</Text>
        </View>
        {!!sideValue && (
          <View style={styles.side}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]} numberOfLines={1}>{sideLabel}</Text>
            <Text style={[styles.sideValue, { color: sideColor || theme.colors.text }]} numberOfLines={1}>{sideValue}</Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, height: RESULT_BAR_HEIGHT, borderBottomWidth: 1 },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  main: { flex: 1 },
  side: { alignItems: 'flex-end', maxWidth: '45%' },
  label: { fontSize: 12, fontWeight: '500' },
  value: { fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sideValue: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

export default ResultBar;
