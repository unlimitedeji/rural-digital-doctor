import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import aesjs from 'aes-js';

/**
 * Where the sign-in session is kept on the phone.
 *
 * The session (including the long-lived refresh token) is encrypted with AES-256 before it is
 * written to normal app storage. The key for each entry lives in the phone's secure hardware store
 * (Android Keystore / iOS Keychain), so copying the app's files off a phone gives nothing usable.
 * Sessions saved by older versions of LanDu (plain text) are read once and re-saved encrypted,
 * so nobody is signed out by the update.
 */

const keyName = (key: string) => `enc.${key.replace(/[^A-Za-z0-9._-]/g, '_')}`;

async function encrypt(key: string, value: string): Promise<string> {
  const secret = Crypto.getRandomBytes(32);
  const counter = Crypto.getRandomBytes(16);
  const cipher = new aesjs.ModeOfOperation.ctr(secret, new aesjs.Counter(counter));
  const data = cipher.encrypt(aesjs.utils.utf8.toBytes(value));
  await SecureStore.setItemAsync(keyName(key), aesjs.utils.hex.fromBytes(secret), {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  return `v1:${aesjs.utils.hex.fromBytes(counter)}:${aesjs.utils.hex.fromBytes(data)}`;
}

async function decrypt(key: string, stored: string): Promise<string | null> {
  const [, counterHex, dataHex] = stored.split(':');
  const secretHex = await SecureStore.getItemAsync(keyName(key));
  if (!secretHex || !counterHex || !dataHex) return null;
  const cipher = new aesjs.ModeOfOperation.ctr(aesjs.utils.hex.toBytes(secretHex), new aesjs.Counter(aesjs.utils.hex.toBytes(counterHex)));
  return aesjs.utils.utf8.fromBytes(cipher.decrypt(aesjs.utils.hex.toBytes(dataHex)));
}

export const secureSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    const stored = await AsyncStorage.getItem(key);
    if (stored == null) return null;
    if (stored.startsWith('v1:')) {
      try {
        return await decrypt(key, stored);
      } catch {
        return null;
      }
    }
    // An old plain-text session: move it into encrypted storage now.
    try {
      await AsyncStorage.setItem(key, await encrypt(key, stored));
    } catch {
      /* keep working with the old copy this time */
    }
    return stored;
  },
  async setItem(key: string, value: string): Promise<void> {
    await AsyncStorage.setItem(key, await encrypt(key, value));
  },
  async removeItem(key: string): Promise<void> {
    await AsyncStorage.removeItem(key);
    await SecureStore.deleteItemAsync(keyName(key)).catch(() => undefined);
  },
};
