/**
 * Explication repliée : une ligne « Comment c'est calculé », et le texte
 * seulement si on le demande. Pour les méthodes et les sources ; un
 * avertissement, lui, reste affiché.
 */

import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useSettings } from '../context/SettingsContext';
import { useTheme } from '../theme/theme';

/** @param {{ texts: (string|false|null|undefined)[], style?: object }} props un paragraphe par texte, les vides sont ignorés */
const Details = ({ texts, style }) => {
  const theme = useTheme();
  const { t } = useSettings();
  const [open, setOpen] = useState(false);
  const shown = texts.filter(Boolean);
  if (!shown.length) return null;
  return (
    <View style={[styles.box, style]}>
      <TouchableOpacity
        onPress={() => setOpen((v) => !v)}
        style={styles.head}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>{t('common.howCalculated')}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={theme.colors.textTertiary} />
      </TouchableOpacity>
      {open && shown.map((text) => (
        <Text key={text} style={[styles.text, { color: theme.colors.textSecondary }]}>{text}</Text>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { marginTop: 6 },
  head: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, minHeight: 40 },
  label: { fontSize: 12, fontWeight: '600' },
  text: { fontSize: 12, lineHeight: 17, marginBottom: 6 },
});

export default Details;
