export const USERNAME_REGEX = /^[a-z0-9._-]{3,50}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USER_CODE_REGEX = /^X\d{3,}$/i;

export function isValidUsername(value) {
  return USERNAME_REGEX.test(String(value || "").trim().toLowerCase());
}

export function isValidUserCode(value) {
  return USER_CODE_REGEX.test(String(value || "").trim());
}

export function isValidLoginIdentifier(value) {
  const trimmed = String(value || "").trim().toLowerCase();
  if (trimmed.length < 3 || /\s/.test(trimmed)) return false;
  return (
    USERNAME_REGEX.test(trimmed) ||
    EMAIL_REGEX.test(trimmed) ||
    USER_CODE_REGEX.test(trimmed)
  );
}
