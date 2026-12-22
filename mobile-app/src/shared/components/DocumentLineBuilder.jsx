import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CirclePlus,
  FileText,
  Info,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import http, { getErrorMessage } from '../api/httpClient';
import { useTheme } from '../theme/ThemeProvider';
import { formatDateDisplay, formatINR, localIsoDate } from '../utils/formatters';
import { getSubtotalLabel } from '../utils/documentAmounts';
import { isValidGstin, isValidQuantity, isValidStateCode } from '../utils/validation';
import { BannerMessage } from './BannerMessage';
import { Button } from './Button';
import { LoadingState } from './LoadingState';
import { SelectPickerModal } from './SelectPickerModal';
import { TextField } from './TextField';

const makeLine = () => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  categoryId: '',
  materialId: '',
  quantity: '1',
  priceIncludesGst: false,
});

export function DocumentLineBuilder({
  mode = 'quotation',
  onCreated,
  onNavigateBack,
  onNavigateToMaterials,
  onNavigateToShop,
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const isInvoice = mode === 'invoice';

  const [materials, setMaterials] = useState([]);
  const [categories, setCategories] = useState([]);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState(null);

  const [lines, setLines] = useState([makeLine()]);
  const [form, setForm] = useState({
    customerName: '',
    customerMobile: '',
    customerAddress: '',
    customerGstin: '',
    placeOfSupply: '',
    placeOfSupplyStateCode: '',
    isGst: false,
    discountAmount: '0',
    notes: '',
  });

  const [pickerState, setPickerState] = useState({
    open: false,
    kind: null, // 'category' | 'material'
    lineKey: null,
  });

  const loadMasterData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [materialsRes, categoriesRes, shopRes] = await Promise.all([
        http.get('/materials', { params: { active: 'true' } }),
        http.get('/categories', { params: { active: 'true' } }),
        http.get('/shop'),
      ]);
      const loadedShop = shopRes.data.shop;
      setMaterials(materialsRes.data.items || []);
      setCategories(categoriesRes.data.items || []);
      setShop(loadedShop);
      if (loadedShop?.gstRegistered) {
        setForm((current) => ({
          ...current,
          placeOfSupply: current.placeOfSupply || loadedShop.state || '',
          placeOfSupplyStateCode:
            current.placeOfSupplyStateCode || loadedShop.stateCode || '',
        }));
      }
    } catch (error) {
      setLoadError(
        getErrorMessage(
          error,
          'Could not load your shop details and materials.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  const selectedLines = useMemo(
    () => lines.filter((line) => Boolean(line.materialId)),
    [lines],
  );

  const hasInvalidQuantity = useMemo(
    () => selectedLines.some((line) => !isValidQuantity(line.quantity)),
    [selectedLines],
  );

  const hasInclusiveLines = useMemo(
    () => form.isGst && selectedLines.some((line) => line.priceIncludesGst),
    [form.isGst, selectedLines],
  );

  const previewBody = useMemo(
    () => ({
      customerName: form.customerName.trim() || undefined,
      customerMobile: form.customerMobile.trim() || null,
      customerAddress: form.customerAddress.trim() || null,
      customerGstin: form.customerGstin.trim() || null,
      placeOfSupply: form.placeOfSupply.trim() || null,
      placeOfSupplyStateCode: form.placeOfSupplyStateCode.trim() || null,
      isGst: Boolean(form.isGst),
      discountAmount: Number(form.discountAmount || 0),
      notes: form.notes.trim() || null,
      items: selectedLines.map(({ materialId, quantity, priceIncludesGst }) => ({
        materialId,
        quantity: Number(quantity),
        priceIncludesGst: Boolean(priceIncludesGst),
      })),
    }),
    [form, selectedLines],
  );

  useEffect(() => {
    if (loading || !selectedLines.length) {
      setPreview(null);
      setPreviewError('');
      setPreviewLoading(false);
      return undefined;
    }

    if (hasInvalidQuantity) {
      setPreview(null);
      setPreviewError('Enter a valid quantity (0.001 or higher, up to 3 decimal places).');
      setPreviewLoading(false);
      return undefined;
    }

    if (form.customerGstin.trim() && !isValidGstin(form.customerGstin)) {
      setPreview(null);
      setPreviewError('Enter a valid 15-character customer GSTIN format.');
      setPreviewLoading(false);
      return undefined;
    }

    if (isInvoice && form.isGst && !form.placeOfSupply.trim()) {
      setPreview(null);
      setPreviewError('Enter the place of supply for a GST invoice.');
      setPreviewLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setPreviewLoading(true);
    setPreviewError('');

    const endpoint = isInvoice ? '/invoices/preview' : '/quotations/preview';
    const timer = setTimeout(() => {
      http
        .post(endpoint, previewBody, { signal: controller.signal })
        .then(({ data }) => {
          if (!active) return;
          setPreview(data.calculation);
          setPreviewError('');
        })
        .catch((error) => {
          if (!active || error.code === 'ERR_CANCELED' || error.name === 'CanceledError') {
            return;
          }
          setPreview(null);
          setPreviewError(
            getErrorMessage(
              error,
              `Could not calculate this ${isInvoice ? 'invoice' : 'quotation'}.`,
            ),
          );
        })
        .finally(() => {
          if (active) setPreviewLoading(false);
        });
    }, 260);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    loading,
    isInvoice,
    previewBody,
    selectedLines.length,
    hasInvalidQuantity,
    form.customerGstin,
    form.isGst,
    form.placeOfSupply,
  ]);

  const canCreate =
    !saving &&
    form.customerName.trim().length >= 2 &&
    selectedLines.length > 0 &&
    !hasInvalidQuantity &&
    !previewLoading &&
    Boolean(preview) &&
    !previewError &&
    (!isInvoice || !form.isGst || (Boolean(form.placeOfSupply.trim()) && isValidStateCode(form.placeOfSupplyStateCode)));

  const updateField = (name, value) => {
    let nextValue = value;
    if (name === 'customerGstin') {
      nextValue = String(value).toUpperCase();
    } else if (name === 'placeOfSupplyStateCode') {
      nextValue = String(value).replace(/\D/g, '').slice(0, 2);
    }
    setForm((current) => {
      const next = { ...current, [name]: nextValue };
      if (name === 'customerGstin' && /^\d{2}/.test(nextValue)) {
        next.placeOfSupplyStateCode = nextValue.slice(0, 2);
      }
      return next;
    });
    setFormError('');
  };

  const updateLine = (key, field, value) => {
    setLines((current) =>
      current.map((line) => {
        if (line.key !== key) return line;
        if (field === 'categoryId') {
          return {
            ...line,
            categoryId: value,
            materialId: '',
            priceIncludesGst: false,
          };
        }
        if (field === 'materialId') {
          const chosen = materials.find((item) => item.id === value);
          return {
            ...line,
            materialId: value,
            priceIncludesGst: Boolean(chosen?.priceIncludesGst),
          };
        }
        return { ...line, [field]: value };
      }),
    );
    setFormError('');
  };

  const adjustQuantity = (key, delta) => {
    setLines((current) =>
      current.map((line) => {
        if (line.key !== key) return line;
        const parsed = Number(line.quantity || 0);
        const nextVal = Math.max(0.001, (Number.isFinite(parsed) ? parsed : 1) + delta);
        return { ...line, quantity: String(Number(nextVal.toFixed(3))) };
      }),
    );
  };

  const switchAllToExclusiveGst = () => {
    setLines((current) =>
      current.map((line) => ({ ...line, priceIncludesGst: false })),
    );
  };

  const handleSubmit = async () => {
    if (form.customerName.trim().length < 2) {
      setFormError('Enter the customer name (at least 2 characters).');
      return;
    }
    if (!selectedLines.length) {
      setFormError('Choose at least one material.');
      return;
    }
    if (form.customerGstin.trim() && !isValidGstin(form.customerGstin)) {
      setFormError('Enter a valid 15-character customer GSTIN.');
      return;
    }
    if (isInvoice && form.isGst && !form.placeOfSupply.trim()) {
      setFormError('Enter the place of supply for a GST invoice.');
      return;
    }
    if (isInvoice && form.isGst && !isValidStateCode(form.placeOfSupplyStateCode)) {
      setFormError('Enter the two-digit place-of-supply state code.');
      return;
    }

    setSaving(true);
    setFormError('');
    const endpoint = isInvoice ? '/invoices' : '/quotations';
    try {
      const { data } = await http.post(endpoint, {
        customerName: form.customerName.trim(),
        customerMobile: form.customerMobile.trim() || null,
        customerAddress: form.customerAddress.trim() || null,
        customerGstin: form.customerGstin.trim() || null,
        placeOfSupply: form.placeOfSupply.trim() || null,
        placeOfSupplyStateCode: form.placeOfSupplyStateCode.trim() || null,
        isGst: Boolean(form.isGst),
        discountAmount: Number(form.discountAmount || 0),
        notes: form.notes.trim() || null,
        items: selectedLines.map(({ materialId, quantity, priceIncludesGst }) => ({
          materialId,
          quantity: Number(quantity),
          priceIncludesGst: Boolean(priceIncludesGst),
        })),
      });
      const created = isInvoice ? data.invoice : data.quotation;
      onCreated?.(created);
    } catch (error) {
      setFormError(
        getErrorMessage(
          error,
          `Could not ${isInvoice ? 'issue your invoice' : 'save your quotation'}. Please try again.`,
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const activePickerLine = lines.find((l) => l.key === pickerState.lineKey);
  const pickerOptions = useMemo(() => {
    if (!pickerState.open || !activePickerLine) return [];
    if (pickerState.kind === 'category') {
      return [
        { value: '', label: 'All categories', subtitle: 'Show every active material' },
        ...categories.map((cat) => ({
          value: cat.id,
          label: cat.name,
        })),
      ];
    }
    const usedIds = new Set(
      lines
        .filter((other) => other.key !== activePickerLine.key && other.materialId)
        .map((other) => other.materialId),
    );
    return materials
      .filter(
        (m) =>
          (!activePickerLine.categoryId || m.categoryId === activePickerLine.categoryId) &&
          !usedIds.has(m.id),
      )
      .map((m) => ({
        value: m.id,
        label: m.brand ? `${m.name} · ${m.brand}` : m.name,
        subtitle: `${formatINR(m.sellingPrice)} / ${m.Unit?.name || 'unit'}${
          m.hsnCode ? ` · HSN ${m.hsnCode}` : ''
        }${m.gstRate !== null ? ` · ${Number(m.gstRate)}% GST` : ''}`,
      }));
  }, [pickerState, activePickerLine, categories, materials, lines]);

  if (loading) {
    return <LoadingState message="Getting your materials ready…" />;
  }

  if (loadError) {
    return (
      <View style={styles.errorWrap}>
        <BannerMessage
          type="error"
          message={loadError}
          onRetry={loadMasterData}
        />
      </View>
    );
  }

  const hintMessage =
    form.customerName.trim().length < 2
      ? 'Enter the customer name to continue.'
      : selectedLines.length === 0
        ? 'Choose at least one material to continue.'
        : previewError
          ? 'Fix the calculation issue above before saving.'
          : isInvoice && form.isGst && !form.placeOfSupply.trim()
            ? 'Enter place of supply and 2-digit state code.'
            : 'Waiting for the live server total…';

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: colors.greenPale }]}>
              <Text style={[styles.stepNum, { color: colors.greenText }]}>01</Text>
            </View>
            <View style={styles.stepCopy}>
              <Text style={[styles.stepTitle, { color: colors.inkStrong }]}>
                Customer details
              </Text>
              <Text style={[styles.stepSub, { color: colors.muted }]}>
                {isInvoice
                  ? 'Enter the customer details for this invoice.'
                  : 'Who are we preparing this quotation for?'}
              </Text>
            </View>
            <View
              style={[
                styles.statusTag,
                { backgroundColor: isInvoice ? colors.greenPale : colors.amberBg },
              ]}
            >
              <Text
                style={[
                  styles.statusTagText,
                  { color: isInvoice ? colors.greenText : colors.amberFg },
                ]}
              >
                {isInvoice ? 'READY TO ISSUE' : 'DRAFT'}
              </Text>
            </View>
          </View>

          <View style={styles.fieldsStack}>
            <TextField
              label="Customer name"
              required
              value={form.customerName}
              onChangeText={(val) => updateField('customerName', val)}
              placeholder="Enter customer name"
              maxLength={160}
            />
            <TextField
              label="Mobile number"
              value={form.customerMobile}
              onChangeText={(val) => updateField('customerMobile', val)}
              placeholder="Optional"
              keyboardType="phone-pad"
              maxLength={20}
            />
            <TextField
              label="Address"
              value={form.customerAddress}
              onChangeText={(val) => updateField('customerAddress', val)}
              placeholder="Customer address (optional)"
              multiline
              numberOfLines={2}
              maxLength={2000}
            />
            {shop?.gstRegistered ? (
              <>
                <TextField
                  label="Customer GSTIN"
                  value={form.customerGstin}
                  onChangeText={(val) => updateField('customerGstin', val)}
                  placeholder="Optional (e.g. 27ABCDE1234F1Z5)"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={15}
                />
                <View style={styles.rowFields}>
                  <TextField
                    label="Place of supply"
                    required={isInvoice && form.isGst}
                    value={form.placeOfSupply}
                    onChangeText={(val) => updateField('placeOfSupply', val)}
                    placeholder="State / place"
                    maxLength={100}
                    style={styles.flexTwo}
                  />
                  <TextField
                    label="State code"
                    required={isInvoice && form.isGst}
                    value={form.placeOfSupplyStateCode}
                    onChangeText={(val) => updateField('placeOfSupplyStateCode', val)}
                    placeholder="e.g. 27"
                    keyboardType="number-pad"
                    maxLength={2}
                    style={styles.flexOne}
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: colors.greenPale }]}>
              <Text style={[styles.stepNum, { color: colors.greenText }]}>02</Text>
            </View>
            <View style={styles.stepCopy}>
              <Text style={[styles.stepTitle, { color: colors.inkStrong }]}>
                {isInvoice ? 'Invoice items' : 'Choose materials'}
              </Text>
              <Text style={[styles.stepSub, { color: colors.muted }]}>
                Select from your active catalogue. Totals update from the server.
              </Text>
            </View>
          </View>

          {!materials.length ? (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: colors.greenPale,
                  borderColor: colors.greenPaleBorder,
                },
              ]}
            >
              <Info size={16} color={colors.greenText} />
              <Text style={[styles.noticeText, { color: colors.greenText }]}>
                No active materials found. Add a material in Material master first.
              </Text>
              {onNavigateToMaterials ? (
                <Pressable onPress={onNavigateToMaterials}>
                  <Text style={[styles.linkText, { color: colors.greenDark }]}>
                    Open
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={styles.linesStack}>
            {lines.map((line, index) => {
              const selected = materials.find((m) => m.id === line.materialId);
              const selectedCat = categories.find((c) => c.id === line.categoryId);
              const calculated = preview?.items?.find(
                (item) => item.materialId === line.materialId,
              );

              return (
                <View
                  key={line.key}
                  style={[
                    styles.lineCard,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.line,
                    },
                  ]}
                >
                  <View style={styles.lineTop}>
                    <Text style={[styles.lineIndex, { color: colors.muted }]}>
                      ITEM {index + 1}
                    </Text>
                    <Pressable
                      onPress={() =>
                        setLines((curr) => curr.filter((entry) => entry.key !== line.key))
                      }
                      disabled={lines.length === 1}
                      hitSlop={10}
                      accessibilityLabel={`Remove item ${index + 1}`}
                      style={lines.length === 1 ? styles.disabledRemove : undefined}
                    >
                      <Trash2 size={16} color={colors.dangerFg} />
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() =>
                      setPickerState({
                        open: true,
                        kind: 'category',
                        lineKey: line.key,
                      })
                    }
                    style={[
                      styles.selectBtn,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.lineStrong,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.selectText,
                        { color: selectedCat ? colors.ink : colors.muted },
                      ]}
                    >
                      {selectedCat ? `Category: ${selectedCat.name}` : 'All categories'}
                    </Text>
                    <ChevronDown size={16} color={colors.muted} />
                  </Pressable>

                  <Pressable
                    onPress={() =>
                      setPickerState({
                        open: true,
                        kind: 'material',
                        lineKey: line.key,
                      })
                    }
                    style={[
                      styles.selectBtn,
                      {
                        backgroundColor: colors.surface,
                        borderColor: selected ? colors.green : colors.lineStrong,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.selectText,
                        selected && styles.selectTextChosen,
                        { color: selected ? colors.inkStrong : colors.mutedSoft },
                      ]}
                    >
                      {selected
                        ? selected.brand
                          ? `${selected.name} · ${selected.brand}`
                          : selected.name
                        : 'Select a material…'}
                    </Text>
                    <ChevronDown size={16} color={colors.muted} />
                  </Pressable>

                  {selected ? (
                    <Text style={[styles.materialMeta, { color: colors.muted }]}>
                      {selected.Unit?.name || 'Unit'}
                      {selected.hsnCode ? ` · HSN ${selected.hsnCode}` : ''}
                      {selected.gstRate !== null
                        ? ` · ${Number(selected.gstRate)}% GST`
                        : ''}
                    </Text>
                  ) : null}

                  {selected && form.isGst ? (
                    <Pressable
                      onPress={() =>
                        updateLine(line.key, 'priceIncludesGst', !line.priceIncludesGst)
                      }
                      style={[
                        styles.gstTogglePill,
                        {
                          backgroundColor: line.priceIncludesGst
                            ? colors.amberBg
                            : colors.greenPale,
                          borderColor: line.priceIncludesGst
                            ? colors.amberFg
                            : colors.greenPaleBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.gstToggleText,
                          {
                            color: line.priceIncludesGst
                              ? colors.amberFg
                              : colors.greenText,
                          },
                        ]}
                      >
                        {line.priceIncludesGst
                          ? `Incl. GST in rate (tap to add +${Number(selected.gstRate ?? 0)}% extra)`
                          : `+ Add ${Number(selected.gstRate ?? 0)}% GST on top (tap to switch)`}
                      </Text>
                    </Pressable>
                  ) : null}

                  <View style={styles.qtyAndTotalRow}>
                    <View
                      style={[
                        styles.qtyControl,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.lineStrong,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => adjustQuantity(line.key, -1)}
                        style={styles.qtyBtn}
                        accessibilityLabel="Decrease quantity"
                      >
                        <Minus size={14} color={colors.inkSoft} />
                      </Pressable>
                      <TextInput
                        value={String(line.quantity)}
                        onChangeText={(val) => updateLine(line.key, 'quantity', val)}
                        keyboardType="decimal-pad"
                        style={[styles.qtyInput, { color: colors.inkStrong }]}
                        selectTextOnFocus
                      />
                      <Pressable
                        onPress={() => adjustQuantity(line.key, 1)}
                        style={styles.qtyBtn}
                        accessibilityLabel="Increase quantity"
                      >
                        <Plus size={14} color={colors.inkSoft} />
                      </Pressable>
                    </View>

                    <View style={styles.rateAndTotal}>
                      <Text style={[styles.rateText, { color: colors.muted }]}>
                        Rate:{' '}
                        <Text style={[styles.rateValText, { color: colors.ink }]}>
                          {selected ? formatINR(selected.sellingPrice) : '—'}
                        </Text>
                      </Text>
                      <Text style={[styles.lineTotalText, { color: colors.inkStrong }]}>
                        {calculated
                          ? formatINR(
                              form.isGst ? calculated.lineTotal : calculated.lineSubtotal,
                            )
                          : '—'}
                      </Text>
                      {form.isGst && calculated ? (
                        <Text style={[styles.lineTaxBreak, { color: colors.muted }]}>
                          Taxable {formatINR(calculated.taxableAmount)} + GST{' '}
                          {formatINR(calculated.gstAmount)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>

          <Button
            title="Add another material"
            variant="pale"
            leftIcon={<CirclePlus size={16} color={colors.greenText} />}
            onPress={() => setLines((curr) => [...curr, makeLine()])}
            style={styles.addLineBtn}
          />

          {hasInclusiveLines ? (
            <View
              style={[
                styles.inclusiveAlert,
                { backgroundColor: colors.amberBg, borderColor: colors.amberFg },
              ]}
            >
              <Text style={[styles.inclusiveText, { color: colors.ink }]}>
                Some items use GST-inclusive rates (tax is extracted from the price rather than added on top).
              </Text>
              <Button
                title="Add GST on top (+ extra)"
                variant="quiet"
                size="sm"
                onPress={switchAllToExclusiveGst}
              />
            </View>
          ) : null}

          {previewError ? (
            <BannerMessage type="error" message={previewError} style={styles.mt8} />
          ) : null}
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, { backgroundColor: colors.greenPale }]}>
              <Text style={[styles.stepNum, { color: colors.greenText }]}>03</Text>
            </View>
            <View style={styles.stepCopy}>
              <Text style={[styles.stepTitle, { color: colors.inkStrong }]}>
                {isInvoice ? 'GST & notes' : 'Quotation preferences'}
              </Text>
              <Text style={[styles.stepSub, { color: colors.muted }]}>
                Configure tax mode, discount, and customer notes.
              </Text>
            </View>
          </View>

          {shop?.gstRegistered ? (
            <View
              style={[
                styles.gstSwitchCard,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: form.isGst ? colors.green : colors.line,
                },
              ]}
            >
              <View style={styles.gstSwitchCopy}>
                <Text style={[styles.gstSwitchTitle, { color: colors.inkStrong }]}>
                  {isInvoice
                    ? 'Issue this as a GST tax invoice'
                    : 'Include GST in this quotation'}
                </Text>
                <Text style={[styles.gstSwitchSub, { color: colors.muted }]}>
                  {isInvoice
                    ? 'Uses each material’s saved GST rate & HSN. Issued invoices cannot be edited.'
                    : 'Uses the GST and HSN details saved on each material.'}
                </Text>
              </View>
              <Switch
                value={Boolean(form.isGst)}
                onValueChange={(val) => updateField('isGst', val)}
                trackColor={{ false: colors.lineStrong, true: colors.green }}
                thumbColor="#ffffff"
              />
            </View>
          ) : (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: colors.greenPale,
                  borderColor: colors.greenPaleBorder,
                },
              ]}
            >
              <Info size={16} color={colors.greenText} />
              <Text style={[styles.noticeText, { color: colors.greenText }]}>
                GST options require shop GST registration & GSTIN in Shop Profile.
              </Text>
              {onNavigateToShop ? (
                <Pressable onPress={onNavigateToShop}>
                  <Text style={[styles.linkText, { color: colors.greenDark }]}>
                    Configure
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}

          <View style={styles.fieldsStack}>
            <TextField
              label="Discount amount (₹)"
              value={form.discountAmount}
              onChangeText={(val) => updateField('discountAmount', val)}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <TextField
              label="Notes for customer"
              value={form.notes}
              onChangeText={(val) => updateField('notes', val)}
              placeholder={`Optional notes for this ${isInvoice ? 'invoice' : 'quotation'}`}
              multiline
              numberOfLines={2}
              maxLength={2000}
            />
          </View>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.summaryHead}>
            <View style={[styles.summaryIcon, { backgroundColor: colors.greenPale }]}>
              <FileText size={17} color={colors.greenText} />
            </View>
            <View style={styles.stepCopy}>
              <Text style={[styles.summaryKicker, { color: colors.muted }]}>
                DOCUMENT SUMMARY
              </Text>
              <Text style={[styles.stepTitle, { color: colors.inkStrong }]}>
                {isInvoice
                  ? form.isGst
                    ? 'GST Tax Invoice'
                    : 'Invoice'
                  : 'Quotation'}
              </Text>
            </View>
            <Text style={[styles.summaryDate, { color: colors.inkSoft }]}>
              {formatDateDisplay(localIsoDate())}
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.line }]} />

          <SummaryRow
            label={getSubtotalLabel(preview?.items, form.isGst)}
            value={
              preview
                ? formatINR(preview.subtotal)
                : previewLoading
                  ? 'Calculating…'
                  : formatINR(0)
            }
            colors={colors}
          />
          {Number(form.discountAmount) > 0 ? (
            <SummaryRow
              label="Discount"
              value={`− ${formatINR(form.discountAmount)}`}
              colors={colors}
              accent={colors.dangerFg}
            />
          ) : null}
          {form.isGst && preview ? (
            <>
              <SummaryRow
                label="Taxable amount"
                value={formatINR(preview.taxableAmount)}
                colors={colors}
              />
              {Number(preview.cgst) > 0 ? (
                <SummaryRow
                  label="CGST"
                  value={formatINR(preview.cgst)}
                  colors={colors}
                />
              ) : null}
              {Number(preview.sgst) > 0 ? (
                <SummaryRow
                  label="SGST"
                  value={formatINR(preview.sgst)}
                  colors={colors}
                />
              ) : null}
              {Number(preview.igst) > 0 ? (
                <SummaryRow
                  label="IGST"
                  value={formatINR(preview.igst)}
                  colors={colors}
                />
              ) : null}
            </>
          ) : null}

          <View
            style={[
              styles.summaryTotalBox,
              {
                backgroundColor: colors.greenPale,
                borderColor: colors.greenPaleBorder,
              },
            ]}
          >
            <Text style={[styles.summaryTotalLabel, { color: colors.greenDark }]}>
              {isInvoice ? 'Invoice total' : 'Estimated total'}
            </Text>
            <Text style={[styles.summaryTotalVal, { color: colors.greenDark }]}>
              {previewLoading
                ? 'Calculating…'
                : preview
                  ? formatINR(preview.grandTotal)
                  : formatINR(0)}
            </Text>
          </View>

          {formError ? (
            <BannerMessage type="error" message={formError} style={styles.mt8} />
          ) : null}

          {!canCreate && !saving ? (
            <Text style={[styles.hintNote, { color: colors.muted }]}>
              {hintMessage}
            </Text>
          ) : null}

          <View style={styles.securityNote}>
            <ShieldCheck size={14} color={colors.muted} />
            <Text style={[styles.securityText, { color: colors.muted }]}>
              {isInvoice
                ? 'Issued invoices are saved as immutable records'
                : 'Saved to your private shop workspace'}
            </Text>
          </View>

          {onNavigateBack ? (
            <Pressable onPress={onNavigateBack} style={styles.backLink}>
              <ArrowLeft size={14} color={colors.greenText} />
              <Text style={[styles.backLinkText, { color: colors.greenText }]}>
                Back to {isInvoice ? 'invoice' : 'quotation'} history
              </Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.stickyBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <View style={styles.stickyCopy}>
          <Text style={[styles.stickyLabel, { color: colors.muted }]}>
            {isInvoice ? 'INVOICE TOTAL' : 'ESTIMATED TOTAL'}
          </Text>
          <Text style={[styles.stickyAmount, { color: colors.greenText }]}>
            {previewLoading
              ? 'Calculating…'
              : preview
                ? formatINR(preview.grandTotal)
                : formatINR(0)}
          </Text>
        </View>
        <Button
          title={isInvoice ? 'Issue invoice' : 'Create draft'}
          loading={saving}
          disabled={!canCreate}
          rightIcon={<ArrowRight size={16} color="#ffffff" />}
          onPress={handleSubmit}
        />
      </View>

      <SelectPickerModal
        visible={pickerState.open}
        title={
          pickerState.kind === 'category'
            ? 'Filter by category'
            : 'Select a material'
        }
        subtitle={
          pickerState.kind === 'material'
            ? 'Active materials not already on another line'
            : undefined
        }
        options={pickerOptions}
        selectedValue={
          pickerState.kind === 'category'
            ? activePickerLine?.categoryId || ''
            : activePickerLine?.materialId || ''
        }
        onSelect={(val) => {
          if (activePickerLine && pickerState.kind) {
            updateLine(
              activePickerLine.key,
              pickerState.kind === 'category' ? 'categoryId' : 'materialId',
              val,
            );
          }
        }}
        onClose={() => setPickerState({ open: false, kind: null, lineKey: null })}
        emptyText={
          pickerState.kind === 'material'
            ? 'No matching active materials available.'
            : 'No categories found.'
        }
      />
    </KeyboardAvoidingView>
  );
}

function SummaryRow({ label, value, colors, accent }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryRowLabel, { color: colors.muted }]}>
        {label}
      </Text>
      <Text style={[styles.summaryRowVal, { color: accent || colors.inkStrong }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  errorWrap: {
    padding: 16,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 24,
    gap: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepCopy: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  stepSub: {
    fontSize: 12,
    marginTop: 1,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  fieldsStack: {
    gap: 12,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  flexTwo: {
    flex: 1.5,
  },
  flexOne: {
    flex: 1,
  },
  linesStack: {
    gap: 12,
  },
  lineCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 9,
  },
  lineTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lineIndex: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  selectBtn: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectText: {
    flex: 1,
    fontSize: 14,
  },
  materialMeta: {
    fontSize: 11.5,
  },
  gstTogglePill: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  gstToggleText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  qtyAndTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 2,
  },
  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    height: 42,
    overflow: 'hidden',
  },
  qtyBtn: {
    width: 36,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    minWidth: 56,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    paddingVertical: 4,
  },
  rateAndTotal: {
    flex: 1,
    alignItems: 'flex-end',
  },
  rateText: {
    fontSize: 11.5,
  },
  lineTotalText: {
    fontSize: 15.5,
    fontWeight: '800',
    marginTop: 2,
  },
  lineTaxBreak: {
    fontSize: 11,
    marginTop: 1,
  },
  addLineBtn: {
    width: '100%',
  },
  inclusiveAlert: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  inclusiveText: {
    fontSize: 12,
    lineHeight: 17,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 11,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  linkText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  gstSwitchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  gstSwitchCopy: {
    flex: 1,
    gap: 2,
  },
  gstSwitchTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  gstSwitchSub: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  summaryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryKicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  summaryDate: {
    fontSize: 12,
    fontWeight: '600',
  },
  divider: {
    height: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryRowLabel: {
    fontSize: 13,
  },
  summaryRowVal: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  summaryTotalBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  summaryTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  summaryTotalVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  hintNote: {
    fontSize: 12,
    textAlign: 'center',
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  securityText: {
    fontSize: 11.5,
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  backLinkText: {
    fontSize: 13,
    fontWeight: '600',
  },
  stickyBar: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stickyCopy: {
    flex: 1,
  },
  stickyLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  stickyAmount: {
    fontSize: 18,
    fontWeight: '800',
  },
  mt8: {
    marginTop: 4,
  },
  disabledRemove: {
    opacity: 0.35,
  },
  selectTextChosen: {
    fontWeight: '600',
  },
  rateValText: {
    fontWeight: '600',
  },
});
