import React, { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Search, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

export function SelectPickerModal({
  visible,
  title,
  subtitle,
  options = [],
  selectedValue = '',
  onSelect,
  onClose,
  searchable = true,
  searchPlaceholder = 'Search…',
  emptyText = 'No options available.',
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return options;
    return options.filter((opt) => {
      const label = String(opt.label || '').toLowerCase();
      const sub = String(opt.subtitle || '').toLowerCase();
      return label.includes(trimmed) || sub.includes(trimmed);
    });
  }, [options, query]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const handlePick = (val) => {
    setQuery('');
    onSelect(val);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.overlayWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
          onPress={handleClose}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={styles.handleBar}>
            <View style={[styles.handle, { backgroundColor: colors.lineStrong }]} />
          </View>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.title, { color: colors.inkStrong }]}>{title}</Text>
              {subtitle ? (
                <Text style={[styles.subtitle, { color: colors.muted }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              accessibilityLabel="Close"
              style={[styles.closeBtn, { backgroundColor: colors.surfaceMuted }]}
            >
              <X size={18} color={colors.inkSoft} />
            </Pressable>
          </View>

          {searchable ? (
            <View
              style={[
                styles.searchWrap,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.lineStrong,
                },
              ]}
            >
              <Search size={16} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={searchPlaceholder}
                placeholderTextColor={colors.mutedSoft}
                style={[styles.searchInput, { color: colors.ink }]}
                autoCorrect={false}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <X size={15} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <FlatList
            data={filtered}
            keyExtractor={(item, idx) => `${String(item.value)}-${idx}`}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                {emptyText}
              </Text>
            }
            renderItem={({ item }) => {
              const active = item.value === selectedValue;
              return (
                <Pressable
                  onPress={() => handlePick(item.value)}
                  style={({ pressed }) => [
                    styles.optionRow,
                    {
                      backgroundColor: active
                        ? colors.greenPale
                        : pressed
                          ? colors.surfaceHover
                          : 'transparent',
                      borderColor: active ? colors.greenPaleBorder : 'transparent',
                    },
                  ]}
                >
                  <View style={styles.optionCopy}>
                    <Text
                      style={[
                        styles.optionLabel,
                        { color: active ? colors.greenText : colors.ink },
                      ]}
                    >
                      {item.label}
                    </Text>
                    {item.subtitle ? (
                      <Text style={[styles.optionSub, { color: colors.muted }]}>
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                  {active ? <Check size={17} color={colors.green} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    maxHeight: '82%',
    paddingHorizontal: 18,
  },
  handleBar: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    height: 42,
    marginTop: 6,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 4,
  },
  list: {
    maxHeight: 360,
  },
  listContent: {
    paddingVertical: 4,
    gap: 4,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 13,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  optionCopy: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  optionSub: {
    fontSize: 12,
    marginTop: 2,
  },
});
