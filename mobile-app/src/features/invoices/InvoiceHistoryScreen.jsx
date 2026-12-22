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
import { Boxes, Download, Eye, FilePlus2, FileText } from 'lucide-react-native';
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

export function InvoiceHistoryScreen({ navigation, route }) {
  const { colors } = useTheme();
  const { toast, showToast } = useToast();

  const [invoices, setInvoices] = useState([]);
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
        const { data } = await http.get('/invoices', {
          params: { search: debouncedQuery.trim() || undefined },
        });
        setInvoices(data.invoices || []);
      } catch (err) {
        setError(getErrorMessage(err, 'Could not load invoice history.'));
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
      showToast(`Invoice ${createdNumber} issued.`);
      load(false);
      navigation.setParams({ createdNumber: undefined });
    }
  }, [route?.params?.createdNumber, load, navigation, showToast]);

  const openDetail = async (id) => {
    setOpeningId(id);
    setError('');
    try {
      const { data } = await http.get(`/invoices/${id}`);
      setSelected(data.invoice);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not open this invoice.'));
    } finally {
      setOpeningId('');
    }
  };

  const quickOpenPdf = async (invoice) => {
    setDownloadingId(invoice.id);
    setError('');
    try {
      const file = await downloadDocumentPdf(
        `/invoices/${invoice.id}/pdf`,
        `Invoice-${invoice.invoiceNumber}.pdf`,
      );
      const res = await openPdfFile(file.path, file.filename);
      if (res.mode === 'share') {
        showToast('Opened share options for PDF.');
      }
    } catch (err) {
      setError(err?.message || 'Could not download this invoice PDF.');
    } finally {
      setDownloadingId('');
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader
        title="Invoices"
        subtitle="Your issued bills, all in one place"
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
          placeholder="Search invoice number or customer…"
        />
        <View style={styles.toolbarRow}>
          <Text style={[styles.countText, { color: colors.muted }]}>
            {loading ? 'Loading…' : `${invoices.length} ${invoices.length === 1 ? 'invoice' : 'invoices'} · Read-only`}
          </Text>
          <Button
            title="New invoice"
            size="sm"
            leftIcon={<FilePlus2 size={15} color="#ffffff" />}
            onPress={() => navigation.navigate('NewInvoice')}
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
        <LoadingState message="Loading invoice history…" />
      ) : (
        <FlatList
          data={invoices}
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
              icon={<Boxes size={22} color={colors.greenText} />}
              title={
                query
                  ? 'No invoices match your search'
                  : 'No invoices issued yet'
              }
              subtitle={
                query
                  ? 'Try another invoice number or customer name.'
                  : 'Choose materials, add customer details and issue your first invoice.'
              }
              actionLabel={!query ? 'Create an invoice' : undefined}
              actionIcon={<FilePlus2 size={15} color="#ffffff" />}
              onAction={!query ? () => navigation.navigate('NewInvoice') : undefined}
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
                      {item.invoiceNumber}
                    </Text>
                    <Text style={[styles.docDate, { color: colors.muted }]}>
                      {formatDateDisplay(item.invoiceDate)}
                    </Text>
                  </View>
                </View>
                <StatusPill status="issued" />
              </View>

              <Text style={[styles.customerName, { color: colors.ink }]}>
                {item.customerName}
              </Text>

              <View style={styles.cardFoot}>
                <View style={styles.leftMeta}>
                  <StatusPill
                    status={item.isGst ? 'gst' : 'nongst'}
                    label={item.isGst ? 'GST invoice' : 'Non-GST'}
                  />
                  <Text style={[styles.totalText, { color: colors.inkStrong }]}>
                    {formatINR(item.grandTotal)}
                  </Text>
                </View>

                <View style={styles.actions}>
                  <Pressable
                    onPress={() => openDetail(item.id)}
                    hitSlop={8}
                    accessibilityLabel={`View ${item.invoiceNumber}`}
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
                    accessibilityLabel={`Open PDF for ${item.invoiceNumber}`}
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
        type="invoice"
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
