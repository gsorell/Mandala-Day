import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SpecialDay } from '../data/specialDays';
import { colors, typography, spacing, borderRadius } from '../utils/theme';

interface SpecialDayCardProps {
  day: SpecialDay;
}

/**
 * A quiet dedication card for a single date (see `data/specialDays.ts`).
 * Tapping reveals the original Pāli beneath the English rendering.
 */
export const SpecialDayCard: React.FC<SpecialDayCardProps> = ({ day }) => {
  const [showPali, setShowPali] = useState(false);

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={!day.pali}
      onPress={() => setShowPali((v) => !v)}
      accessibilityRole="button"
      accessibilityHint={day.pali ? (showPali ? 'Hides the Pāli' : 'Shows the original Pāli') : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.lotus}>🪷</Text>
        <Text style={styles.teaching}>{day.teaching}</Text>
        <Text style={styles.source}>— {day.source}</Text>

        {showPali && day.pali && <Text style={styles.pali}>{day.pali}</Text>}

        <View style={styles.divider} />
        <Text style={styles.dedication}>{day.dedication}</Text>

        {day.pali && <Text style={styles.hint}>{showPali ? 'Tap to hide Pāli' : 'Tap for the Pāli'}</Text>}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.ritualSurface,
    borderColor: colors.tarnishedGold,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    alignItems: 'center',
  },
  lotus: {
    fontSize: typography.fontSizes.xl,
    marginBottom: spacing.sm,
  },
  teaching: {
    color: colors.textPrimary,
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.light,
    lineHeight: typography.fontSizes.md * typography.lineHeights.relaxed,
    textAlign: 'center',
  },
  source: {
    color: colors.agedBrass,
    fontSize: typography.fontSizes.xs,
    letterSpacing: typography.letterSpacing.relaxed,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  pali: {
    color: colors.textSecondary,
    fontSize: typography.fontSizes.sm,
    fontStyle: 'italic',
    lineHeight: typography.fontSizes.sm * typography.lineHeights.normal,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  divider: {
    width: 40,
    height: 1,
    backgroundColor: colors.charcoal,
    marginVertical: spacing.md,
  },
  dedication: {
    color: colors.completeMandala,
    fontSize: typography.fontSizes.sm,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  hint: {
    color: colors.textTertiary,
    fontSize: typography.fontSizes.micro,
    marginTop: spacing.md,
  },
});
