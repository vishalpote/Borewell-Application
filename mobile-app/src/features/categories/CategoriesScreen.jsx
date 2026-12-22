import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Archive, Check, CirclePlus, Edit3, Layers3, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import http, { getErrorMessage } from '../../shared/api/httpClient';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useToast } from '../../shared/hooks/useToast';
import { useTheme } from '../../shared/theme/ThemeProvider';
import {
  AppHeader,
  BannerMessage,
  Button,
  EmptyState,
  LoadingState,
  SearchBar,
  StatusPill,
  TextField,
  ToastBanner,
} from '../../shared/components';

export function CategoriesScreen({ navigation }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { toast, showToast } = useToast();

  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 200);
  const [activeOnly, setActiveOnly] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const { data } = await http.get('/categories', {
          params: {
            active: activeOnly ? 'true' : undefined,
            search: debouncedQuery.trim() || undefined,
          },
        });
        setItems(data.items || []);
      } catch (err) {
        setError(getErrorMessage(err, 'Could not load categories.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeOnly, debouncedQuery],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const openModal = (item = null) => {
    setEditing(item);
    setName(item?.name || '');
    setIsActive(item ? Boolean(item.active) : true);
    setModalError('');
    setModalOpen(true);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setModalError('Enter a category name.');
      return;
    }
    setSaving(true);
    setModalError('');
    try {
      if (editing) {
        await http.patch(`/categories/${editing.id}`, {
          name: trimmed,
          active: isActive,
        });
        showToast('Category updated.');
      } else {
        await http.post('/categories', { name: trimmed });
        showToast('Category added.');
      }
      setModalOpen(false);
      await load(false);
    } catch (err) {
      setModalError(getErrorMessage(err, 'Could not save this category.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeactivate = (item) => {
    Alert.alert(
      'Deactivate category?',
      `Deactivate "${item.name}"? Existing materials remain intact, and you can re-enable it later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              await http.delete(`/categories/${item.id}`);
              showToast('Category deactivated.');
              await load(false);
            } catch (err) {
              setError(getErrorMessage(err, 'Could not deactivate category.'));
            }
          },
        },
      ],
    );
  };

  const tones = [
    { bg: colors.greenPale, fg: colors.greenText },
    { bg: colors.blueBg, fg: colors.blueFg },
    { bg: colors.amberBg, fg: colors.amberFg },
    { bg: colors.violetBg, fg: colors.violetFg },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader
        title="Categories"
        subtitle="Organize the materials you sell"
        onBack={() => navigation.goBack()}
      />

      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.surface, borderBottomColor: colors.line },
        ]}
      >
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search categories…"
        />
        <View style={styles.toolbarRow}>
          <View style={styles.switchRow}>
            <Switch
              value={activeOnly}
              onValueChange={setActiveOnly}
              trackColor={{ false: colors.lineStrong, true: colors.green }}
              thumbColor="#ffffff"
            />
            <Text style={[styles.switchLabel, { color: colors.inkSoft }]}>
              Active only ({items.length})
            </Text>
          </View>
          <Button
            title="Add category"
            size="sm"
            leftIcon={<CirclePlus size={15} color="#ffffff" />}
            onPress={() => openModal(null)}
          />
        </View>
      </View>

      {error ? (
        <View style={styles.errorWrap}>
          <BannerMessage
            type="error"
            message={error}
            onRetry={() => load(false)}
            onDismiss={() => setError('')}
          />
        </View>
      ) : null}

      {loading && !refreshing ? (
        <LoadingState message="Loading categories…" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor={colors.green}
              colors={[colors.green]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={<Layers3 size={22} color={colors.greenText} />}
              title={query ? 'No categories found' : 'Make your catalogue your own'}
              subtitle="Add a category that matches the way you organize borewell materials."
              actionLabel="Add a category"
              actionIcon={<CirclePlus size={15} color="#ffffff" />}
              onAction={() => openModal(null)}
            />
          }
          renderItem={({ item, index }) => {
            const tone = tones[index % tones.length];
            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: tone.bg }]}>
                  <Layers3 size={18} color={tone.fg} />
                </View>
                <View style={styles.cardCopy}>
                  <Text style={[styles.cardTitle, { color: colors.inkStrong }]}>
                    {item.name}
                  </Text>
                  <Text style={[styles.cardSub, { color: colors.muted }]}>
                    {item.active ? 'Available in your catalogue' : 'Inactive category'}
                  </Text>
                </View>
                <StatusPill status={item.active ? 'active' : 'inactive'} />
                <View style={styles.cardActions}>
                  <Pressable
                    onPress={() => openModal(item)}
                    hitSlop={8}
                    accessibilityLabel={`Edit ${item.name}`}
                    style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
                  >
                    <Edit3 size={15} color={colors.inkSoft} />
                  </Pressable>
                  {item.active ? (
                    <Pressable
                      onPress={() => confirmDeactivate(item)}
                      hitSlop={8}
                      accessibilityLabel={`Deactivate ${item.name}`}
                      style={[styles.iconBtn, { backgroundColor: colors.dangerBg }]}
                    >
                      <Archive size={15} color={colors.dangerFg} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          }}
        />
      )}

      <ToastBanner message={toast} />

      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalWrap}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
            onPress={() => setModalOpen(false)}
          />
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.line,
                paddingBottom: Math.max(insets.bottom, 18),
              },
            ]}
          >
            <View style={styles.modalHead}>
              <View style={styles.modalCopy}>
                <Text style={[styles.kicker, { color: colors.muted }]}>
                  SHOP CATALOGUE
                </Text>
                <Text style={[styles.modalTitle, { color: colors.inkStrong }]}>
                  {editing ? 'Edit category' : 'Add category'}
                </Text>
              </View>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={10}>
                <X size={20} color={colors.muted} />
              </Pressable>
            </View>

            {modalError ? <BannerMessage type="error" message={modalError} /> : null}

            <TextField
              label="Category name"
              required
              value={name}
              onChangeText={setName}
              placeholder="e.g. Borewell accessories"
              maxLength={100}
            />

            {editing ? (
              <View style={styles.activeRow}>
                <Text style={[styles.activeLabel, { color: colors.inkSoft }]}>
                  Active in catalogue
                </Text>
                <Switch
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ false: colors.lineStrong, true: colors.green }}
                  thumbColor="#ffffff"
                />
              </View>
            ) : null}

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="quiet"
                onPress={() => setModalOpen(false)}
                style={styles.flexBtn}
              />
              <Button
                title={editing ? 'Save changes' : 'Add category'}
                loading={saving}
                leftIcon={<Check size={15} color="#ffffff" />}
                onPress={handleSave}
                style={styles.flexBtn}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: {
    padding: 14,
    gap: 10,
    borderBottomWidth: 1,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorWrap: {
    padding: 14,
    paddingBottom: 0,
  },
  listContent: {
    padding: 14,
    gap: 10,
    paddingBottom: 28,
  },
  card: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    padding: 18,
    gap: 14,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalCopy: { flex: 1 },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 2,
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  activeLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  flexBtn: {
    flex: 1,
  },
});
