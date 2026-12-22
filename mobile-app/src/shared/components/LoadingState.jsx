import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export function LoadingState({ message = 'Loading…', fullScreen = false }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        fullScreen && [styles.fullScreen, { backgroundColor: colors.canvas }],
      ]}
    >
      <ActivityIndicator size="small" color={colors.green} />
      <Text style={[styles.text, { color: colors.muted }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 150,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  fullScreen: {
    flex: 1,
  },
  text: {
    fontSize: 13.5,
    fontWeight: '500',
  },
});
