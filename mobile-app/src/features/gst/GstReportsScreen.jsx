import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Calendar, Download, FileText, ShieldCheck } from 'lucide-react-native';
import http, { getErrorMessage } from '../../shared/api/httpClient';
import { exportCsvAndShare } from '../../shared/api/fileService';
import { useToast } from '../../shared/hooks/useToast';
import { useTheme } from '../../shared/theme/ThemeProvider';
import {
  formatDateDisplay,
  formatINR,
  localIsoDate,
} from '../../shared/utils/formatters';
import {
  AppHeader,
  BannerMessage,
  Button,
  DocumentViewerModal,
  EmptyState,
  LoadingState,
  ToastBanner,
} from '../../shared/components';

function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function parseIsoDate(iso) {
  const parts = String(iso || '').split('-').map(Number);
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date();
}

export function GstReportsScreen({ navigation }) {
  const { colors } = useTheme();
  const { toast, showToast } = useToast();

  const today = localIsoDate();
  const currentMonthStart = `${today.slice(0, 8)}01`;

  const [draftPeriod, setDraftPeriod] = useState({
    from: currentMonthStart,
    to: today,
  });
  const [period, setPeriod] = useState({
    from: currentMonthStart,
    to: today,
  });
  const [report, setReport] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const [reportRes, shopRes] = await Promise.all([
          http.get('/gst/summary', { params: period }),
          http.get('/shop'),
        ]);
        setReport(reportRes.data);
        setShop(shopRes.data.shop);
      } catch (err) {
        setError(getErrorMessage(err, 'Could not load the GST sales report.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [period],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const openDatePicker = (field) => {
    const currentVal = parseIsoDate(draftPeriod[field]);
    const minDate = field === 'to' ? parseIsoDate(draftPeriod.from) : undefined;
    const maxDate = field === 'from' ? parseIsoDate(draftPeriod.to) : new Date();

    DateTimePickerAndroid.open({
      value: currentVal,
      mode: 'date',
      minimumDate: minDate,
      maximumDate: maxDate,
      onChange: (event, selectedDate) => {
        if (event.type !== 'set' || !selectedDate) return;
        const iso = localIsoDate(selectedDate);
        setDraftPeriod((prev) => ({ ...prev, [field]: iso }));
      },
    });
  };

  const applyPeriod = () => {
    if (draftPeriod.from > draftPeriod.to) {
      setError('The end date must be on or after the start date.');
      return;
    }
    setPeriod({ ...draftPeriod });
  };

  const handleExportCsv = async () => {
    if (!report?.invoices?.length) return;
    const header = [
      'Invoice number',
      'Date',
      'Customer',
      'Customer GSTIN',
      'Place of supply',
      'Taxable amount',
      'CGST',
      'SGST',
      'IGST',
      'Total GST',
      'Invoice total',
    ];
    const rows = report.invoices.map((inv) => [
      inv.invoiceNumber,
      inv.invoiceDate,
      inv.customerName,
      inv.customerGstin,
      `${inv.placeOfSupply || ''} ${inv.placeOfSupplyStateCode || ''}`.trim(),
      inv.taxableAmount,
      inv.cgst,
      inv.sgst,
      inv.igst,
      inv.totalGst,
      inv.grandTotal,
    ]);
    const content = [header, ...rows]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n');
    const filename = `GST-Sales-Register-${report.period.from}-to-${report.period.to}.csv`;
    try {
      await exportCsvAndShare(filename, content);
      showToast('Exported CSV report.');
    } catch (err) {
      setError(err?.message || 'Could not export CSV.');
    }
  };

  const openInvoiceDetail = async (invoiceId) => {
    try {
      const { data } = await http.get(`/invoices/${invoiceId}`);
      setSelectedInvoice(data.invoice);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not open this invoice.'));
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader
        title="GST reports"
        subtitle="Output tax collected on issued invoices"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(true)}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        }
      >
        {error ? (
          <BannerMessage
            type="error"
            message={error}
            onRetry={() => load(false)}
            onDismiss={() => setError('')}
          />
        ) : null}

        <View
          style={[
            styles.bannerCard,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={[styles.bannerIcon, { backgroundColor: colors.greenPale }]}>
            <ShieldCheck size={18} color={colors.greenText} />
          </View>
          <View style={styles.bannerCopy}>
            <Text style={[styles.bannerTitle, { color: colors.inkStrong }]}>
              {shop?.gstRegistered
                ? 'GST registration configured'
                : 'GST registration not configured'}
            </Text>
            <Text style={[styles.bannerSub, { color: colors.muted }]}>
              {shop?.gstRegistered
                ? `${shop.gstin || 'GSTIN missing'} · ${shop.state || 'State missing'}${
                    shop.stateCode ? ` (${shop.stateCode})` : ''
                  }`
                : 'Set your GSTIN and registered state before issuing GST invoices.'}
            </Text>
          </View>
          <Button
            title="Tax profile"
            variant="quiet"
            size="sm"
            onPress={() => navigation.navigate('ShopProfile')}
          />
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <Text style={[styles.kicker, { color: colors.muted }]}>
            OUTPUT TAX REPORT
          </Text>
          <Text style={[styles.cardTitle, { color: colors.inkStrong }]}>
            GST sales register
          </Text>
          <Text style={[styles.cardSub, { color: colors.muted }]}>
            GST collected on issued invoices. This summary does not file GST returns.
          </Text>

          <View style={styles.dateRow}>
            <Pressable
              onPress={() => openDatePicker('from')}
              style={[
                styles.dateBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.lineStrong,
                },
              ]}
            >
              <Text style={[styles.dateLabel, { color: colors.muted }]}>FROM</Text>
              <View style={styles.dateValRow}>
                <Calendar size={14} color={colors.greenText} />
                <Text style={[styles.dateVal, { color: colors.inkStrong }]}>
                  {formatDateDisplay(draftPeriod.from)}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => openDatePicker('to')}
              style={[
                styles.dateBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.lineStrong,
                },
              ]}
            >
              <Text style={[styles.dateLabel, { color: colors.muted }]}>TO</Text>
              <View style={styles.dateValRow}>
                <Calendar size={14} color={colors.greenText} />
                <Text style={[styles.dateVal, { color: colors.inkStrong }]}>
                  {formatDateDisplay(draftPeriod.to)}
                </Text>
              </View>
            </Pressable>
          </View>

          <Button
            title="View report"
            loading={loading && !refreshing}
            onPress={applyPeriod}
          />
        </View>

        {loading && !refreshing ? (
          <LoadingState message="Calculating GST totals…" />
        ) : report ? (
          <>
            <View style={styles.metricsGrid}>
              <MetricCard
                label="GST invoices"
                value={String(report.totals.invoiceCount)}
                colors={colors}
              />
              <MetricCard
                label="Taxable value"
                value={formatINR(report.totals.taxableAmount)}
                colors={colors}
              />
              <MetricCard
                label="Output GST"
                value={formatINR(report.totals.totalGst)}
                colors={colors}
                highlight
              />
              <MetricCard
                label="Invoice value"
                value={formatINR(report.totals.grandTotal)}
                colors={colors}
              />
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <Text style={[styles.kicker, { color: colors.muted }]}>
                TAX SPLITS · {formatDateDisplay(report.period.from)} –{' '}
                {formatDateDisplay(report.period.to)}
              </Text>
              <View style={styles.splitRow}>
                <SplitBox label="CGST" value={formatINR(report.totals.cgst)} colors={colors} />
                <SplitBox label="SGST" value={formatINR(report.totals.sgst)} colors={colors} />
                <SplitBox label="IGST" value={formatINR(report.totals.igst)} colors={colors} />
              </View>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.inkStrong }]}>
                Rate-wise tax summary
              </Text>
              <Text style={[styles.cardSub, { color: colors.muted }]}>
                Grouped from issued invoice tax snapshots
              </Text>

              {report.rates?.length ? (
                <View style={styles.stack}>
                  {report.rates.map((rate) => (
                    <View
                      key={String(rate.gstRate)}
                      style={[
                        styles.rateCard,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.line,
                        },
                      ]}
                    >
                      <View style={styles.rateHead}>
                        <View
                          style={[
                            styles.rateChip,
                            { backgroundColor: colors.greenPale },
                          ]}
                        >
                          <Text
                            style={[styles.rateChipText, { color: colors.greenText }]}
                          >
                            {Number(rate.gstRate)}% GST
                          </Text>
                        </View>
                        <Text style={[styles.rateTaxable, { color: colors.inkStrong }]}>
                          Taxable {formatINR(rate.taxableAmount)}
                        </Text>
                      </View>
                      <View style={styles.rateSplits}>
                        <Text style={[styles.rateSplitItem, { color: colors.muted }]}>
                          CGST: <Text style={{ color: colors.ink }}>{formatINR(rate.cgst)}</Text>
                        </Text>
                        <Text style={[styles.rateSplitItem, { color: colors.muted }]}>
                          SGST: <Text style={{ color: colors.ink }}>{formatINR(rate.sgst)}</Text>
                        </Text>
                        <Text style={[styles.rateSplitItem, { color: colors.muted }]}>
                          IGST: <Text style={{ color: colors.ink }}>{formatINR(rate.igst)}</Text>
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <EmptyState
                  title="No GST-rated items"
                  subtitle="No GST-rated invoice items in this date range."
                />
              )}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <View style={styles.registerHead}>
                <View style={styles.flex}>
                  <Text style={[styles.cardTitle, { color: colors.inkStrong }]}>
                    Issued GST invoices
                  </Text>
                  <Text style={[styles.cardSub, { color: colors.muted }]}>
                    {report.invoices?.length || 0} shown · totals cover full range
                  </Text>
                </View>
                <Button
                  title="Export CSV"
                  variant="quiet"
                  size="sm"
                  disabled={!report.invoices?.length}
                  leftIcon={<Download size={14} color={colors.inkSoft} />}
                  onPress={handleExportCsv}
                />
              </View>

              {Number(report.totals.invoiceCount) > report.invoiceListLimit ? (
                <BannerMessage
                  type="info"
                  message={`Showing the latest ${report.invoiceListLimit} invoices. Summary totals include all matching invoices.`}
                />
              ) : null}

              {report.invoices?.length ? (
                <View style={styles.stack}>
                  {report.invoices.map((inv) => (
                    <Pressable
                      key={inv.id}
                      onPress={() => openInvoiceDetail(inv.id)}
                      style={[
                        styles.invCard,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.line,
                        },
                      ]}
                    >
                      <View style={styles.invTop}>
                        <View style={styles.invIdRow}>
                          <FileText size={14} color={colors.greenText} />
                          <Text style={[styles.invNum, { color: colors.inkStrong }]}>
                            {inv.invoiceNumber}
                          </Text>
                        </View>
                        <Text style={[styles.invDate, { color: colors.muted }]}>
                          {formatDateDisplay(inv.invoiceDate)}
                        </Text>
                      </View>
                      <Text style={[styles.invCust, { color: colors.ink }]}>
                        {inv.customerName}
                        {inv.customerGstin ? ` · ${inv.customerGstin}` : ''}
                      </Text>
                      <View style={styles.invBottom}>
                        <Text style={[styles.invSub, { color: colors.muted }]}>
                          POS: {inv.placeOfSupply || '—'}
                          {inv.placeOfSupplyStateCode
                            ? ` (${inv.placeOfSupplyStateCode})`
                            : ''}
                        </Text>
                        <Text style={[styles.invTotal, { color: colors.greenText }]}>
                          GST {formatINR(inv.totalGst)} · {formatINR(inv.grandTotal)}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <EmptyState
                  title="No GST invoices"
                  subtitle="No GST invoices were issued during this period."
                />
              )}
            </View>
          </>
        ) : null}
      </ScrollView>

      <ToastBanner message={toast} />

      <DocumentViewerModal
        visible={Boolean(selectedInvoice)}
        documentData={selectedInvoice}
        type="invoice"
        onClose={() => setSelectedInvoice(null)}
      />
    </View>
  );
}

function MetricCard({ label, value, colors, highlight = false }) {
  return (
    <View
      style={[
        styles.metricBox,
        {
          backgroundColor: highlight ? colors.greenPale : colors.surface,
          borderColor: highlight ? colors.greenPaleBorder : colors.line,
        },
      ]}
    >
      <Text style={[styles.metricLabel, { color: colors.muted }]}>{label}</Text>
      <Text
        style={[
          styles.metricVal,
          { color: highlight ? colors.greenDark : colors.inkStrong },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function SplitBox({ label, value, colors }) {
  return (
    <View
      style={[
        styles.splitBox,
        { backgroundColor: colors.surfaceElevated, borderColor: colors.lineSoft },
      ]}
    >
      <Text style={[styles.splitLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.splitVal, { color: colors.inkStrong }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 14,
  },
  bannerCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerCopy: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  dateBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  dateLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  dateValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateVal: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricBox: {
    width: '48.4%',
    flexGrow: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    gap: 4,
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  metricVal: {
    fontSize: 17,
    fontWeight: '800',
  },
  splitRow: {
    flexDirection: 'row',
    gap: 8,
  },
  splitBox: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 2,
  },
  splitLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  splitVal: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  stack: {
    gap: 9,
    marginTop: 2,
  },
  rateCard: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 11,
    gap: 6,
  },
  rateHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rateChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  rateChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rateTaxable: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  rateSplits: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  rateSplitItem: {
    fontSize: 12,
    fontWeight: '500',
  },
  registerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  invCard: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  invTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  invNum: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  invDate: {
    fontSize: 11.5,
  },
  invCust: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  invBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  invSub: {
    fontSize: 11.5,
  },
  invTotal: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
