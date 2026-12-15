/**
 * TANTANOES — Firebase Authentication Service Module
 *
 * Modular Firebase Email/Password authentication service handling registration
 * (plus `users/{uid}` Firestore profile creation), login, persistence toggle
 * (`browserLocalPersistence` vs `browserSessionPersistence`), password reset,
 * auth-state readiness, and sign-out.
 *
 * SECURITY:
 * - Never stores passwords or authentication tokens in LocalStorage or Firestore.
 * - `tantanoes_user` holds only a non-sensitive display summary (`uid`, `name`, `email`, `mobile`)
 *   derived from an active Firebase Auth session for existing UI prefill compatibility.
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';

import { getFirebaseInstances, requireFirebaseAuth } from './firebase-init.js';
import {
  createUserProfile,
  getUserProfile,
  recordUserLoginTimestamp
} from './firestore-service.js';

const DISPLAY_USER_KEY = 'tantanoes_user';
const LEGACY_LOCAL_USERS_KEY = 'tantanoes_users';

const AUTH_ERROR_MESSAGES = Object.freeze({
  'auth/email-already-in-use': 'An account with this email is already registered.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/weak-password': 'Password must be at least 6 characters long.',
  'auth/invalid-credential': 'Incorrect email or password. Please try again.',
  'auth/user-not-found': 'No account found for this email.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/operation-not-allowed': 'Email/Password sign-in is not enabled in Firebase Authentication.',
  'auth/unauthorized-domain': 'This domain is not listed in Firebase Authentication Authorized Domains.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment before trying again.',
  'auth/network-request-failed': 'Network error. Please check your internet connection.',
  'permission-denied': 'Firestore rejected access. Check Security Rules and Cloud Firestore API status.',
  unavailable: 'Cloud Firestore is currently unavailable. Please try again shortly.'
});

/**
 * Translate Firebase Auth/Firestore errors into friendly storefront messages.
 * @param {unknown} errorOrCode
 * @param {string} [fallback]
 * @returns {string}
 */
export function mapAuthErrorMessage(errorOrCode, fallback = 'Authentication request failed.') {
  const code =
    typeof errorOrCode === 'string'
      ? errorOrCode
      : errorOrCode && typeof errorOrCode === 'object' && 'code' in errorOrCode
        ? String(errorOrCode.code || '')
        : '';

  if (code && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
  }
  const message =
    errorOrCode && typeof errorOrCode === 'object' && 'message' in errorOrCode
      ? String(errorOrCode.message || '')
      : '';
  if (/firestore\.googleapis\.com|has not been used in project/i.test(message)) {
    return 'Cloud Firestore API is not enabled yet for this Firebase project.';
  }
  return fallback;
}

/**
 * Return true when Firebase Auth is configured and initialized.
 * @returns {boolean}
 */
export function isFirebaseAuthReady() {
  const { initialized, auth } = getFirebaseInstances();
  return Boolean(initialized && auth);
}

/**
 * Build a sanitized display-only user summary (never includes passwords or tokens).
 * @param {import('firebase/auth').User} user
 * @param {object|null} [profile]
 * @returns {{ uid: string, name: string, email: string, mobile: string } | null}
 */
export function buildSafeUserDisplaySummary(user, profile = null) {
  if (!user || !user.uid || !user.email) return null;
  const email = String((profile && profile.email) || user.email).trim().toLowerCase();
  const fallbackName = email.split('@')[0] || 'Customer';
  const name = String((profile && profile.name) || user.displayName || fallbackName).trim();
  const mobile = String((profile && profile.mobile) || '').trim();
  return { uid: user.uid, name, email, mobile };
}

/**
 * Sync the sanitized active-user display summary for UI components (`account-menu`, `checkout`)
 * and purge any legacy `tantanoes_users` password store.
 * @param {import('firebase/auth').User|null} user
 * @param {object|null} [profile]
 */
export function syncSafeUserDisplayCache(user, profile = null) {
  if (typeof localStorage === 'undefined') return null;
  try {
    localStorage.removeItem(LEGACY_LOCAL_USERS_KEY);
    const summary = buildSafeUserDisplaySummary(user, profile);
    if (summary) {
      localStorage.setItem(DISPLAY_USER_KEY, JSON.stringify(summary));
    } else {
      localStorage.removeItem(DISPLAY_USER_KEY);
    }
    return summary;
  } catch {
    return null;
  }
}

/**
 * Clear the UI display summary cache without touching cart, wishlist, or orders.
 */
export function clearSafeUserDisplayCache() {
  syncSafeUserDisplayCache(null);
}

/**
 * Wait for Firebase Authentication to restore any persisted session from storage.
 * @returns {Promise<import('firebase/auth').User | null>}
 */
export async function waitForAuthReady() {
  const auth = requireFirebaseAuth();
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
    return auth.currentUser || null;
  }
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve(user || null);
    });
  });
}

/**
 * Register a new TANTANOES user with Firebase Email/Password and save `users/{uid}` in Firestore.
 * @param {{ name: string, email: string, mobile?: string, password: string, autoSignOutAfterCreate?: boolean }} params
 * @returns {Promise<{ uid: string, name: string, email: string, profile: object }>}
 */
export async function registerWithEmail({
  name,
  email,
  mobile = '',
  password,
  autoSignOutAfterCreate = true
}) {
  const auth = requireFirebaseAuth();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();

  const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
  if (cleanName) {
    await updateProfile(credential.user, { displayName: cleanName });
  }

  let profile;
  try {
    profile = await createUserProfile(credential.user.uid, {
      uid: credential.user.uid,
      name: cleanName,
      email: normalizedEmail,
      mobile
    });
  } catch (firestoreErr) {
    // Avoid leaving an orphaned Auth user without a Firestore profile on failed setup
    await credential.user.delete().catch(() => {});
    throw firestoreErr;
  }

  if (autoSignOutAfterCreate) {
    await signOut(auth);
    clearSafeUserDisplayCache();
  } else {
    syncSafeUserDisplayCache(credential.user, profile);
  }

  return {
    uid: credential.user.uid,
    name: cleanName,
    email: normalizedEmail,
    profile
  };
}

/**
 * Sign in an existing user with Firebase Email/Password persistence matching Remember Me
 * and hydrate their profile from Cloud Firestore (`users/{uid}`).
 * @param {{ email: string, password: string, remember?: boolean }} params
 * @returns {Promise<{ user: import('firebase/auth').User, profile: object|null }>}
 */
export async function signInWithEmail({ email, password, remember = false }) {
  const auth = requireFirebaseAuth();
  const persistence = remember ? browserLocalPersistence : browserSessionPersistence;
  await setPersistence(auth, persistence);

  const normalizedEmail = String(email || '').trim().toLowerCase();
  const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);

  const profile = await recordUserLoginTimestamp(credential.user.uid, {
    displayName: credential.user.displayName,
    email: normalizedEmail
  });

  syncSafeUserDisplayCache(credential.user, profile);
  return { user: credential.user, profile };
}

/**
 * Hydrate and sync the currently signed-in user's profile from Cloud Firestore.
 * @param {import('firebase/auth').User|null} [user]
 * @returns {Promise<{ user: import('firebase/auth').User, profile: object|null } | null>}
 */
export async function hydrateSignedInUserProfile(user = null) {
  const activeUser = user || getCurrentAuthUser();
  if (!activeUser) return null;

  let profile = null;
  try {
    profile = await getUserProfile(activeUser.uid);
    if (!profile) {
      profile = await recordUserLoginTimestamp(activeUser.uid, {
        displayName: activeUser.displayName,
        email: activeUser.email
      });
    }
  } catch {
    profile = null;
  }

  syncSafeUserDisplayCache(activeUser, profile);
  return { user: activeUser, profile };
}

/**
 * Sign out the currently authenticated Firebase Auth user cleanly.
 * Preserves cart, wishlist, and previously saved orders.
 * @returns {Promise<void>}
 */
export async function signOutFirebaseUser() {
  const auth = requireFirebaseAuth();
  await signOut(auth);
  clearSafeUserDisplayCache();
}

/**
 * Send a password reset email via Firebase Authentication.
 * @param {string} email
 * @returns {Promise<void>}
 */
export async function requestPasswordReset(email) {
  const auth = requireFirebaseAuth();
  await sendPasswordResetEmail(auth, String(email || '').trim().toLowerCase());
}

/**
 * Subscribe to Firebase Auth state transitions.
 * @param {(user: import('firebase/auth').User | null) => void} callback
 * @returns {() => void} Unsubscribe handler
 */
export function subscribeToAuthState(callback) {
  if (!isFirebaseAuthReady()) {
    return () => {};
  }
  const auth = requireFirebaseAuth();
  return onAuthStateChanged(auth, callback);
}

/**
 * Return the active Firebase Auth user, or null if not initialized/signed out.
 * @returns {import('firebase/auth').User | null}
 */
export function getCurrentAuthUser() {
  const { initialized, auth } = getFirebaseInstances();
  if (!initialized || !auth) return null;
  return auth.currentUser || null;
}

export const authSdkHandles = Object.freeze({
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence
});
