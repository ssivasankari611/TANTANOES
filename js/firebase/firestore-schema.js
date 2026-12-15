/**
 * TANTANOES — Scalable Cloud Firestore Schema & Payload Builders
 *
 * Defines top-level collections, document ID conventions, fields, relationships,
 * and serialization helpers matching the existing TANTANOES storefront structures.
 *
 * NOTE: Schema definitions only — does NOT populate fake users or fake orders.
 */

export const COLLECTIONS = Object.freeze({
  USERS: 'users',
  PRODUCTS: 'products',
  CARTS: 'carts',
  WISHLISTS: 'wishlists',
  ORDERS: 'orders',
  ADMIN_ROLES: 'roles'
});

/**
 * Structured Firestore data model blueprint for TANTANOES.
 */
export const FIRESTORE_SCHEMA = Object.freeze({
  [COLLECTIONS.USERS]: {
    documentId: 'uid (Firebase Auth UID)',
    description: 'Customer account profile and default delivery details (no passwords stored in Firestore).',
    fields: {
      uid: 'string — matches Firebase Auth request.auth.uid',
      name: 'string — full display name',
      email: 'string — lowercased account email',
      mobile: 'string — normalized Indian mobile (+91XXXXXXXXXX)',
      role: "string — informational display role ('customer' | 'admin'); authorization relies on roles/{uid}",
      defaultAddress: 'object | null — { houseFlat, streetArea, landmark, city, state, pinCode }',
      preferences: 'object — { newsletterSubscribed: boolean, currency: "INR" }',
      createdAt: 'timestamp — serverTimestamp()',
      updatedAt: 'timestamp — serverTimestamp()',
      lastLoginAt: 'timestamp — serverTimestamp()'
    },
    relationships: [
      '1:1 with Firebase Auth user (uid)',
      '1:1 with carts/{uid}',
      '1:1 with wishlists/{uid}',
      '1:N subcollection users/{uid}/orders/{orderId}',
      '0..1 with roles/{uid} for admin access control'
    ]
  },

  [COLLECTIONS.PRODUCTS]: {
    documentId: 'productId (e.g., "tn-01" .. "tn-20")',
    description: 'Storefront catalogue items with INR pricing, variants, images, and inventory availability.',
    fields: {
      id: 'string — stable SKU / slug matching document ID',
      name: 'string — product title',
      category: 'string — category slug ("mens" | "womens" | "footwear" | "accessories" | "beauty")',
      categoryLabel: 'string — human-readable category label',
      craft: 'string — fabric / material highlight',
      price: 'number — current selling price in INR (integer)',
      originalPrice: 'number — MRP / original price in INR',
      discount: 'number — discount percentage',
      badge: 'string — merchandising badge',
      trending: 'boolean — featured in trending section',
      arrivalOrder: 'number — sorting index for Newest Arrivals',
      sizes: 'string[] — available sizes (e.g., ["S", "M", "L", "XL"] or ["Free Size"])',
      color: 'string — default colour name',
      colorHex: 'string — default swatch hex',
      colors: 'Array<{ name: string, hex: string }> — selectable swatches',
      image: 'string — relative asset path or Cloud Storage URL',
      description: 'string — product narrative',
      stockCount: 'number — available inventory count',
      isActive: 'boolean — visible in catalogue',
      currency: 'string — "INR"',
      createdAt: 'timestamp — serverTimestamp()',
      updatedAt: 'timestamp — serverTimestamp()'
    },
    relationships: [
      'Referenced by productId inside carts/{uid}.items[]',
      'Referenced by productId inside wishlists/{uid}.items[]',
      'Snapshotted inside users/{uid}/orders/{orderId}.items[] at purchase time'
    ]
  },

  [COLLECTIONS.CARTS]: {
    documentId: 'uid (Firebase Auth UID)',
    description: 'Per-user persistent shopping bag keyed by Auth UID for atomic updates and strict ownership rules.',
    fields: {
      userId: 'string — owner Firebase Auth UID',
      items: 'Array<{ productId, name, image, category, categoryLabel, size, color, unitPrice, originalPrice, qty, addedAt }>',
      promoCode: 'string | null — applied promo code (e.g., "LILAC15")',
      currency: 'string — "INR"',
      updatedAt: 'timestamp — serverTimestamp()'
    },
    relationships: [
      'Belongs 1:1 to users/{uid}',
      'Each item references products/{productId}'
    ]
  },

  [COLLECTIONS.WISHLISTS]: {
    documentId: 'uid (Firebase Auth UID)',
    description: 'Per-user saved wishlist items with preferred size/colour selections.',
    fields: {
      userId: 'string — owner Firebase Auth UID',
      items: 'Array<{ productId, size, color, addedAt }>',
      updatedAt: 'timestamp — serverTimestamp()'
    },
    relationships: [
      'Belongs 1:1 to users/{uid}',
      'Each entry references products/{productId}'
    ]
  },

  [COLLECTIONS.ORDERS]: {
    collectionPath: 'users/{uid}/orders/{orderId}',
    documentId: 'orderId (subcollection under users/{uid}, e.g., "TN-YYYYMMDD-XXXXXX" or Firestore auto-ID)',
    description: 'User-scoped order records under users/{uid}/orders/{orderId} with address snapshot, demo payment choice, and totals.',
    fields: {
      orderId: 'string — unique order identifier matching subcollection document ID',
      userId: 'string — owner Firebase Auth UID matching parent users/{uid}',
      status: 'string — "Confirmed" | "Processing" | "Shipped" | "Delivered" | "Cancelled"',
      customerName: 'string — recipient full name',
      email: 'string — lowercased contact email',
      mobile: 'string — 10-digit Indian mobile number',
      address: 'object — { houseFlat, streetArea, landmark, city, state, pinCode }',
      paymentMethod: 'string — "cod" | "upi" | "card"',
      paymentLabel: 'string — display label ("Cash on Delivery (COD)" | "UPI" | "Credit/Debit Card")',
      paymentMode: 'string — "demo" (never store card numbers, CVV, or UPI PIN)',
      items: 'Array<{ productId, name, image, categoryLabel, size, color, unitPrice, originalPrice, qty, lineTotal }>',
      summary: 'object — { totalItems, subtotal, mrpSavings, promoCode, promoDiscount, deliveryCharge, isFreeDelivery, estimatedTax, finalTotal, currency }',
      createdAt: 'timestamp — serverTimestamp()',
      updatedAt: 'timestamp — serverTimestamp()'
    },
    relationships: [
      'Subcollection owned 1:1 by parent users/{uid}',
      'Order line items snapshot products/{productId} at checkout time'
    ]
  },

  [COLLECTIONS.ADMIN_ROLES]: {
    documentId: 'uid (Firebase Auth UID)',
    description: 'Dedicated RBAC lookup collection (or paired Custom Auth Claims) isolating admin permissions from user-editable profiles.',
    fields: {
      uid: 'string — Firebase Auth UID of authorized admin',
      email: 'string — administrator email for audit readability',
      role: 'string — "admin" | "catalog_manager"',
      permissions: 'string[] — e.g., ["products:write", "orders:read", "orders:update"]',
      isActive: 'boolean — toggles admin access without deleting audit record',
      createdAt: 'timestamp — serverTimestamp()',
      updatedAt: 'timestamp — serverTimestamp()'
    },
    relationships: [
      'References users/{uid}; enforced server-side via Security Rules using exists(/databases/$(database)/documents/roles/$(request.auth.uid))',
      'Never grant write access to roles/* from unauthenticated or non-admin frontend sessions'
    ]
  }
});

/**
 * Build a normalized user document payload for `users/{uid}`.
 * @param {object} input
 * @returns {object}
 */
export function buildUserProfileDocument(input) {
  const safe = input || {};
  return {
    uid: String(safe.uid || '').trim(),
    name: String(safe.name || '').trim(),
    email: String(safe.email || '').trim().toLowerCase(),
    mobile: String(safe.mobile || '').trim(),
    role: 'customer',
    defaultAddress: safe.defaultAddress || null,
    preferences: {
      newsletterSubscribed: Boolean(safe.newsletterSubscribed),
      currency: 'INR'
    }
  };
}

/**
 * Build a sanitized order document payload for `orders/{orderId}`.
 * Strips any sensitive payment fields so credentials are never persisted.
 * @param {object} input
 * @returns {object}
 */
export function buildOrderDocument(input) {
  const safe = input || {};
  const address = safe.address || {};
  const summary = safe.summary || {};
  const rawItems = Array.isArray(safe.items) ? safe.items : [];

  return {
    orderId: String(safe.orderId || '').trim(),
    userId: String(safe.userId || '').trim(),
    status: String(safe.status || 'Confirmed'),
    customerName: String(safe.customerName || '').trim(),
    email: String(safe.email || '').trim().toLowerCase(),
    mobile: String(safe.mobile || '').trim(),
    address: {
      houseFlat: String(address.houseFlat || '').trim(),
      streetArea: String(address.streetArea || '').trim(),
      landmark: String(address.landmark || '').trim(),
      city: String(address.city || '').trim(),
      state: String(address.state || '').trim(),
      pinCode: String(address.pinCode || '').trim()
    },
    paymentMethod: String(safe.paymentMethod || ''),
    paymentLabel: String(safe.paymentLabel || ''),
    paymentMode: 'demo',
    items: rawItems.map((item) => ({
      productId: String(item.productId || item.id || ''),
      name: String(item.name || ''),
      image: String(item.image || ''),
      categoryLabel: String(item.categoryLabel || ''),
      size: String(item.size || ''),
      color: String(item.color || ''),
      unitPrice: Number(item.unitPrice ?? item.price ?? 0),
      originalPrice: Number(item.originalPrice ?? 0),
      qty: Number(item.qty || 1),
      lineTotal: Number(item.lineTotal ?? Number(item.unitPrice ?? item.price ?? 0) * Number(item.qty || 1))
    })),
    summary: {
      totalItems: Number(summary.totalItems || 0),
      subtotal: Number(summary.subtotal || 0),
      mrpSavings: Number(summary.mrpSavings || 0),
      promoCode: summary.promoCode ? String(summary.promoCode) : null,
      promoDiscount: Number(summary.promoDiscount || 0),
      deliveryCharge: Number(summary.deliveryCharge || 0),
      isFreeDelivery: Boolean(summary.isFreeDelivery),
      estimatedTax: Number(summary.estimatedTax || 0),
      finalTotal: Number(summary.finalTotal || 0),
      currency: 'INR'
    }
  };
}
