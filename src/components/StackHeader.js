/**
 * En-tête des écrans empilés : chevron de retour, titre à gauche, et une
 * action à droite si besoin. Le même dessin que les autres écrans de l'app.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../theme/theme';

const StackHeader = ({ title, onBack, backLabel, right = null }) => {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <TouchableOpacity onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel={backLabel}>
        <Ionicons name="chevron-back" size={26} color={theme.colors.text} />
      </TouchableOpacity>
      <Text style={[styles.title, { color: theme.colors.text }]} numberOfLines={1} accessibilityRole="header">{title}</Text>
      {right}
    </View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, gap: 4 },
  back: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 20, fontWeight: '700' },
});

export default StackHeader;
