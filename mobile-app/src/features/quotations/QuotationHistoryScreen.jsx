import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Download, Eye, FilePlus2, FileText } from 'lucide-react-native';
import http, { getErrorMessage } from '../../shared/api/httpClient';
import { downloadDocumentPdf, openPdfFile } from '../../shared/api/fileService';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useToast } from '../../shared/hooks/useToast';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { formatDateDisplay, formatINR } from '../../shared/utils/formatters';
import {
  AppHeader,
  BannerMessage,
  Button,
  DocumentViewerModal,
  EmptyState,
  LoadingState,
  SearchBar,
  StatusPill,
  ToastBanner,
} from '../../shared/components';

export function QuotationHistoryScreen({ navigation, route }) {
  const { colors } = useTheme();
  const { toast, showToast } = useToast();

  const [quotations, setQuotations] = useState([]);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 200);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [openingId, setOpeningId] = useState('');
  const [downloadingId, setDownloadingId] = useState('');

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const { data } = await http.get('/quotations', {
          params: { search: debouncedQuery.trim() || undefined },
        });
        setQuotations(data.quotations || []);
      } catch (err) {
        setError(getErrorMessage(err, 'Could not load quotation history.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedQuery],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    const createdNumber = route?.params?.createdNumber;
    if (createdNumber) {
      showToast(`Quotation ${createdNumber} saved.`);
      load(false);
      navigation.setParams({ createdNumber: undefined });
    }
  }, [route?.params?.createdNumber, load, navigation, showToast]);

  const openDetail = async (id) => {
    setOpeningId(id);
    setError('');
    try {
      const { data } = await http.get(`/quotations/${id}`);
      setSelected(data.quotation);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not open this quotation.'));
    } finally {
      setOpeningId('');
    }
  };

  const quickOpenPdf = async (quotation) => {
    setDownloadingId(quotation.id);
    setError('');
    try {
      const file = await downloadDocumentPdf(
        `/quotations/${quotation.id}/pdf`,
        `Quotation-${quotation.quotationNumber}.pdf`,
      );
      const res = await openPdfFile(file.path, file.filename);
      if (res.mode === 'share') {
        showToast('Opened share options for PDF.');
      }
    } catch (err) {
      setError(err?.message || 'Could not download this quotation PDF.');
    } finally {
      setDownloadingId('');
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader
        title="Quotations"
        subtitle="Find and share customer quotations"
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
          placeholder="Search quotation number or customer…"
        />
        <View style={styles.toolbarRow}>
          <Text style={[styles.countText, { color: colors.muted }]}>
            {loading ? 'Loading…' : `${quotations.length} ${quotations.length === 1 ? 'quotation' : 'quotations'}`}
          </Text>
          <Button
            title="New quotation"
            size="sm"
            leftIcon={<FilePlus2 size={15} color="#ffffff" />}
            onPress={() => navigation.navigate('NewQuotation')}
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
        <LoadingState message="Loading quotation history…" />
      ) : (
        <FlatList
          data={quotations}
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
              icon={<FileText size={22} color={colors.greenText} />}
              title={
                query
                  ? 'No quotations match your search'
                  : 'Your first quotation starts here'
              }
              subtitle={
                query
                  ? 'Try searching by a different quotation number or customer name.'
                  : 'Choose materials, add customer details and save your first quotation draft.'
              }
              actionLabel={!query ? 'Create a quotation' : undefined}
              actionIcon={<FilePlus2 size={15} color="#ffffff" />}
              onAction={!query ? () => navigation.navigate('NewQuotation') : undefined}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openDetail(item.id)}
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: pressed ? colors.surfaceElevated : colors.surface,
                  borderColor: colors.line,
                },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={styles.docBadgeRow}>
                  <View style={[styles.docIcon, { backgroundColor: colors.greenPale }]}>
                    <FileText size={15} color={colors.greenText} />
                  </View>
                  <View>
                    <Text style={[styles.docNumber, { color: colors.inkStrong }]}>
                      {item.quotationNumber}
                    </Text>
                    <Text style={[styles.docDate, { color: colors.muted }]}>
                      {formatDateDisplay(item.quotationDate)}
                    </Text>
                  </View>
                </View>
                <StatusPill status="draft" />
              </View>

              <Text style={[styles.customerName, { color: colors.ink }]}>
                {item.customerName}
              </Text>

              <View style={styles.cardFoot}>
                <View style={styles.leftMeta}>
                  <StatusPill
                    status={item.isGst ? 'gst' : 'nongst'}
                    label={item.isGst ? 'GST quotation' : 'Non-GST'}
                  />
                  <Text style={[styles.totalText, { color: colors.inkStrong }]}>
                    {formatINR(item.grandTotal)}
                  </Text>
                </View>

                <View style={styles.actions}>
                  <Pressable
                    onPress={() => openDetail(item.id)}
                    hitSlop={8}
                    accessibilityLabel={`View ${item.quotationNumber}`}
                    style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
                  >
                    {openingId === item.id ? (
                      <ActivityIndicator size="small" color={colors.green} />
                    ) : (
                      <Eye size={16} color={colors.inkSoft} />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => quickOpenPdf(item)}
                    disabled={downloadingId === item.id}
                    hitSlop={8}
                    accessibilityLabel={`Open PDF for ${item.quotationNumber}`}
                    style={[styles.iconBtn, { backgroundColor: colors.greenPale }]}
                  >
                    {downloadingId === item.id ? (
                      <ActivityIndicator size="small" color={colors.greenText} />
                    ) : (
                      <Download size={16} color={colors.greenText} />
                    )}
                  </Pressable>
                </View>
              </View>
            </Pressable>
          )}
        />
      )}

      <ToastBanner message={toast} />

      <DocumentViewerModal
        visible={Boolean(selected)}
        documentData={selected}
        type="quotation"
        onClose={() => setSelected(null)}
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
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  countText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorWrap: {
    padding: 14,
    paddingBottom: 0,
  },
  listContent: {
    padding: 14,
    gap: 11,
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
    justifyContent: 'space-between',
    gap: 10,
  },
  docBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  docIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docNumber: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  docDate: {
    fontSize: 11.5,
    marginTop: 1,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    flexWrap: 'wrap',
  },
  totalText: {
    fontSize: 16,
    fontWeight: '800',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
