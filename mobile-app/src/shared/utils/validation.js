export const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/;
export const STATE_CODE_REGEX = /^\d{2}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_REGEX = /^[a-z0-9._-]{3,50}$/;
export const USER_CODE_REGEX = /^X\d{3,}$/i;

export function isValidUsername(value) {
  return USERNAME_REGEX.test(String(value || '').trim().toLowerCase());
}

export function isValidUserCode(value) {
  return USER_CODE_REGEX.test(String(value || '').trim());
}

export function isValidLoginIdentifier(value) {
  const trimmed = String(value || '').trim().toLowerCase();
  if (trimmed.length < 3 || /\s/.test(trimmed)) return false;
  return (
    USERNAME_REGEX.test(trimmed) ||
    EMAIL_REGEX.test(trimmed) ||
    USER_CODE_REGEX.test(trimmed)
  );
}

export function isValidGstin(value) {
  if (!value || !String(value).trim()) return true;
  return GSTIN_REGEX.test(String(value).trim().toUpperCase());
}

export function isValidStateCode(value) {
  if (!value || !String(value).trim()) return false;
  return STATE_CODE_REGEX.test(String(value).trim());
}

export function isValidQuantity(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0.001 || num > 999999) return false;
  return Math.abs(num * 1000 - Math.round(num * 1000)) < 1e-8;
}
