import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Monitor, Moon, Sun } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeProvider';

export function ThemeModeBar({ variant = 'pill' }) {
  const { isDark, preference, setTheme, toggleTheme, colors } = useTheme();

  if (variant === 'segmented') {
    const items = [
      { key: 'light', label: 'Light', Icon: Sun },
      { key: 'dark', label: 'Dark', Icon: Moon },
      { key: 'system', label: 'Auto', Icon: Monitor },
    ];
    return (
      <View
        style={[
          styles.segmented,
          { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
        ]}
      >
        {items.map(({ key, label, Icon }) => {
          const active = preference === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTheme(key)}
              style={[
                styles.segBtn,
                active && { backgroundColor: colors.surface },
              ]}
            >
              <Icon
                size={14}
                color={active ? colors.greenText : colors.muted}
              />
              <Text
                style={[
                  styles.segLabel,
                  { color: active ? colors.greenText : colors.muted },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <Pressable
      onPress={toggleTheme}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      style={[
        styles.pillBtn,
        {
          backgroundColor: colors.surfaceElevated,
          borderColor: colors.line,
        },
      ]}
    >
      {isDark ? (
        <Moon size={15} color="#79d8b0" />
      ) : (
        <Sun size={15} color="#c9861d" />
      )}
      <Text style={[styles.pillText, { color: colors.inkSoft }]}>
        {isDark ? 'Dark' : 'Light'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 11,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  segLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
});
