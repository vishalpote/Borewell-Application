import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Archive, CirclePlus, Edit3, Package } from 'lucide-react-native';
import http, { getErrorMessage } from '../../shared/api/httpClient';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useToast } from '../../shared/hooks/useToast';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { formatINR } from '../../shared/utils/formatters';
import {
  AppHeader,
  BannerMessage,
  Button,
  EmptyState,
  LoadingState,
  SearchBar,
  StatusPill,
  ToastBanner,
} from '../../shared/components';
import { MaterialFormModal } from './MaterialFormModal';

const TYPE_FILTERS = [
  { key: 'all', label: 'All types' },
  { key: 'cable', label: 'Cable' },
  { key: 'pipe', label: 'Pipe' },
  { key: 'motor', label: 'Motor' },
  { key: 'fitting', label: 'Fitting' },
  { key: 'other', label: 'Other' },
];

const TYPE_NAMES = {
  cable: 'Cable',
  pipe: 'Pipe',
  motor: 'Motor',
  fitting: 'Fitting',
  other: 'Other',
};

export function MaterialsScreen() {
  const { colors } = useTheme();
  const { toast, showToast } = useToast();

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 220);
  const [kind, setKind] = useState('all');
  const [activeOnly, setActiveOnly] = useState(true);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const [materialsRes, categoriesRes, unitsRes] = await Promise.all([
          http.get('/materials', {
            params: {
              search: debouncedQuery.trim() || undefined,
              type: kind,
              active: activeOnly ? 'true' : undefined,
            },
          }),
          http.get('/categories', { params: { active: 'true' } }),
          http.get('/units', { params: { active: 'true' } }),
        ]);
        setItems(materialsRes.data.items || []);
        setCategories(categoriesRes.data.items || []);
        setUnits(unitsRes.data.items || []);
      } catch (err) {
        setError(
          getErrorMessage(err, 'Could not load materials. Please try again.'),
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedQuery, kind, activeOnly],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setModalOpen(true);
  };

  const confirmDeactivate = (item) => {
    Alert.alert(
      'Deactivate material?',
      `Deactivate "${item.name}"? It will no longer be available for new quotations or invoices.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              await http.delete(`/materials/${item.id}`);
              showToast('Material deactivated.');
              await load(false);
            } catch (err) {
              setError(getErrorMessage(err, 'Could not deactivate this material.'));
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader
        title="Material master"
        subtitle="Products, prices & tax details"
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
          placeholder="Search material or brand…"
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {TYPE_FILTERS.map((filter) => {
            const active = kind === filter.key;
            return (
              <Pressable
                key={filter.key}
                onPress={() => setKind(filter.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? colors.greenPale
                      : colors.surfaceElevated,
                    borderColor: active
                      ? colors.green
                      : colors.line,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? colors.greenText : colors.inkSoft },
                  ]}
                >
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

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
            title="Add material"
            size="sm"
            leftIcon={<CirclePlus size={15} color="#ffffff" />}
            onPress={openNew}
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
        <LoadingState message="Loading your materials…" />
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
              icon={<Package size={22} color={colors.greenText} />}
              title={
                query || kind !== 'all'
                  ? 'No matching materials'
                  : 'Your catalogue is ready for its first product'
              }
              subtitle={
                query || kind !== 'all'
                  ? 'Try a different search term or type filter.'
                  : 'Add a product to keep its price, unit and tax details ready for documents.'
              }
              actionLabel={!query && kind === 'all' ? 'Add first material' : undefined}
              actionIcon={<CirclePlus size={15} color="#ffffff" />}
              onAction={!query && kind === 'all' ? openNew : undefined}
            />
          }
          renderItem={({ item }) => {
            const subLine = [
              item.brand,
              item.hsnCode && `HSN ${item.hsnCode}`,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}
              >
                <View style={styles.cardTop}>
                  <View
                    style={[styles.avatar, { backgroundColor: colors.greenPale }]}
                  >
                    <Text style={[styles.avatarText, { color: colors.greenText }]}>
                      {item.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.cardCopy}>
                    <Text style={[styles.cardName, { color: colors.inkStrong }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.cardSub, { color: colors.muted }]}>
                      {subLine || 'No additional brand / HSN details'}
                    </Text>
                  </View>
                  <StatusPill status={item.active ? 'active' : 'inactive'} />
                </View>

                <View
                  style={[
                    styles.metaGrid,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.lineSoft,
                    },
                  ]}
                >
                  <View style={styles.metaCol}>
                    <Text style={[styles.metaLabel, { color: colors.muted }]}>
                      TYPE / CATEGORY
                    </Text>
                    <Text style={[styles.metaVal, { color: colors.ink }]}>
                      {TYPE_NAMES[item.type] || 'Other'} ·{' '}
                      {item.Category?.name || '—'}
                    </Text>
                  </View>
                  <View style={styles.metaColRight}>
                    <Text style={[styles.metaLabel, { color: colors.muted }]}>
                      PRICE / {item.Unit?.name || 'UNIT'}
                    </Text>
                    <Text style={[styles.priceVal, { color: colors.inkStrong }]}>
                      {formatINR(item.sellingPrice)}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFoot}>
                  <View style={styles.taxRow}>
                    <Text style={[styles.gstLabel, { color: colors.muted }]}>
                      GST:{' '}
                      <Text
                        style={[
                          styles.gstValBold,
                          {
                            color:
                              item.gstRate === null ? colors.muted : colors.greenText,
                          },
                        ]}
                      >
                        {item.gstRate === null
                          ? 'Not set'
                          : `${Number(item.gstRate)}%`}
                      </Text>
                    </Text>
                    {item.priceIncludesGst ? (
                      <View
                        style={[styles.taxTag, { backgroundColor: colors.amberBg }]}
                      >
                        <Text style={[styles.taxTagText, { color: colors.amberFg }]}>
                          incl. GST
                        </Text>
                      </View>
                    ) : item.gstRate !== null && Number(item.gstRate) > 0 ? (
                      <View
                        style={[styles.taxTag, { backgroundColor: colors.successBg }]}
                      >
                        <Text style={[styles.taxTagText, { color: colors.successFg }]}>
                          + {Number(item.gstRate)}% GST
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.rowActions}>
                    <Pressable
                      onPress={() => openEdit(item)}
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
              </View>
            );
          }}
        />
      )}

      <ToastBanner message={toast} />

      <MaterialFormModal
        visible={modalOpen}
        editing={editing}
        categories={categories}
        units={units}
        onClose={() => setModalOpen(false)}
        onSaved={(wasEdit) => {
          showToast(
            wasEdit
              ? 'Material updated successfully.'
              : 'Material added successfully.',
          );
          load(false);
        }}
      />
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
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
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
    gap: 12,
    paddingBottom: 28,
  },
  card: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
  },
  cardName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2,
  },
  metaGrid: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaCol: { flex: 1 },
  metaColRight: { alignItems: 'flex-end' },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  metaVal: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  priceVal: {
    fontSize: 14.5,
    fontWeight: '800',
    marginTop: 2,
  },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  taxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  gstLabel: {
    fontSize: 12,
  },
  gstValBold: {
    fontWeight: '700',
  },
  taxTag: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  taxTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  rowActions: {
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
});
