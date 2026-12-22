import axios from 'axios';
import { getApiBaseUrl } from './serverConfig';
import { clearStoredToken, getCachedToken } from './tokenStorage';

const unauthorizedListeners = new Set();

export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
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

const http = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  const token = getCachedToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  async (error) => {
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
    return 'Request timed out. Check your server connection and try again.';
  }
  if (!error?.response) {
    return `Cannot reach the server at ${getApiBaseUrl()}. Check that the backend is running and reachable.`;
  }
  return fallback;
}

export default http;
