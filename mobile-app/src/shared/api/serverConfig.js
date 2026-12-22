import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'wellflow_api_base_url';
const PRODUCTION_API_BASE_URL = 'https://borewell-shop-api.onrender.com/api';
const ENV_BASE_URL =
  typeof process !== 'undefined' && process.env && process.env.API_BASE_URL
    ? process.env.API_BASE_URL
    : '';

export const DEFAULT_API_BASE_URL = normalizeApiUrl(
  ENV_BASE_URL || PRODUCTION_API_BASE_URL,
);

let currentApiBaseUrl = DEFAULT_API_BASE_URL;

export function normalizeApiUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return PRODUCTION_API_BASE_URL;
  if (/\/api$/i.test(trimmed)) return trimmed;
  return `${trimmed}/api`;
}

export function isValidServerUrl(rawUrl) {
  const value = String(rawUrl || '').trim();
  return /^https?:\/\/[a-zA-Z0-9.-]+(:\d{1,5})?(\/.*)?$/.test(value);
}

export function getApiBaseUrl() {
  return currentApiBaseUrl;
}

export function getServerOrigin() {
  return currentApiBaseUrl.replace(/\/api$/i, '');
}

export async function loadApiBaseUrl() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (saved && isValidServerUrl(saved)) {
      currentApiBaseUrl = normalizeApiUrl(saved);
    } else {
      currentApiBaseUrl = DEFAULT_API_BASE_URL;
    }
  } catch {
    currentApiBaseUrl = DEFAULT_API_BASE_URL;
  }
  return currentApiBaseUrl;
}

export async function saveApiBaseUrl(rawUrl) {
  const normalized = normalizeApiUrl(rawUrl);
  currentApiBaseUrl = normalized;
  await AsyncStorage.setItem(STORAGE_KEY, normalized);
  return normalized;
}

export async function resetApiBaseUrl() {
  currentApiBaseUrl = DEFAULT_API_BASE_URL;
  await AsyncStorage.removeItem(STORAGE_KEY);
  return currentApiBaseUrl;
}

export const SERVER_PRESETS = [
  {
    label: 'Live Cloud Server (Render HTTPS)',
    url: 'https://borewell-shop-api.onrender.com/api',
    hint: 'Works anywhere over mobile data or Wi-Fi without running your laptop.',
  },
  {
    label: 'Local Server (Wi-Fi LAN)',
    url: 'http://192.168.0.252:4000/api',
    hint: 'Connects physical Android devices on the same Wi-Fi network.',
  },
  {
    label: 'Android Emulator (Host PC)',
    url: 'http://10.0.2.2:4000/api',
    hint: 'Routes emulator traffic to localhost:4000 on your development PC.',
  },
  {
    label: 'USB Device (adb reverse)',
    url: 'http://localhost:4000/api',
    hint: 'Requires running `adb reverse tcp:4000 tcp:4000` over USB.',
  },
];
