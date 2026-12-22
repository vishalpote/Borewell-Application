import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, CheckCircle2, Info, RefreshCw, X } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeProvider';

export function BannerMessage({
  type = 'error',
  message,
  onDismiss,
  onRetry,
  retryLabel = 'Retry',
  style,
}) {
  const { colors } = useTheme();
  if (!message) return null;

  const tone = {
    error: {
      bg: colors.dangerBg,
      border: colors.dangerBorder,
      fg: colors.dangerFg,
      Icon: AlertCircle,
    },
    success: {
      bg: colors.successBg,
      border: colors.successBorder,
      fg: colors.successFg,
      Icon: CheckCircle2,
    },
    warning: {
      bg: colors.amberBg,
      border: colors.amberFg,
      fg: colors.amberFg,
      Icon: Info,
    },
    info: {
      bg: colors.greenPale,
      border: colors.greenPaleBorder,
      fg: colors.greenText,
      Icon: Info,
    },
  }[type] || {
    bg: colors.dangerBg,
    border: colors.dangerBorder,
    fg: colors.dangerFg,
    Icon: AlertCircle,
  };

  const Icon = tone.Icon;

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        { backgroundColor: tone.bg, borderColor: tone.border },
        style,
      ]}
    >
      <Icon size={16} color={tone.fg} style={styles.icon} />
      <Text style={[styles.text, { color: tone.fg }]}>{message}</Text>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          hitSlop={8}
          style={[styles.retryBtn, { borderColor: tone.border }]}
        >
          <RefreshCw size={12} color={tone.fg} />
          <Text style={[styles.retryText, { color: tone.fg }]}>{retryLabel}</Text>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable onPress={onDismiss} hitSlop={8} accessibilityLabel="Dismiss">
          <X size={15} color={tone.fg} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  icon: {
    flexShrink: 0,
  },
  text: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  retryText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
