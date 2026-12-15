/**
 * TANTANOES — Firebase Web App Configuration (Modular SDK v13.5.0)
 *
 * Replace the empty fields in `firebaseConfig` with the public Web App config
 * generated inside Firebase Console:
 *   Project Settings -> General -> Your apps -> SDK setup and configuration.
 *
 * SECURITY NOTICE:
 * - Only public Firebase Web SDK identifiers belong in frontend files.
 * - Never place Service Account JSON, private keys, or admin secrets here.
 */

export const FIREBASE_SDK_VERSION = '13.5.0';
export const FIREBASE_CDN_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;

export const REQUIRED_FIREBASE_CONFIG_KEYS = Object.freeze([
  'apiKey',
  'authDomain',
  'projectId',
  'storageBucket',
  'messagingSenderId',
  'appId'
]);

/**
 * TANTANOES Web App Firebase configuration for project `tantanoes-ddcd0`.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyDV_skmoRH1dTG3ayNPW3IjyKle-hR1CS0',
  authDomain: 'tantanoes-ddcd0.firebaseapp.com',
  projectId: 'tantanoes-ddcd0',
  storageBucket: 'tantanoes-ddcd0.firebasestorage.app',
  messagingSenderId: '716193313843',
  appId: '1:716193313843:web:c17a3004b9c283e69d9f46'
};

/**
 * Determine whether a config value is empty or an unreplaced template placeholder.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPlaceholderConfigValue(value) {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^(YOUR_|REPLACE_|PASTE_|TODO|EXAMPLE|<)/i.test(trimmed);
}

/**
 * Resolve effective config from an explicit override, optional runtime global, or `firebaseConfig`.
 * @param {Record<string, string>|null} [overrideConfig]
 * @returns {Record<string, string>}
 */
export function getFirebaseConfig(overrideConfig = null) {
  const runtimeGlobal =
    typeof window !== 'undefined' &&
    window.TANTANOES_FIREBASE_CONFIG &&
    typeof window.TANTANOES_FIREBASE_CONFIG === 'object'
      ? window.TANTANOES_FIREBASE_CONFIG
      : null;

  const source = overrideConfig && typeof overrideConfig === 'object'
    ? overrideConfig
    : runtimeGlobal || firebaseConfig;

  const normalized = {};
  for (const key of REQUIRED_FIREBASE_CONFIG_KEYS) {
    normalized[key] = typeof source[key] === 'string' ? source[key].trim() : '';
  }
  if (typeof source.measurementId === 'string' && source.measurementId.trim()) {
    normalized.measurementId = source.measurementId.trim();
  }
  return normalized;
}

/**
 * Return any required Firebase Web config keys still missing or left as placeholders.
 * @param {Record<string, string>|null} [config]
 * @returns {string[]}
 */
export function getMissingConfigKeys(config = null) {
  const resolved = getFirebaseConfig(config);
  return REQUIRED_FIREBASE_CONFIG_KEYS.filter((key) => isPlaceholderConfigValue(resolved[key]));
}

/**
 * Return true only when every required public Web App field has been supplied.
 * @param {Record<string, string>|null} [config]
 * @returns {boolean}
 */
export function isFirebaseConfigured(config = null) {
  return getMissingConfigKeys(config).length === 0;
}
