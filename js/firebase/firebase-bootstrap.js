/**
 * TANTANOES — Firebase Web SDK Bootstrap, Protected Route Guard & Profile Sync
 *
 * Loaded via `<script type="module">` across storefront HTML pages.
 * - Initializes Firebase App, Authentication, and Cloud Firestore.
 * - Enforces Firebase Auth session protection on protected storefront pages
 *   (`index.html`, `cart.html`, `checkout.html`) and syncs non-sensitive display
 *   metadata from Firestore `users/{uid}` (never passwords or tokens).
 * - Exposes modular services under `window.TantanoesFirebase`.
 */

import {
  app,
  auth,
  db,
  initializeFirebase,
  getFirebaseInstances,
  disposeFirebaseApp,
  firebaseSdkHandles
} from './firebase-init.js';
import {
  FIREBASE_SDK_VERSION,
  getMissingConfigKeys,
  isFirebaseConfigured
} from './firebase-config.js';
import { COLLECTIONS, FIRESTORE_SCHEMA } from './firestore-schema.js';
import * as authService from './auth-service.js';
import * as firestoreService from './firestore-service.js';

const initState = getFirebaseInstances();

function getPathname() {
  return (typeof window !== 'undefined' && window.location && window.location.pathname) || '/';
}

function isLoginPage() {
  return /(^|\/)login\.html$/i.test(getPathname());
}

function resolveLoginTarget() {
  const path = getPathname();
  return path.endsWith('/') || /\.html?$/i.test(path) ? 'login.html' : path + '/login.html';
}

function revealDocument() {
  if (typeof window !== 'undefined') {
    window.__TANTANOES_AUTH_RESOLVED = true;
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.style.visibility = '';
  }
}

let signOutTransitionActive = false;

async function enforceProtectedPageSession() {
  if (typeof window === 'undefined' || isLoginPage() || window.__TANTANOES_SKIP_AUTO_GUARD) {
    return null;
  }

  try {
    const activeUser = await authService.waitForAuthReady();
    if (!activeUser) {
      authService.clearSafeUserDisplayCache();
      window.location.replace(resolveLoginTarget());
      return null;
    }

    revealDocument();
    const hydrated = await authService.hydrateSignedInUserProfile(activeUser);

    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent('tantanoes:user-synced', {
          detail: { uid: activeUser.uid, profile: hydrated ? hydrated.profile : null }
        })
      );
    }

    authService.subscribeToAuthState((nextUser) => {
      if (!nextUser && !isLoginPage() && !signOutTransitionActive) {
        authService.clearSafeUserDisplayCache();
        window.location.replace(resolveLoginTarget());
      }
    });

    return hydrated;
  } catch {
    authService.clearSafeUserDisplayCache();
    window.location.replace(resolveLoginTarget());
    return null;
  }
}

const sessionReadyPromise = enforceProtectedPageSession();

const bridge = {
  sdkVersion: FIREBASE_SDK_VERSION,
  status: initState.status,
  sdkLoaded: initState.sdkLoaded,
  configured: initState.configured,
  initialized: initState.initialized,
  projectId: app && app.options ? app.options.projectId : null,
  missingConfigKeys: initState.missingConfigKeys,
  app,
  auth,
  db,
  sessionReady: sessionReadyPromise,
  markSignOutTransition(active = true) {
    signOutTransitionActive = Boolean(active);
  },
  schema: Object.freeze({
    collections: COLLECTIONS,
    models: FIRESTORE_SCHEMA
  }),
  sdk: Object.freeze({
    app: firebaseSdkHandles,
    auth: authService.authSdkHandles,
    firestore: firestoreService.firestoreSdkHandles
  }),
  services: Object.freeze({
    init: initializeFirebase,
    getInstances: getFirebaseInstances,
    dispose: disposeFirebaseApp,
    isConfigured: isFirebaseConfigured,
    getMissingKeys: getMissingConfigKeys,
    auth: authService,
    firestore: firestoreService
  }),
  getDiagnostics() {
    const current = getFirebaseInstances();
    return {
      sdkVersion: current.sdkVersion,
      sdkLoaded: current.sdkLoaded,
      configured: current.configured,
      initialized: current.initialized,
      status: current.status,
      projectId: current.app && current.app.options ? current.app.options.projectId : null,
      missingConfigKeys: current.missingConfigKeys,
      collections: Object.values(COLLECTIONS),
      hasAppInstance: Boolean(current.app),
      hasAuthInstance: Boolean(current.auth),
      hasFirestoreInstance: Boolean(current.db),
      error: current.error
    };
  }
};

if (typeof window !== 'undefined') {
  window.TantanoesFirebase = bridge;
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('tantanoes:firebase-ready', { detail: bridge.getDiagnostics() }));
  }
}

export default bridge;
