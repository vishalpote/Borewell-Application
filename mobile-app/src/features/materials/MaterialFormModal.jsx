import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Check, ChevronDown, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import http, { getErrorMessage } from '../../shared/api/httpClient';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { formatINR } from '../../shared/utils/formatters';
import {
  BannerMessage,
  Button,
  SelectPickerModal,
  TextField,
} from '../../shared/components';

export const MATERIAL_TYPES = [
  { value: 'cable', label: 'Cable' },
  { value: 'pipe', label: 'Pipe' },
  { value: 'motor', label: 'Motor' },
  { value: 'fitting', label: 'Fitting' },
  { value: 'other', label: 'Other material' },
];

const SPECIFICATION_FIELDS = {
  cable: [
    ['cableType', 'Cable type'],
    ['cableSize', 'Cable size'],
    ['description', 'Core / construction'],
  ],
  pipe: [
    ['pipeType', 'Pipe type'],
    ['pipeSize', 'Pipe size'],
    ['diameter', 'Diameter'],
    ['length', 'Length'],
    ['materialSpecification', 'Material specification'],
  ],
  motor: [
    ['hpCapacity', 'HP capacity'],
    ['stage', 'Stage'],
    ['phase', 'Phase'],
    ['modelNumber', 'Model number'],
  ],
  fitting: [
    ['fittingType', 'Fitting type'],
    ['size', 'Size'],
  ],
  other: [['customSpecification', 'Product specification']],
};

const EMPTY_FORM = {
  name: '',
  type: 'other',
  categoryId: '',
  unitId: '',
  brand: '',
  sellingPrice: '',
  gstRate: '',
  hsnCode: '',
  description: '',
  priceIncludesGst: false,
  active: true,
  specification: {},
};

export function MaterialFormModal({
  visible,
  editing,
  categories,
  units,
  onClose,
  onSaved,
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pickerKind, setPickerKind] = useState(null); // 'type' | 'category' | 'unit' | null

  useEffect(() => {
    if (!visible) return;
    setError('');
    if (editing) {
      setForm({
        ...EMPTY_FORM,
        name: editing.name || '',
        type: editing.type || 'other',
        categoryId: editing.categoryId || '',
        unitId: editing.unitId || '',
        brand: editing.brand || '',
        sellingPrice:
          editing.sellingPrice !== undefined && editing.sellingPrice !== null
            ? String(editing.sellingPrice)
            : '',
        gstRate:
          editing.gstRate !== undefined && editing.gstRate !== null
            ? String(editing.gstRate)
            : '',
        hsnCode: editing.hsnCode || '',
        description: editing.description || '',
        priceIncludesGst: Boolean(editing.priceIncludesGst),
        active: editing.active !== false,
        specification: editing.specification || {},
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        categoryId: categories[0]?.id || '',
        unitId: units[0]?.id || '',
      });
    }
  }, [visible, editing, categories, units]);

  const pricePreview = useMemo(() => {
    const price = Number(form.sellingPrice);
    const rate = form.gstRate === '' ? 0 : Number(form.gstRate);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(rate) || rate <= 0) {
      return null;
    }
    if (form.priceIncludesGst) {
      const base = Math.round((price / (1 + rate / 100)) * 100) / 100;
      const gst = Math.round((price - base) * 100) / 100;
      return { base, gst, total: price };
    }
    const gst = Math.round(((price * rate) / 100) * 100) / 100;
    return { base: price, gst, total: Math.round((price + gst) * 100) / 100 };
  }, [form.sellingPrice, form.gstRate, form.priceIncludesGst]);

  const selectedTypeLabel =
    MATERIAL_TYPES.find((t) => t.value === form.type)?.label || 'Other material';
  const selectedCategoryLabel =
    categories.find((c) => c.id === form.categoryId)?.name || 'Choose category';
  const selectedUnitLabel =
    units.find((u) => u.id === form.unitId)?.name || 'Choose unit';

  const handleSave = async () => {
    if (!form.name.trim()) {
      setError('Enter the material name.');
      return;
    }
    if (!form.categoryId) {
      setError('Choose a category.');
      return;
    }
    if (!form.unitId) {
      setError('Choose a unit.');
      return;
    }
    const price = Number(form.sellingPrice);
    if (!form.sellingPrice.trim() || !Number.isFinite(price) || price < 0) {
      setError('Enter a valid non-negative selling price.');
      return;
    }
    const gstVal = form.gstRate.trim() === '' ? null : Number(form.gstRate);
    if (gstVal !== null && (!Number.isFinite(gstVal) || gstVal < 0 || gstVal > 100)) {
      setError('GST rate must be between 0 and 100.');
      return;
    }

    const cleanSpecs = {};
    for (const [k] of SPECIFICATION_FIELDS[form.type] || []) {
      const val = form.specification?.[k];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        cleanSpecs[k] = String(val).trim();
      }
    }

    const payload = {
      name: form.name.trim(),
      type: form.type,
      categoryId: form.categoryId,
      unitId: form.unitId,
      brand: form.brand.trim() || null,
      specification: cleanSpecs,
      description: form.description.trim() || null,
      sellingPrice: price,
      gstRate: gstVal,
      hsnCode: form.hsnCode.trim() || null,
      priceIncludesGst: Boolean(form.priceIncludesGst),
      active: Boolean(form.active),
    };

    setSaving(true);
    setError('');
    try {
      if (editing) {
        await http.patch(`/materials/${editing.id}`, payload);
      } else {
        await http.post('/materials', payload);
      }
      onSaved(Boolean(editing));
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save this material.'));
    } finally {
      setSaving(false);
    }
  };

  const pickerConfig = useMemo(() => {
    if (pickerKind === 'type') {
      return {
        title: 'Material type',
        options: MATERIAL_TYPES.map((t) => ({ value: t.value, label: t.label })),
        selectedValue: form.type,
        searchable: false,
        onSelect: (val) => setForm((prev) => ({ ...prev, type: val })),
      };
    }
    if (pickerKind === 'category') {
      return {
        title: 'Select category',
        options: categories.map((c) => ({ value: c.id, label: c.name })),
        selectedValue: form.categoryId,
        searchable: true,
        onSelect: (val) => setForm((prev) => ({ ...prev, categoryId: val })),
      };
    }
    if (pickerKind === 'unit') {
      return {
        title: 'Select unit',
        options: units.map((u) => ({ value: u.id, label: u.name })),
        selectedValue: form.unitId,
        searchable: true,
        onSelect: (val) => setForm((prev) => ({ ...prev, unitId: val })),
      };
    }
    return null;
  }, [pickerKind, form.type, form.categoryId, form.unitId, categories, units]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.wrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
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
            <View style={styles.headerCopy}>
              <Text style={[styles.kicker, { color: colors.muted }]}>
                {editing ? 'UPDATE YOUR CATALOGUE' : 'GROW YOUR CATALOGUE'}
              </Text>
              <Text style={[styles.title, { color: colors.inkStrong }]}>
                {editing ? 'Edit material' : 'Add a material'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceMuted }]}
            >
              <X size={19} color={colors.inkSoft} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {error ? <BannerMessage type="error" message={error} /> : null}

            <TextField
              label="Material name"
              required
              value={form.name}
              onChangeText={(val) => setForm((p) => ({ ...p, name: val }))}
              placeholder="e.g. 3-core flat submersible cable"
              maxLength={180}
            />

            <View style={styles.rowTwo}>
              <PickerField
                label="Material type"
                required
                valueLabel={selectedTypeLabel}
                onPress={() => setPickerKind('type')}
                colors={colors}
                style={styles.flex}
              />
              <PickerField
                label="Unit"
                required
                valueLabel={selectedUnitLabel}
                placeholder={!form.unitId}
                onPress={() => setPickerKind('unit')}
                colors={colors}
                style={styles.flex}
              />
            </View>

            <PickerField
              label="Category"
              required
              valueLabel={selectedCategoryLabel}
              placeholder={!form.categoryId}
              onPress={() => setPickerKind('category')}
              colors={colors}
            />

            <TextField
              label="Brand"
              value={form.brand}
              onChangeText={(val) => setForm((p) => ({ ...p, brand: val }))}
              placeholder="Optional"
              maxLength={100}
            />

            {(SPECIFICATION_FIELDS[form.type] || []).map(([key, label]) => (
              <TextField
                key={key}
                label={label}
                value={String(form.specification?.[key] ?? '')}
                onChangeText={(val) =>
                  setForm((prev) => ({
                    ...prev,
                    specification: { ...prev.specification, [key]: val },
                  }))
                }
                placeholder="Optional"
              />
            ))}

            <View style={styles.rowTwo}>
              <TextField
                label="Selling price (₹)"
                required
                value={form.sellingPrice}
                onChangeText={(val) =>
                  setForm((p) => ({ ...p, sellingPrice: val }))
                }
                placeholder="0.00"
                keyboardType="decimal-pad"
                style={styles.flex}
              />
              <TextField
                label="GST rate (%)"
                value={form.gstRate}
                onChangeText={(val) => setForm((p) => ({ ...p, gstRate: val }))}
                placeholder="e.g. 18"
                keyboardType="decimal-pad"
                style={styles.flex}
              />
            </View>

            <TextField
              label="HSN code"
              value={form.hsnCode}
              onChangeText={(val) => setForm((p) => ({ ...p, hsnCode: val }))}
              placeholder="Optional — set owner-confirmed HSN"
              maxLength={20}
            />

            <TextField
              label="Description"
              value={form.description}
              onChangeText={(val) => setForm((p) => ({ ...p, description: val }))}
              placeholder="Product notes (optional)"
              multiline
              numberOfLines={2}
              maxLength={2000}
            />

            <View style={styles.gstModeWrap}>
              <Text style={[styles.gstHeading, { color: colors.inkSoft }]}>
                How should GST apply to the selling price?
              </Text>
              <Pressable
                onPress={() =>
                  setForm((prev) => ({ ...prev, priceIncludesGst: false }))
                }
                style={[
                  styles.gstOption,
                  {
                    backgroundColor: !form.priceIncludesGst
                      ? colors.greenPale
                      : colors.surfaceElevated,
                    borderColor: !form.priceIncludesGst
                      ? colors.green
                      : colors.lineStrong,
                  },
                ]}
              >
                <Text style={[styles.gstOptTitle, { color: colors.inkStrong }]}>
                  Add GST extra (Recommended)
                </Text>
                <Text style={[styles.gstOptSub, { color: colors.muted }]}>
                  Selling price is before tax. GST is added on top of it.
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  setForm((prev) => ({ ...prev, priceIncludesGst: true }))
                }
                style={[
                  styles.gstOption,
                  {
                    backgroundColor: form.priceIncludesGst
                      ? colors.greenPale
                      : colors.surfaceElevated,
                    borderColor: form.priceIncludesGst
                      ? colors.green
                      : colors.lineStrong,
                  },
                ]}
              >
                <Text style={[styles.gstOptTitle, { color: colors.inkStrong }]}>
                  Price already includes GST
                </Text>
                <Text style={[styles.gstOptSub, { color: colors.muted }]}>
                  GST is already inside this price; total will not increase.
                </Text>
              </Pressable>

              {pricePreview ? (
                <View
                  style={[
                    styles.previewBox,
                    {
                      backgroundColor: colors.greenPale,
                      borderColor: colors.greenPaleBorder,
                    },
                  ]}
                >
                  <Text style={[styles.previewLabel, { color: colors.inkSoft }]}>
                    Preview with {Number(form.gstRate)}% GST:
                  </Text>
                  <Text style={[styles.previewVal, { color: colors.greenText }]}>
                    {formatINR(pricePreview.base)} + {formatINR(pricePreview.gst)} GST ={' '}
                    {formatINR(pricePreview.total)}
                  </Text>
                </View>
              ) : null}
            </View>

            {editing ? (
              <View style={styles.activeRow}>
                <Text style={[styles.activeLabel, { color: colors.inkSoft }]}>
                  Active in catalogue
                </Text>
                <Switch
                  value={Boolean(form.active)}
                  onValueChange={(val) =>
                    setForm((prev) => ({ ...prev, active: val }))
                  }
                  trackColor={{ false: colors.lineStrong, true: colors.green }}
                  thumbColor="#ffffff"
                />
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.actions, { borderTopColor: colors.line }]}>
            <Button
              title="Cancel"
              variant="quiet"
              onPress={onClose}
              style={styles.flex}
            />
            <Button
              title={editing ? 'Save changes' : 'Add material'}
              loading={saving}
              leftIcon={<Check size={16} color="#ffffff" />}
              onPress={handleSave}
              style={styles.saveBtn}
            />
          </View>
        </View>
      </KeyboardAvoidingView>

      {pickerConfig ? (
        <SelectPickerModal
          visible={Boolean(pickerKind)}
          title={pickerConfig.title}
          options={pickerConfig.options}
          selectedValue={pickerConfig.selectedValue}
          searchable={pickerConfig.searchable}
          onSelect={pickerConfig.onSelect}
          onClose={() => setPickerKind(null)}
        />
      ) : null}
    </Modal>
  );
}

function PickerField({ label, required, valueLabel, placeholder, onPress, colors, style }) {
  return (
    <View style={[styles.pickerWrap, style]}>
      <Text style={[styles.pickerLabel, { color: colors.inkSoft }]}>
        {label}
        {required ? <Text style={{ color: colors.dangerFg }}> *</Text> : null}
      </Text>
      <Pressable
        onPress={onPress}
        style={[
          styles.pickerBtn,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.lineStrong,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.pickerText,
            { color: placeholder ? colors.mutedSoft : colors.ink },
          ]}
        >
          {valueLabel}
        </Text>
        <ChevronDown size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerCopy: { flex: 1 },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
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
    padding: 18,
    gap: 12,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: { flex: 1 },
  pickerWrap: { gap: 6 },
  pickerLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  pickerBtn: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pickerText: {
    flex: 1,
    fontSize: 14.5,
  },
  gstModeWrap: {
    gap: 8,
    marginTop: 4,
  },
  gstHeading: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  gstOption: {
    borderWidth: 1,
    borderRadius: 11,
    padding: 12,
    gap: 3,
  },
  gstOptTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  gstOptSub: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 11,
    gap: 2,
  },
  previewLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  previewVal: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  activeLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  saveBtn: {
    flex: 1.5,
  },
});
