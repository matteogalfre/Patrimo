/**
 * État vide d'un écran : ce qui manque, et un bouton qui y mène directement
 * plutôt qu'une simple phrase.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../theme/theme';

/**
 * @param {{icon: string, text: string, actions?: Array<{label: string, onPress: () => void}>}} props
 *   la première action est mise en avant, les suivantes en lien
 */
const EmptyState = ({ icon, text, actions = [] }) => {
  const theme = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={40} color={theme.colors.textTertiary} />
      <Text style={[styles.text, { color: theme.colors.textSecondary }]}>{text}</Text>
      {actions.map((a, i) => (
        <TouchableOpacity
          key={a.label}
          onPress={() => {
            Haptics.selectionAsync();
            a.onPress();
          }}
          style={i === 0 ? [styles.primary, { backgroundColor: theme.colors.primary }] : styles.secondary}
          accessibilityRole="button"
        >
          <Text style={[styles.label, { color: i === 0 ? theme.colors.onPrimary : theme.colors.primary }]}>{a.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  empty: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 24, gap: 12 },
  text: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  primary: { minHeight: 48, borderRadius: 12, paddingHorizontal: 20, justifyContent: 'center', marginTop: 4 },
  secondary: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  label: { fontSize: 15, fontWeight: '700' },
});

export default EmptyState;
