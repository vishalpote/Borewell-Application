import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { Check, ImagePlus, Save, ShieldCheck, Store, X } from 'lucide-react-native';
import http, { getErrorMessage } from '../../shared/api/httpClient';
import { getApiBaseUrl } from '../../shared/api/serverConfig';
import { getCachedToken } from '../../shared/api/tokenStorage';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { EMAIL_REGEX, GSTIN_REGEX, STATE_CODE_REGEX } from '../../shared/utils/validation';
import {
  AppHeader,
  BannerMessage,
  Button,
  LoadingState,
  TextField,
} from '../../shared/components';

const INITIAL_FORM = {
  shopName: '',
  ownerName: '',
  address: '',
  mobile: '',
  alternateMobile: '',
  email: '',
  gstRegistered: false,
  gstin: '',
  state: '',
  stateCode: '',
  panNumber: '',
  upiId: '',
  terms: '',
  invoiceFooter: '',
  logoUrl: '',
  bankDetails: {},
};

export function ShopProfileScreen({ navigation }) {
  const { colors } = useTheme();
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [logoAsset, setLogoAsset] = useState(null);
  const [logoVersion, setLogoVersion] = useState(0);
  const [remoteLogoFailed, setRemoteLogoFailed] = useState(false);

  const loadShop = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const { data } = await http.get('/shop');
      setForm({ ...INITIAL_FORM, ...data.shop, bankDetails: data.shop?.bankDetails || {} });
      setRemoteLogoFailed(false);
      setLogoVersion((v) => v + 1);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load shop details.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadShop(false);
  }, [loadShop]);

  const updateField = (name, value) => {
    let nextValue = value;
    if (name === 'gstin' || name === 'panNumber') {
      nextValue = String(value).toUpperCase();
    } else if (name === 'stateCode') {
      nextValue = String(value).replace(/\D/g, '').slice(0, 2);
    }
    setForm((current) => ({ ...current, [name]: nextValue }));
    setError('');
    setNotice('');
  };

  const updateBankField = (key, value) => {
    setForm((current) => ({
      ...current,
      bankDetails: { ...(current.bankDetails || {}), [key]: value },
    }));
    setError('');
    setNotice('');
  };

  const pickLogo = async () => {
    setError('');
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
      });
      if (result.didCancel || !result.assets?.length) return;
      const asset = result.assets[0];
      const mime = String(asset.type || '').toLowerCase();
      const allowed = ['image/png', 'image/jpeg', 'image/jpg'];
      if (mime && !allowed.includes(mime)) {
        setError('Choose a PNG or JPEG logo image.');
        return;
      }
      if (asset.fileSize && asset.fileSize > 2 * 1024 * 1024) {
        setError('Choose a PNG or JPEG logo no larger than 2 MB.');
        return;
      }
      setLogoAsset({
        ...asset,
        normalizedType: mime === 'image/png' ? 'image/png' : 'image/jpeg',
      });
      setNotice('');
    } catch {
      setError('Could not open image picker.');
    }
  };

  const uploadLogoAsset = async (asset) => {
    const token = getCachedToken();
    const formData = new FormData();
    formData.append('logo', {
      uri: asset.uri,
      type: asset.normalizedType || 'image/jpeg',
      name:
        asset.fileName ||
        (asset.normalizedType === 'image/png' ? 'logo.png' : 'logo.jpg'),
    });

    const response = await fetch(`${getApiBaseUrl()}/shop/logo`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload?.message || 'Could not upload shop logo.');
    }
    return payload.logoUrl;
  };

  const handleSave = async () => {
    if (form.shopName.trim().length < 2) {
      setError('Shop name must be at least 2 characters.');
      return;
    }
    if (form.ownerName.trim().length < 2) {
      setError('Owner name must be at least 2 characters.');
      return;
    }
    if (form.email && form.email.trim() && !EMAIL_REGEX.test(form.email.trim())) {
      setError('Enter a valid shop email address.');
      return;
    }

    if (form.gstRegistered) {
      const gstin = String(form.gstin || '').trim().toUpperCase();
      const state = String(form.state || '').trim();
      const stateCode = String(form.stateCode || '').trim();
      if (!GSTIN_REGEX.test(gstin)) {
        setError('Enter a valid 15-character GSTIN before enabling GST invoices.');
        return;
      }
      if (!state) {
        setError('Enter the registered state before enabling GST invoices.');
        return;
      }
      if (!STATE_CODE_REGEX.test(stateCode)) {
        setError('Enter the two-digit registered state code before enabling GST invoices.');
        return;
      }
      if (gstin.slice(0, 2) !== stateCode) {
        setError('The GSTIN state prefix must match the registered state code.');
        return;
      }
    }

    const cleanBank = {};
    for (const [k, v] of Object.entries(form.bankDetails || {})) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        cleanBank[k] = String(v).trim();
      }
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { data } = await http.patch('/shop', {
        shopName: form.shopName.trim(),
        ownerName: form.ownerName.trim(),
        address: form.address?.trim() || null,
        mobile: form.mobile?.trim() || null,
        alternateMobile: form.alternateMobile?.trim() || null,
        email: form.email?.trim() || null,
        gstRegistered: Boolean(form.gstRegistered),
        gstin: form.gstin?.trim().toUpperCase() || null,
        state: form.state?.trim() || null,
        stateCode: form.stateCode?.trim() || null,
        panNumber: form.panNumber?.trim().toUpperCase() || null,
        upiId: form.upiId?.trim() || null,
        invoiceFooter: form.invoiceFooter?.trim() || null,
        terms: form.terms?.trim() || null,
        bankDetails: cleanBank,
      });

      let updatedLogoUrl = data.shop?.logoUrl || form.logoUrl;
      if (logoAsset) {
        updatedLogoUrl = await uploadLogoAsset(logoAsset);
        setLogoAsset(null);
        setRemoteLogoFailed(false);
        setLogoVersion((v) => v + 1);
      }

      setForm({
        ...INITIAL_FORM,
        ...data.shop,
        logoUrl: updatedLogoUrl,
        bankDetails: data.shop?.bankDetails || {},
      });
      setNotice('Shop details saved. Your profile will appear on new documents.');
    } catch (err) {
      setError(getErrorMessage(err, err?.message || 'Could not save your shop details.'));
    } finally {
      setSaving(false);
    }
  };

  const token = getCachedToken();
  const remoteLogoSource =
    form.logoUrl && !remoteLogoFailed && token
      ? {
          uri: `${getApiBaseUrl()}/shop/logo?v=${logoVersion}`,
          headers: { Authorization: `Bearer ${token}` },
        }
      : null;

  const previewSource = logoAsset?.uri
    ? { uri: logoAsset.uri }
    : remoteLogoSource;

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader
        title="Shop profile"
        subtitle="Business, tax & bank details for PDFs"
        onBack={() => navigation.goBack()}
      />

      {loading && !refreshing ? (
        <LoadingState message="Loading shop profile…" />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadShop(true)}
                tintColor={colors.green}
                colors={[colors.green]}
              />
            }
          >
            {error ? (
              <BannerMessage
                type="error"
                message={error}
                onDismiss={() => setError('')}
              />
            ) : null}
            {notice ? (
              <BannerMessage
                type="success"
                message={notice}
                onDismiss={() => setNotice('')}
              />
            ) : null}

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <SectionHead
                icon={<Store size={17} color={colors.greenText} />}
                title="Business details"
                subtitle="Your shop identity and contact information."
                colors={colors}
              />

              <View
                style={[
                  styles.logoRow,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.line,
                  },
                ]}
              >
                <View
                  style={[
                    styles.logoPreview,
                    { backgroundColor: colors.surface, borderColor: colors.line },
                  ]}
                >
                  {previewSource ? (
                    <Image
                      source={previewSource}
                      style={styles.logoImage}
                      resizeMode="contain"
                      onError={() => setRemoteLogoFailed(true)}
                    />
                  ) : (
                    <Store size={22} color={colors.muted} />
                  )}
                </View>
                <View style={styles.logoCopy}>
                  <Text style={[styles.logoTitle, { color: colors.inkStrong }]}>
                    Shop logo
                  </Text>
                  <Text style={[styles.logoSub, { color: colors.muted }]}>
                    Printed in PDF headers. PNG/JPEG, max 2 MB.
                  </Text>
                  <View style={styles.logoBtnRow}>
                    <Button
                      title={logoAsset ? 'Change logo' : 'Choose logo'}
                      variant="quiet"
                      size="sm"
                      leftIcon={<ImagePlus size={14} color={colors.inkSoft} />}
                      onPress={pickLogo}
                    />
                    {logoAsset ? (
                      <Pressable
                        onPress={() => setLogoAsset(null)}
                        style={[styles.clearLogoBtn, { backgroundColor: colors.dangerBg }]}
                      >
                        <X size={15} color={colors.dangerFg} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </View>

              <View style={styles.fields}>
                <TextField
                  label="Shop name"
                  required
                  value={form.shopName || ''}
                  onChangeText={(val) => updateField('shopName', val)}
                  maxLength={160}
                />
                <TextField
                  label="Owner name"
                  required
                  value={form.ownerName || ''}
                  onChangeText={(val) => updateField('ownerName', val)}
                  maxLength={120}
                />
                <TextField
                  label="Shop address"
                  value={form.address || ''}
                  onChangeText={(val) => updateField('address', val)}
                  placeholder="Street, area, city and postal code"
                  multiline
                  numberOfLines={3}
                  maxLength={2000}
                />
                <View style={styles.rowTwo}>
                  <TextField
                    label="Mobile number"
                    value={form.mobile || ''}
                    onChangeText={(val) => updateField('mobile', val)}
                    placeholder="+91"
                    keyboardType="phone-pad"
                    maxLength={20}
                    style={styles.flex}
                  />
                  <TextField
                    label="Alternate mobile"
                    value={form.alternateMobile || ''}
                    onChangeText={(val) => updateField('alternateMobile', val)}
                    keyboardType="phone-pad"
                    maxLength={20}
                    style={styles.flex}
                  />
                </View>
                <TextField
                  label="Email address"
                  value={form.email || ''}
                  onChangeText={(val) => updateField('email', val)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={254}
                />
              </View>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <SectionHead
                icon={<ShieldCheck size={17} color={colors.greenText} />}
                title="Tax details"
                subtitle="Set only the details confirmed for your registered business."
                colors={colors}
              />

              <View
                style={[
                  styles.switchBox,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: form.gstRegistered ? colors.green : colors.line,
                  },
                ]}
              >
                <View style={styles.switchCopy}>
                  <Text style={[styles.switchTitle, { color: colors.inkStrong }]}>
                    GST registered
                  </Text>
                  <Text style={[styles.switchSub, { color: colors.muted }]}>
                    GST document options require a registered shop and tax details.
                  </Text>
                </View>
                <Switch
                  value={Boolean(form.gstRegistered)}
                  onValueChange={(val) => updateField('gstRegistered', val)}
                  trackColor={{ false: colors.lineStrong, true: colors.green }}
                  thumbColor="#ffffff"
                />
              </View>

              {form.gstRegistered ? (
                <View style={styles.fields}>
                  <TextField
                    label="GSTIN"
                    required
                    value={form.gstin || ''}
                    onChangeText={(val) => updateField('gstin', val)}
                    placeholder="Enter 15-character GSTIN"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={15}
                  />
                  <View style={styles.rowTwo}>
                    <TextField
                      label="State"
                      required
                      value={form.state || ''}
                      onChangeText={(val) => updateField('state', val)}
                      placeholder="Registered state"
                      maxLength={100}
                      style={styles.flexTwo}
                    />
                    <TextField
                      label="State code"
                      required
                      value={form.stateCode || ''}
                      onChangeText={(val) => updateField('stateCode', val)}
                      placeholder="2 digits"
                      keyboardType="number-pad"
                      maxLength={2}
                      style={styles.flex}
                    />
                  </View>
                  <TextField
                    label="PAN (optional)"
                    value={form.panNumber || ''}
                    onChangeText={(val) => updateField('panNumber', val)}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={10}
                  />
                </View>
              ) : null}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <SectionHead
                icon={<Save size={17} color={colors.greenText} />}
                title="Document preferences"
                subtitle="Printed on quotations and invoices."
                colors={colors}
              />
              <View style={styles.fields}>
                <TextField
                  label="UPI ID (optional)"
                  value={form.upiId || ''}
                  onChangeText={(val) => updateField('upiId', val)}
                  placeholder="name@bank"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={100}
                />
                <TextField
                  label="Invoice footer (optional)"
                  value={form.invoiceFooter || ''}
                  onChangeText={(val) => updateField('invoiceFooter', val)}
                  placeholder="A short message for customers"
                  maxLength={1000}
                />
                <TextField
                  label="Terms and conditions"
                  value={form.terms || ''}
                  onChangeText={(val) => updateField('terms', val)}
                  placeholder="Your standard customer terms"
                  multiline
                  numberOfLines={3}
                  maxLength={4000}
                />
              </View>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <SectionHead
                icon={<Store size={17} color={colors.greenText} />}
                title="Bank details (optional)"
                subtitle="Include payment details on your document footer."
                colors={colors}
              />
              <View style={styles.fields}>
                <TextField
                  label="Account holder"
                  value={form.bankDetails?.accountName || ''}
                  onChangeText={(val) => updateBankField('accountName', val)}
                  placeholder="Optional"
                  maxLength={120}
                />
                <TextField
                  label="Bank name"
                  value={form.bankDetails?.bankName || ''}
                  onChangeText={(val) => updateBankField('bankName', val)}
                  placeholder="Optional"
                  maxLength={120}
                />
                <View style={styles.rowTwo}>
                  <TextField
                    label="Account number"
                    value={form.bankDetails?.accountNumber || ''}
                    onChangeText={(val) => updateBankField('accountNumber', val)}
                    placeholder="Optional"
                    keyboardType="number-pad"
                    maxLength={120}
                    style={styles.flex}
                  />
                  <TextField
                    label="IFSC code"
                    value={form.bankDetails?.ifsc || ''}
                    onChangeText={(val) =>
                      updateBankField('ifsc', val.toUpperCase())
                    }
                    placeholder="Optional"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={120}
                    style={styles.flex}
                  />
                </View>
              </View>
            </View>

            <Button
              title="Save shop profile"
              loading={saving}
              leftIcon={<Check size={17} color="#ffffff" />}
              onPress={handleSave}
              style={styles.saveBtn}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

function SectionHead({ icon, title, subtitle, colors }) {
  return (
    <View style={[styles.secHead, { borderBottomColor: colors.lineSoft }]}>
      <View style={[styles.secIcon, { backgroundColor: colors.greenPale }]}>
        {icon}
      </View>
      <View style={styles.flex}>
        <Text style={[styles.secTitle, { color: colors.inkStrong }]}>{title}</Text>
        <Text style={[styles.secSub, { color: colors.muted }]}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  flexTwo: { flex: 1.5 },
  scrollContent: {
    padding: 14,
    paddingBottom: 32,
    gap: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  secHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  secIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  secSub: {
    fontSize: 12,
    marginTop: 1,
  },
  logoRow: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoPreview: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: 60,
    height: 60,
  },
  logoCopy: {
    flex: 1,
    gap: 4,
  },
  logoTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  logoSub: {
    fontSize: 11.5,
  },
  logoBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  clearLogoBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fields: {
    gap: 12,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  switchBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  switchSub: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  saveBtn: {
    minHeight: 48,
  },
});
