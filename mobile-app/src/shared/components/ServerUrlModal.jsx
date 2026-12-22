import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import axios from 'axios';
import { Check, Server, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import {
  DEFAULT_API_BASE_URL,
  getApiBaseUrl,
  isValidServerUrl,
  normalizeApiUrl,
  resetApiBaseUrl,
  saveApiBaseUrl,
  SERVER_PRESETS,
} from '../api/serverConfig';
import { TextField } from './TextField';
import { Button } from './Button';
import { BannerMessage } from './BannerMessage';

export function ServerUrlModal({ visible, onClose, onSaved }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [urlInput, setUrlInput] = useState(getApiBaseUrl());
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (visible) {
      setUrlInput(getApiBaseUrl());
      setStatus(null);
    }
  }, [visible]);

  const testConnection = async (raw = urlInput) => {
    if (!isValidServerUrl(raw)) {
      setStatus({ type: 'error', message: 'Enter a valid http:// or https:// server URL.' });
      return false;
    }
    const normalized = normalizeApiUrl(raw);
    setTesting(true);
    setStatus(null);
    try {
      const { data } = await axios.get(`${normalized}/health`, { timeout: 60000 });
      if (data?.status === 'ok') {
        setStatus({ type: 'success', message: `Connected cleanly to ${normalized}` });
        return true;
      }
      setStatus({ type: 'warning', message: `Server responded unexpectedly from ${normalized}` });
      return false;
    } catch {
      setStatus({
        type: 'error',
        message: `Cannot reach ${normalized}. Ensure the backend is running and reachable from this device.`,
      });
      return false;
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!isValidServerUrl(urlInput)) {
      setStatus({ type: 'error', message: 'Enter a valid http:// or https:// server URL.' });
      return;
    }
    setSaving(true);
    try {
      const saved = await saveApiBaseUrl(urlInput);
      onSaved?.(saved);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const reset = await resetApiBaseUrl();
    setUrlInput(reset);
    setStatus({ type: 'info', message: `Reset to default (${DEFAULT_API_BASE_URL})` });
    onSaved?.(reset);
  };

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
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              paddingBottom: Math.max(insets.bottom, 18),
            },
          ]}
        >
          <View style={styles.header}>
            <View style={[styles.iconBox, { backgroundColor: colors.greenPale }]}>
              <Server size={18} color={colors.greenText} />
            </View>
            <View style={styles.headerCopy}>
              <Text style={[styles.kicker, { color: colors.muted }]}>API CONNECTION</Text>
              <Text style={[styles.title, { color: colors.inkStrong }]}>
                Backend server URL
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={20} color={colors.muted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            <Text style={[styles.helpText, { color: colors.muted }]}>
              On a physical phone, localhost refers to the phone itself. Use your server&apos;s HTTPS domain, LAN IP (e.g. http://192.168.0.252:4000/api), or 10.0.2.2 for Android Emulator.
            </Text>

            <TextField
              label="API Base URL"
              value={urlInput}
              onChangeText={(text) => {
                setUrlInput(text);
                setStatus(null);
              }}
              placeholder="http://192.168.0.252:4000/api"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />

            <View style={styles.presets}>
              <Text style={[styles.presetLabel, { color: colors.muted }]}>QUICK PRESETS</Text>
              {SERVER_PRESETS.map((preset) => (
                <Pressable
                  key={preset.url}
                  onPress={() => {
                    setUrlInput(preset.url);
                    setStatus(null);
                  }}
                  style={[
                    styles.presetCard,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor:
                        normalizeApiUrl(urlInput) === preset.url
                          ? colors.green
                          : colors.line,
                    },
                  ]}
                >
                  <Text style={[styles.presetTitle, { color: colors.inkStrong }]}>
                    {preset.label}
                  </Text>
                  <Text style={[styles.presetUrl, { color: colors.greenText }]}>
                    {preset.url}
                  </Text>
                  <Text style={[styles.presetHint, { color: colors.muted }]}>
                    {preset.hint}
                  </Text>
                </Pressable>
              ))}
            </View>

            {status ? (
              <BannerMessage type={status.type} message={status.message} />
            ) : null}

            <View style={styles.actions}>
              <Button
                title="Test"
                variant="quiet"
                loading={testing}
                onPress={() => testConnection(urlInput)}
                style={styles.flexBtn}
              />
              <Button
                title="Reset"
                variant="quiet"
                onPress={handleReset}
                style={styles.flexBtn}
              />
              <Button
                title="Save URL"
                loading={saving}
                leftIcon={<Check size={16} color="#ffffff" />}
                onPress={handleSave}
                style={styles.saveBtn}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
  card: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  body: {
    gap: 14,
    paddingBottom: 8,
  },
  helpText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  presets: {
    gap: 8,
  },
  presetLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  presetCard: {
    borderWidth: 1,
    borderRadius: 11,
    padding: 11,
    gap: 2,
  },
  presetTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  presetUrl: {
    fontSize: 12,
    fontWeight: '600',
  },
  presetHint: {
    fontSize: 11.5,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  flexBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 1.5,
  },
});
