import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { formatDateDisplay, formatINR, formatQuantity } from '../utils/formatters';
import { getSubtotalLabel } from '../utils/documentAmounts';
import {
  downloadDocumentPdf,
  openPdfFile,
  savePdfToDownloads,
  sharePdfFile,
} from '../api/fileService';
import { Button } from './Button';
import { BannerMessage } from './BannerMessage';

export function DocumentViewerModal({
  visible,
  documentData,
  type = 'quotation',
  onClose,
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [busyAction, setBusyAction] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cachedFile, setCachedFile] = useState(null);

  if (!documentData) return null;

  const isInvoice = type === 'invoice';
  const docNumber = isInvoice
    ? documentData.invoiceNumber
    : documentData.quotationNumber;
  const docDate = isInvoice
    ? documentData.invoiceDate
    : documentData.quotationDate;
  const pdfApiPath = isInvoice
    ? `/invoices/${documentData.id}/pdf`
    : `/quotations/${documentData.id}/pdf`;
  const pdfFilename = `${isInvoice ? 'Invoice' : 'Quotation'}-${docNumber}.pdf`;

  const ensurePdfDownloaded = async () => {
    if (cachedFile && cachedFile.id === documentData.id) {
      return cachedFile;
    }
    const result = await downloadDocumentPdf(pdfApiPath, pdfFilename);
    const entry = { id: documentData.id, ...result };
    setCachedFile(entry);
    return entry;
  };

  const handleOpenPdf = async () => {
    setBusyAction('open');
    setError('');
    setNotice('');
    try {
      const file = await ensurePdfDownloaded();
      const res = await openPdfFile(file.path, file.filename);
      setNotice(
        res.mode === 'share'
          ? 'No default PDF viewer app found; opened share sheet.'
          : 'Opened PDF in viewer.',
      );
    } catch (err) {
      setError(err?.message || 'Could not open this PDF.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSharePdf = async () => {
    setBusyAction('share');
    setError('');
    setNotice('');
    try {
      const file = await ensurePdfDownloaded();
      await sharePdfFile(file.path, file.filename);
    } catch (err) {
      setError(err?.message || 'Could not share this PDF.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSavePdf = async () => {
    setBusyAction('save');
    setError('');
    setNotice('');
    try {
      const file = await ensurePdfDownloaded();
      await savePdfToDownloads(file.path, file.filename);
      setNotice(`Saved ${file.filename} to Downloads/WellFlow.`);
    } catch (err) {
      setError(err?.message || 'Could not save PDF to Downloads.');
    } finally {
      setBusyAction('');
    }
  };

  const items = documentData.items || [];
  const shopSnap = documentData.shopSnapshot || {};

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.backdrop }]}
          onPress={onClose}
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
          <View style={styles.handleRow}>
            <View style={[styles.handle, { backgroundColor: colors.lineStrong }]} />
          </View>

          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <View style={styles.headerText}>
              <Text style={[styles.kicker, { color: colors.greenText }]}>
                {isInvoice
                  ? `${documentData.isGst ? 'GST TAX INVOICE' : 'INVOICE'} · ISSUED`
                  : `SAVED QUOTATION · ${String(documentData.status || 'draft').toUpperCase()}`}
              </Text>
              <Text style={[styles.docNumber, { color: colors.inkStrong }]}>
                {docNumber}
              </Text>
              <Text style={[styles.docMeta, { color: colors.muted }]}>
                {documentData.customerName} · {formatDateDisplay(docDate)}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close"
              style={[styles.closeBtn, { backgroundColor: colors.surfaceMuted }]}
            >
              <X size={19} color={colors.inkSoft} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {error ? <BannerMessage type="error" message={error} /> : null}
            {notice ? <BannerMessage type="success" message={notice} /> : null}

            <View
              style={[
                styles.infoBox,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.line,
                },
              ]}
            >
              <Text style={[styles.infoTitle, { color: colors.inkStrong }]}>
                {shopSnap.shopName || 'Shop'}
              </Text>
              <Text style={[styles.infoLine, { color: colors.muted }]}>
                {shopSnap.address || 'Shop address not configured'}
                {shopSnap.mobile ? ` · ${shopSnap.mobile}` : ''}
              </Text>
              <Text style={[styles.infoLine, { color: colors.inkSoft }]}>
                {documentData.isGst
                  ? `GSTIN ${shopSnap.gstin || '—'}${isInvoice ? ` · Place of supply ${documentData.placeOfSupply || '—'} (${documentData.placeOfSupplyStateCode || '—'})` : ''}`
                  : isInvoice
                    ? 'Non-GST invoice'
                    : 'Non-GST quotation'}
              </Text>
            </View>

            <View
              style={[
                styles.infoBox,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.line,
                },
              ]}
            >
              <Text style={[styles.infoTitle, { color: colors.inkStrong }]}>
                {isInvoice ? 'Bill to: ' : 'Prepared for: '}
                {documentData.customerName}
              </Text>
              {documentData.customerMobile || documentData.customerAddress ? (
                <Text style={[styles.infoLine, { color: colors.muted }]}>
                  {[
                    documentData.customerMobile && `Ph: ${documentData.customerMobile}`,
                    documentData.customerAddress,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
              {documentData.isGst ? (
                <Text style={[styles.infoLine, { color: colors.inkSoft }]}>
                  Customer GSTIN: {documentData.customerGstin || 'Not provided'}
                  {!isInvoice && documentData.placeOfSupply
                    ? ` · Place of supply: ${documentData.placeOfSupply}${
                        documentData.placeOfSupplyStateCode
                          ? ` (${documentData.placeOfSupplyStateCode})`
                          : ''
                      }`
                    : ''}
                </Text>
              ) : null}
            </View>

            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: colors.muted }]}>
                ITEMS ({items.length})
              </Text>
              {items.map((item, idx) => {
                const specs = Object.values(item.specification || {})
                  .filter((val) => val !== null && val !== '')
                  .join(' · ');
                const amountVal = documentData.isGst
                  ? item.lineTotal ?? item.lineSubtotal
                  : item.lineSubtotal;
                return (
                  <View
                    key={item.id || `${item.materialId}-${idx}`}
                    style={[
                      styles.itemCard,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.line,
                      },
                    ]}
                  >
                    <View style={styles.itemTop}>
                      <Text style={[styles.itemName, { color: colors.inkStrong }]}>
                        {idx + 1}. {item.materialName}
                      </Text>
                      <Text style={[styles.itemAmount, { color: colors.inkStrong }]}>
                        {formatINR(amountVal)}
                      </Text>
                    </View>
                    {specs ? (
                      <Text style={[styles.itemSpecs, { color: colors.muted }]}>
                        {specs}
                      </Text>
                    ) : null}
                    <View style={styles.itemMetaRow}>
                      <Text style={[styles.itemMeta, { color: colors.inkSoft }]}>
                        {formatQuantity(item.quantity)} {item.unitName} ×{' '}
                        {formatINR(item.unitPrice)}
                      </Text>
                      {item.hsnCode ? (
                        <Text style={[styles.itemHsn, { color: colors.muted }]}>
                          HSN {item.hsnCode}
                        </Text>
                      ) : null}
                    </View>
                    {documentData.isGst ? (
                      <Text style={[styles.itemTax, { color: colors.greenText }]}>
                        Taxable {formatINR(item.taxableAmount)} · GST{' '}
                        {Number(item.gstRate || 0)}% ({formatINR(item.gstAmount)})
                        {item.priceIncludesGst ? ' · Rate incl. GST' : ''}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <View
              style={[
                styles.totalsCard,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.line,
                },
              ]}
            >
              <TotalRow
                label={getSubtotalLabel(items, documentData.isGst)}
                value={formatINR(documentData.subtotal)}
                colors={colors}
              />
              {Number(documentData.discountAmount) > 0 ? (
                <TotalRow
                  label="Discount"
                  value={`− ${formatINR(documentData.discountAmount)}`}
                  colors={colors}
                  accent={colors.dangerFg}
                />
              ) : null}
              {documentData.isGst ? (
                <>
                  <TotalRow
                    label="Taxable amount"
                    value={formatINR(documentData.taxableAmount)}
                    colors={colors}
                  />
                  {Number(documentData.cgst) > 0 ? (
                    <TotalRow
                      label="CGST"
                      value={formatINR(documentData.cgst)}
                      colors={colors}
                    />
                  ) : null}
                  {Number(documentData.sgst) > 0 ? (
                    <TotalRow
                      label="SGST"
                      value={formatINR(documentData.sgst)}
                      colors={colors}
                    />
                  ) : null}
                  {Number(documentData.igst) > 0 ? (
                    <TotalRow
                      label="IGST"
                      value={formatINR(documentData.igst)}
                      colors={colors}
                    />
                  ) : null}
                  <TotalRow
                    label="Total GST"
                    value={formatINR(documentData.totalGst)}
                    colors={colors}
                  />
                </>
              ) : null}
              <View
                style={[
                  styles.grandRow,
                  { borderTopColor: colors.lineStrong, backgroundColor: colors.greenPale },
                ]}
              >
                <Text style={[styles.grandLabel, { color: colors.greenDark }]}>
                  Grand total
                </Text>
                <Text style={[styles.grandValue, { color: colors.greenDark }]}>
                  {formatINR(documentData.grandTotal)}
                </Text>
              </View>
            </View>

            {documentData.notes ? (
              <View
                style={[
                  styles.infoBox,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.line,
                  },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: colors.muted }]}>NOTES</Text>
                <Text style={[styles.infoLine, { color: colors.inkSoft }]}>
                  {documentData.notes}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.safetyBanner,
                { backgroundColor: colors.greenPale, borderColor: colors.greenPaleBorder },
              ]}
            >
              <ShieldCheck size={16} color={colors.greenText} />
              <Text style={[styles.safetyText, { color: colors.greenText }]}>
                {isInvoice
                  ? 'Issued invoices are immutable snapshots and cannot be edited.'
                  : 'This saved document is a quotation draft, not a tax invoice.'}
              </Text>
            </View>
          </ScrollView>

          <View style={[styles.footerActions, { borderTopColor: colors.line }]}>
            <View style={styles.pdfBtnRow}>
              <Button
                title="Open PDF"
                variant="primary"
                loading={busyAction === 'open'}
                disabled={Boolean(busyAction) && busyAction !== 'open'}
                leftIcon={<ExternalLink size={16} color="#ffffff" />}
                onPress={handleOpenPdf}
                style={styles.pdfPrimary}
              />
              <Button
                title="Share"
                variant="quiet"
                loading={busyAction === 'share'}
                disabled={Boolean(busyAction) && busyAction !== 'share'}
                leftIcon={<Share2 size={15} color={colors.inkSoft} />}
                onPress={handleSharePdf}
                style={styles.pdfSecondary}
              />
              <Button
                title="Save"
                variant="pale"
                loading={busyAction === 'save'}
                disabled={Boolean(busyAction) && busyAction !== 'save'}
                leftIcon={
                  notice && busyAction === '' ? (
                    <CheckCircle2 size={15} color={colors.greenText} />
                  ) : (
                    <Download size={15} color={colors.greenText} />
                  )
                }
                onPress={handleSavePdf}
                style={styles.pdfSecondary}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function TotalRow({ label, value, colors, accent }) {
  return (
    <View style={styles.totalRow}>
      <Text style={[styles.totalLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.totalVal, { color: accent || colors.inkStrong }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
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
    maxHeight: '92%',
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerText: {
    flex: 1,
  },
  kicker: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  docNumber: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  docMeta: {
    fontSize: 12.5,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  infoBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  infoTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  infoLine: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  itemCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  itemName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
  },
  itemAmount: {
    fontSize: 14,
    fontWeight: '800',
  },
  itemSpecs: {
    fontSize: 11.5,
  },
  itemMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  itemMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  itemHsn: {
    fontSize: 11.5,
  },
  itemTax: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  totalsCard: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  totalLabel: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  totalVal: {
    fontSize: 13,
    fontWeight: '700',
  },
  grandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  grandLabel: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  grandValue: {
    fontSize: 17,
    fontWeight: '800',
  },
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  safetyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
  footerActions: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  pdfBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pdfPrimary: {
    flex: 1.5,
  },
  pdfSecondary: {
    flex: 1,
  },
});
