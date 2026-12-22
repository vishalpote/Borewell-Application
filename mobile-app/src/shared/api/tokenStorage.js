import * as Keychain from 'react-native-keychain';

const SERVICE_NAME = 'com.wellflow.borewell.session';
const ACCOUNT_NAME = 'wellflow_owner_jwt';

let memoryToken = null;

export function getCachedToken() {
  return memoryToken;
}

export async function loadStoredToken() {
  try {
    const credentials = await Keychain.getGenericPassword({ service: SERVICE_NAME });
    if (credentials && credentials.password) {
      memoryToken = credentials.password;
      return credentials.password;
    }
    memoryToken = null;
    return null;
  } catch {
    memoryToken = null;
    return null;
  }
}

export async function saveStoredToken(token) {
  memoryToken = token || null;
  if (!token) {
    await clearStoredToken();
    return;
  }
  await Keychain.setGenericPassword(ACCOUNT_NAME, token, {
    service: SERVICE_NAME,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function clearStoredToken() {
  memoryToken = null;
  try {
    await Keychain.resetGenericPassword({ service: SERVICE_NAME });
  } catch {
    // Ignore errors when clearing empty keystore entry.
  }
}
