/**
 * TANTANOES — Firebase App, Authentication & Firestore Initialization Module
 *
 * Uses the official Firebase Modular Web SDK (v13.5.0) via gstatic ES Modules.
 * When `firebaseConfig` still contains blank/placeholder values, initialization
 * stays safely in `awaiting-config` mode so existing LocalStorage features work
 * without runtime errors.
 */

import {
  initializeApp,
  getApps,
  getApp,
  deleteApp
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';

import {
  FIREBASE_SDK_VERSION,
  getFirebaseConfig,
  getMissingConfigKeys,
  isFirebaseConfigured
} from './firebase-config.js';

const DEFAULT_APP_NAME = '[DEFAULT]';

let cachedState = {
  sdkVersion: FIREBASE_SDK_VERSION,
  sdkLoaded: true,
  configured: false,
  initialized: false,
  status: 'awaiting-config',
  missingConfigKeys: [],
  app: null,
  auth: null,
  db: null,
  error: null
};

/**
 * Create a structured error indicating Firebase Web config has not yet been provided.
 * @param {string} serviceLabel
 * @returns {Error}
 */
function createNotConfiguredError(serviceLabel) {
  const err = new Error(
    `Firebase ${serviceLabel} is not connected yet. Supply your TANTANOES firebaseConfig in js/firebase/firebase-config.js.`
  );
  err.code = 'firebase/not-configured';
  return err;
}

/**
 * Initialize (or return existing) Firebase App, Auth, and Cloud Firestore instances.
 * @param {Record<string, string>|null} [overrideConfig]
 * @param {{ appName?: string, databaseId?: string }} [options]
 * @returns {object}
 */
export function initializeFirebase(overrideConfig = null, options = {}) {
  const resolvedConfig = getFirebaseConfig(overrideConfig);
  const missingConfigKeys = getMissingConfigKeys(resolvedConfig);
  const configured = isFirebaseConfigured(resolvedConfig);

  if (!configured) {
    cachedState = {
      sdkVersion: FIREBASE_SDK_VERSION,
      sdkLoaded: true,
      configured: false,
      initialized: false,
      status: 'awaiting-config',
      missingConfigKeys,
      app: null,
      auth: null,
      db: null,
      error: null
    };
    return cachedState;
  }

  const targetName = options.appName || DEFAULT_APP_NAME;

  try {
    const existingApp = getApps().find((candidate) => candidate.name === targetName);
    const app = existingApp
      ? getApp(targetName)
      : targetName === DEFAULT_APP_NAME
        ? initializeApp(resolvedConfig)
        : initializeApp(resolvedConfig, targetName);

    const auth = getAuth(app);
    const db = options.databaseId ? getFirestore(app, options.databaseId) : getFirestore(app);

    const nextState = {
      sdkVersion: FIREBASE_SDK_VERSION,
      sdkLoaded: true,
      configured: true,
      initialized: true,
      status: 'ready',
      missingConfigKeys: [],
      app,
      auth,
      db,
      error: null
    };
    if (targetName === DEFAULT_APP_NAME) {
      cachedState = nextState;
    }
    return nextState;
  } catch (err) {
    cachedState = {
      sdkVersion: FIREBASE_SDK_VERSION,
      sdkLoaded: true,
      configured: true,
      initialized: false,
      status: 'error',
      missingConfigKeys: [],
      app: null,
      auth: null,
      db: null,
      error: err instanceof Error ? err.message : String(err)
    };
    return cachedState;
  }
}

/**
 * Return the current Firebase initialization state (initializing lazily if needed).
 * @returns {object}
 */
export function getFirebaseInstances() {
  if (!cachedState.initialized && isFirebaseConfigured()) {
    return initializeFirebase();
  }
  if (!cachedState.missingConfigKeys.length && !cachedState.configured) {
    cachedState = {
      ...cachedState,
      missingConfigKeys: getMissingConfigKeys()
    };
  }
  return cachedState;
}

/**
 * Require an initialized Auth instance or fail loudly with `firebase/not-configured`.
 * @returns {import('firebase/auth').Auth}
 */
export function requireFirebaseAuth() {
  const state = getFirebaseInstances();
  if (!state.initialized || !state.auth) {
    throw createNotConfiguredError('Authentication');
  }
  return state.auth;
}

/**
 * Require an initialized Firestore instance or fail loudly with `firebase/not-configured`.
 * @returns {import('firebase/firestore').Firestore}
 */
export function requireFirestoreDb() {
  const state = getFirebaseInstances();
  if (!state.initialized || !state.db) {
    throw createNotConfiguredError('Cloud Firestore');
  }
  return state.db;
}

/**
 * Tear down an app instance created during diagnostics or automated verification.
 * @param {string} [appName]
 * @returns {Promise<void>}
 */
export async function disposeFirebaseApp(appName = DEFAULT_APP_NAME) {
  const target = getApps().find((candidate) => candidate.name === appName);
  const shouldClearCache = Boolean(target && cachedState.app === target);
  if (target) {
    await deleteApp(target);
  }
  if (shouldClearCache) {
    cachedState = {
      sdkVersion: FIREBASE_SDK_VERSION,
      sdkLoaded: true,
      configured: isFirebaseConfigured(),
      initialized: false,
      status: isFirebaseConfigured() ? 'uninitialized' : 'awaiting-config',
      missingConfigKeys: getMissingConfigKeys(),
      app: null,
      auth: null,
      db: null,
      error: null
    };
  }
}

export const firebaseSdkHandles = Object.freeze({
  initializeApp,
  getApps,
  getApp,
  deleteApp,
  getAuth,
  getFirestore
});

const defaultInstances = initializeFirebase();

export const app = defaultInstances.app;
export const auth = defaultInstances.auth;
export const db = defaultInstances.db;
