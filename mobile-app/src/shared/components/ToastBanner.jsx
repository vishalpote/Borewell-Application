import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeProvider';

export function ToastBanner({ message }) {
  const { colors } = useTheme();
  if (!message) return null;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.toast,
        {
          backgroundColor: colors.inkStrong,
          borderColor: colors.lineStrong,
        },
      ]}
    >
      <View style={[styles.checkCircle, { backgroundColor: colors.green }]}>
        <Check size={12} color="#ffffff" strokeWidth={3} />
      </View>
      <Text style={[styles.text, { color: colors.surface }]} numberOfLines={2}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 20,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    elevation: 6,
    zIndex: 100,
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
});
