import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkColors, lightColors } from './tokens';

const STORAGE_KEY = 'wellflow_theme';
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState('system');
  const [systemScheme, setSystemScheme] = useState(
    () => Appearance.getColorScheme() || 'light',
  );

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setPreference(stored);
        }
      })
      .catch(() => {});

    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme === 'dark' ? 'dark' : 'light');
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const resolvedTheme = preference === 'system' ? systemScheme : preference;
  const isDark = resolvedTheme === 'dark';

  const setTheme = useCallback(async (nextPreference) => {
    setPreference(nextPreference);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, nextPreference);
    } catch {
      // Ignore storage persistence failure so UI theme remains responsive.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark');
  }, [isDark, setTheme]);

  const value = useMemo(
    () => ({
      preference,
      theme: resolvedTheme,
      isDark,
      colors: isDark ? darkColors : lightColors,
      setTheme,
      toggleTheme,
    }),
    [preference, resolvedTheme, isDark, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return context;
}
