/**
 * TANTANOES — Cloud Firestore Database Service Module
 *
 * Prepared modular data-access services for `users`, `products`, `carts`,
 * `wishlists`, `orders`, and `roles` (`admin_roles`).
 * Contains zero hardcoded/fake customer data or mock orders.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';

import { getFirebaseInstances, requireFirebaseAuth, requireFirestoreDb } from './firebase-init.js';
import {
  COLLECTIONS,
  buildOrderDocument,
  buildUserProfileDocument
} from './firestore-schema.js';

/**
 * Read a single document cleanly by collection and ID.
 * @param {string} collectionName
 * @param {string} docId
 * @returns {Promise<object|null>}
 */
async function readDocById(collectionName, docId) {
  const db = requireFirestoreDb();
  const snapshot = await getDoc(doc(db, collectionName, String(docId)));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

/**
 * Merge payload into a single document with server-managed `updatedAt`.
 * @param {string} collectionName
 * @param {string} docId
 * @param {object} payload
 * @param {{ isNew?: boolean }} [options]
 * @returns {Promise<void>}
 */
async function mergeDocById(collectionName, docId, payload, options = {}) {
  const db = requireFirestoreDb();
  const ref = doc(db, collectionName, String(docId));
  const timestamps = options.isNew
    ? { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
    : { updatedAt: serverTimestamp() };
  await setDoc(ref, { ...payload, ...timestamps }, { merge: true });
}

export function isFirestoreReady() {
  const { initialized, db } = getFirebaseInstances();
  return Boolean(initialized && db);
}

/* ------------------------------------------------------------------
   Users Collection (`users/{uid}`)
------------------------------------------------------------------ */
export function getUserProfile(uid) {
  if (!uid) return Promise.resolve(null);
  return readDocById(COLLECTIONS.USERS, uid);
}

export function getCurrentUserProfile() {
  const auth = requireFirebaseAuth();
  if (!auth.currentUser) return Promise.resolve(null);
  return getUserProfile(auth.currentUser.uid);
}

export async function createUserProfile(uid, profileData) {
  const db = requireFirestoreDb();
  const normalized = buildUserProfileDocument({ ...profileData, uid });
  const ref = doc(db, COLLECTIONS.USERS, String(uid));
  await setDoc(ref, {
    ...normalized,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp()
  });
  return { id: String(uid), ...normalized };
}

export function upsertUserProfile(uid, profileData, options = {}) {
  const normalized = buildUserProfileDocument({ ...profileData, uid });
  return mergeDocById(COLLECTIONS.USERS, uid, normalized, options);
}

export async function recordUserLoginTimestamp(uid, fallbackUser = {}) {
  const db = requireFirestoreDb();
  const ref = doc(db, COLLECTIONS.USERS, String(uid));
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await updateDoc(ref, { lastLoginAt: serverTimestamp(), updatedAt: serverTimestamp() });
    return { id: snap.id, ...snap.data() };
  }
  return createUserProfile(uid, {
    uid,
    name: fallbackUser.displayName || fallbackUser.name || (fallbackUser.email ? fallbackUser.email.split('@')[0] : 'Customer'),
    email: fallbackUser.email || '',
    mobile: fallbackUser.mobile || ''
  });
}

/* ------------------------------------------------------------------
   Products Collection (`products/{productId}`)
------------------------------------------------------------------ */
export async function fetchProducts() {
  const db = requireFirestoreDb();
  const q = query(
    collection(db, COLLECTIONS.PRODUCTS),
    where('isActive', '==', true),
    orderBy('arrivalOrder', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function fetchProductsByCategory(categorySlug) {
  const db = requireFirestoreDb();
  const q = query(
    collection(db, COLLECTIONS.PRODUCTS),
    where('isActive', '==', true),
    where('category', '==', String(categorySlug || ''))
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export function getProductById(productId) {
  return readDocById(COLLECTIONS.PRODUCTS, productId);
}

/* ------------------------------------------------------------------
   Carts Collection (`carts/{uid}`)
------------------------------------------------------------------ */
export function getUserCart(uid) {
  return readDocById(COLLECTIONS.CARTS, uid);
}

export function saveUserCart(uid, { items = [], promoCode = null } = {}) {
  return mergeDocById(COLLECTIONS.CARTS, uid, {
    userId: String(uid),
    items: Array.isArray(items) ? items : [],
    promoCode: promoCode ? String(promoCode) : null,
    currency: 'INR'
  });
}

export function clearUserCart(uid) {
  return saveUserCart(uid, { items: [], promoCode: null });
}

export function subscribeToUserCart(uid, onUpdate, onError) {
  const db = requireFirestoreDb();
  return onSnapshot(
    doc(db, COLLECTIONS.CARTS, String(uid)),
    (snap) => onUpdate(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    onError
  );
}

/* ------------------------------------------------------------------
   Wishlists Collection (`wishlists/{uid}`)
------------------------------------------------------------------ */
export function getUserWishlist(uid) {
  return readDocById(COLLECTIONS.WISHLISTS, uid);
}

export function saveUserWishlist(uid, items = []) {
  return mergeDocById(COLLECTIONS.WISHLISTS, uid, {
    userId: String(uid),
    items: Array.isArray(items) ? items : []
  });
}

export function subscribeToUserWishlist(uid, onUpdate, onError) {
  const db = requireFirestoreDb();
  return onSnapshot(
    doc(db, COLLECTIONS.WISHLISTS, String(uid)),
    (snap) => onUpdate(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    onError
  );
}

/* ------------------------------------------------------------------
   Orders Subcollection (`users/{uid}/orders/{orderId}`)
------------------------------------------------------------------ */
function getUserOrdersCollectionRef(db, uid) {
  if (!uid) {
    throw new Error('Authenticated user UID is required for order operations.');
  }
  return collection(db, COLLECTIONS.USERS, String(uid), COLLECTIONS.ORDERS);
}

export async function saveUserOrder(uid, orderInput) {
  const db = requireFirestoreDb();
  const ordersCol = getUserOrdersCollectionRef(db, uid);
  const rawOrderId = orderInput && orderInput.orderId ? String(orderInput.orderId).trim() : '';
  const orderRef = rawOrderId ? doc(ordersCol, rawOrderId) : doc(ordersCol);
  const payload = buildOrderDocument({
    ...orderInput,
    orderId: orderRef.id,
    userId: uid
  });

  await setDoc(orderRef, {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: orderRef.id, ...payload };
}

export async function createOrder(uid, orderInput) {
  const saved = await saveUserOrder(uid, orderInput);
  return saved.orderId;
}

export async function getUserOrders(uid) {
  const db = requireFirestoreDb();
  const q = query(
    getUserOrdersCollectionRef(db, uid),
    orderBy('createdAt', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function getUserOrderById(uid, orderId) {
  if (!uid || !orderId) return null;
  const db = requireFirestoreDb();
  const ref = doc(db, COLLECTIONS.USERS, String(uid), COLLECTIONS.ORDERS, String(orderId));
  const snapshot = await getDoc(ref);
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

/* ------------------------------------------------------------------
   Admin Roles Collection (`roles/{uid}`)
   Read-only verification helper; role grants happen server-side only.
------------------------------------------------------------------ */
export function getAdminRoleRecord(uid) {
  return readDocById(COLLECTIONS.ADMIN_ROLES, uid);
}

export async function isUserAdmin(uid) {
  if (!uid) return false;
  const roleDoc = await getAdminRoleRecord(uid);
  return Boolean(roleDoc && roleDoc.isActive === true && roleDoc.role === 'admin');
}

export const firestoreSdkHandles = Object.freeze({
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
});
