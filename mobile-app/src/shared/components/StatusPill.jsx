import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export function StatusPill({ status = 'active', label }) {
  const { colors } = useTheme();

  const config = {
    active: {
      bg: colors.successBg,
      fg: colors.successFg,
      dot: colors.green,
      text: label || 'Active',
    },
    inactive: {
      bg: colors.badgeInactiveBg,
      fg: colors.badgeInactiveFg,
      dot: colors.badgeInactiveDot,
      text: label || 'Inactive',
    },
    draft: {
      bg: colors.amberBg,
      fg: colors.amberFg,
      dot: colors.amberFg,
      text: label || 'Draft',
    },
    issued: {
      bg: colors.successBg,
      fg: colors.successFg,
      dot: colors.green,
      text: label || 'Issued',
    },
    gst: {
      bg: colors.greenPale,
      fg: colors.greenText,
      dot: colors.green,
      text: label || 'GST',
    },
    nongst: {
      bg: colors.surfaceMuted,
      fg: colors.muted,
      dot: colors.mutedSoft,
      text: label || 'Non-GST',
    },
  }[status] || {
    bg: colors.surfaceMuted,
    fg: colors.inkSoft,
    dot: colors.muted,
    text: label || status,
  };

  return (
    <View style={[styles.pill, { backgroundColor: config.bg }]}>
      <View style={[styles.dot, { backgroundColor: config.dot }]} />
      <Text style={[styles.text, { color: config.fg }]}>{config.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
