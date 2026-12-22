import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon = null,
  rightIcon = null,
  style,
  textStyle,
  accessibilityLabel,
}) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const palette = {
    primary: {
      bg: colors.green,
      bgPressed: colors.greenDark,
      border: 'transparent',
      fg: '#ffffff',
    },
    quiet: {
      bg: colors.surface,
      bgPressed: colors.surfaceHover,
      border: colors.lineStrong,
      fg: colors.inkSoft,
    },
    danger: {
      bg: colors.dangerBg,
      bgPressed: colors.dangerBg,
      border: colors.dangerBorder,
      fg: colors.dangerFg,
    },
    pale: {
      bg: colors.greenPale,
      bgPressed: colors.greenPale,
      border: colors.greenPaleBorder,
      fg: colors.greenText,
    },
  }[variant] || {
    bg: colors.green,
    bgPressed: colors.greenDark,
    border: 'transparent',
    fg: '#ffffff',
  };

  const minHeight = size === 'sm' ? 36 : 44;
  const paddingHorizontal = size === 'sm' ? 12 : 16;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight,
          paddingHorizontal,
          backgroundColor: pressed ? palette.bgPressed : palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.58 : 1,
        },
        style,
      ]}
    >
      <View style={styles.inner}>
        {loading ? (
          <ActivityIndicator size="small" color={palette.fg} />
        ) : (
          leftIcon
        )}
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            size === 'sm' ? styles.labelSm : styles.labelMd,
            { color: palette.fg },
            textStyle,
          ]}
        >
          {title}
        </Text>
        {!loading && rightIcon}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  label: {
    fontWeight: '600',
  },
  labelSm: {
    fontSize: 12.5,
  },
  labelMd: {
    fontSize: 14,
  },
});
