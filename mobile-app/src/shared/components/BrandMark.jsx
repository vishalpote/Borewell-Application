import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Activity } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeProvider';

export function BrandMark({ compact = false, showSubtitle = true }) {
  const { colors } = useTheme();
  const iconSize = compact ? 18 : 21;

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.badge,
          compact ? styles.badgeCompact : styles.badgeRegular,
          { backgroundColor: colors.green },
        ]}
      >
        <Activity size={iconSize} color="#ffffff" strokeWidth={2.5} />
      </View>
      <View>
        <Text
          style={[
            styles.wordmark,
            compact ? styles.wordmarkCompact : styles.wordmarkRegular,
            { color: colors.inkStrong },
          ]}
        >
          wellflow
          <Text style={{ color: colors.greenDark }}>.</Text>
        </Text>
        {showSubtitle && (
          <Text style={[styles.subtitle, { color: colors.mutedSoft }]}>
            BOREWELL SHOP
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRegular: {
    width: 38,
    height: 38,
    borderRadius: 12,
  },
  badgeCompact: {
    width: 34,
    height: 34,
    borderRadius: 10,
  },
  wordmark: {
    fontWeight: '800',
    letterSpacing: -0.7,
    lineHeight: 23,
  },
  wordmarkRegular: {
    fontSize: 21,
  },
  wordmarkCompact: {
    fontSize: 19,
  },
  subtitle: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginTop: 1,
  },
});
