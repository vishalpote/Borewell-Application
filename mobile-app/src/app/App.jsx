import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { onServerWakeChange } from '../shared/api/httpClient';
import { ThemeProvider, useTheme } from '../shared/theme/ThemeProvider';
import { AuthProvider } from './providers/AuthProvider';
import { AppNavigator } from './navigation/AppNavigator';

function WakingBanner() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [waking, setWaking] = useState(false);

  useEffect(() => onServerWakeChange(setWaking), []);

  if (!waking) return null;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wakeWrap,
        { top: Math.max(insets.top, 8) + 6 },
      ]}
    >
      <View
        style={[
          styles.wakePill,
          {
            backgroundColor: colors.surface,
            borderColor: colors.greenPaleBorder,
          },
        ]}
      >
        <ActivityIndicator size="small" color={colors.green} />
        <Text style={[styles.wakeText, { color: colors.inkStrong }]}>
          Waking up server… first load may take ~50s
        </Text>
      </View>
    </View>
  );
}

function ThemedRoot() {
  const { isDark, colors } = useTheme();

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.green,
      background: colors.canvas,
      card: colors.surface,
      text: colors.inkStrong,
      border: colors.line,
      notification: colors.green,
    },
  };

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.surface}
        translucent={false}
      />
      <NavigationContainer theme={navTheme}>
        <AppNavigator />
      </NavigationContainer>
      <WakingBanner />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <ThemedRoot />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  wakeWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 99,
  },
  wakePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  wakeText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
