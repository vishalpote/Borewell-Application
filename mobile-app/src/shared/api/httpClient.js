import axios from 'axios';
import { getApiBaseUrl } from './serverConfig';
import { clearStoredToken, getCachedToken } from './tokenStorage';

const unauthorizedListeners = new Set();
const wakeListeners = new Set();
const slowRequestIds = new Set();
let requestSequence = 0;

export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export function onServerWakeChange(listener) {
  wakeListeners.add(listener);
  listener(slowRequestIds.size > 0);
  return () => {
    wakeListeners.delete(listener);
  };
}

function notifyUnauthorized() {
  unauthorizedListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Prevent listener errors from breaking interceptor flow.
    }
  });
}

function notifyWakeListeners() {
  const waking = slowRequestIds.size > 0;
  wakeListeners.forEach((listener) => {
    try {
      listener(waking);
    } catch {
      // Ignore listener errors.
    }
  });
}

function finishTracking(config) {
  if (!config || !config._wakeMeta) return;
  const { id, timer } = config._wakeMeta;
  clearTimeout(timer);
  const hadId = slowRequestIds.delete(id);
  delete config._wakeMeta;
  if (hadId) {
    notifyWakeListeners();
  }
}

const http = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 65000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  const token = getCachedToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const id = ++requestSequence;
  const timer = setTimeout(() => {
    slowRequestIds.add(id);
    notifyWakeListeners();
  }, 3500);
  config._wakeMeta = { id, timer };
  return config;
});

http.interceptors.response.use(
  (response) => {
    finishTracking(response.config);
    return response;
  },
  async (error) => {
    finishTracking(error?.config);
    const status = error.response?.status;
    const url = String(error.config?.url || '');
    const isAuthAttempt =
      url.includes('/auth/login') ||
      url.includes('/auth/signup') ||
      url.includes('/auth/setup');

    if (status === 401 && !isAuthAttempt) {
      await clearStoredToken();
      notifyUnauthorized();
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.code === 'ECONNABORTED') {
    return 'Server took too long to respond (free hosting may still be waking up). Please retry.';
  }
  if (!error?.response) {
    return `Cannot reach the server at ${getApiBaseUrl()}. Check your internet connection and retry.`;
  }
  return fallback;
}

export default http;
