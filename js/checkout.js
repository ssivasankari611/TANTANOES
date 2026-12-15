/**
 * TANTANOES — Checkout & Order Placement Controller (Cloud Firestore Integrated)
 * Reuses active cart/wishlist/promo state and saves confirmed orders directly
 * under `users/{uid}/orders/{orderId}` in Cloud Firestore (not permanent LocalStorage).
 * Clears the shopping bag ONLY after Firestore persistence succeeds.
 */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    CART: 'tantanoes_cart',
    WISHLIST: 'tantanoes_wishlist',
    PROMO: 'tantanoes_promo',
    USER: 'tantanoes_user',
    LEGACY_ORDERS: 'tantanoes_orders',
    LEGACY_LAST_ORDER: 'tantanoes_last_order'
  };

  // Exact same pricing constants as js/cart.js
  const CHECKOUT_CONFIG = {
    MIN_QTY: 1,
    MAX_QTY: 10,
    FREE_DELIVERY_THRESHOLD: 999,
    DELIVERY_FEE: 49,
    TAX_RATE: 0,
    PROMO_CODES: {
      LILAC15: { rate: 0.15, label: '15% Festive Privilege' }
    }
  };

  const PAYMENT_LABELS = {
    cod: 'Cash on Delivery (COD)',
    upi: 'UPI',
    card: 'Credit/Debit Card'
  };

  const state = {
    cart: [],
    wishlist: [],
    promoCode: null,
    paymentMethod: '',
    isPlacingOrder: false,
    activeOrderId: null,
    ordersCache: [],
    ordersLoaded: false
  };

  /* ------------------------------------------------------------------
     LocalStorage & Formatting Helpers
  ------------------------------------------------------------------ */
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function removeStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage errors gracefully
    }
  }

  function formatINR(amount) {
    return '₹' + Math.round(Number(amount)).toLocaleString('en-IN');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getProductById(id) {
    return typeof TANTANOES_PRODUCTS !== 'undefined'
      ? TANTANOES_PRODUCTS.find((item) => item.id === id)
      : null;
  }

  function clampQuantity(rawQty) {
    const num = Math.floor(Number(rawQty));
    if (!Number.isFinite(num) || num < CHECKOUT_CONFIG.MIN_QTY) return CHECKOUT_CONFIG.MIN_QTY;
    if (num > CHECKOUT_CONFIG.MAX_QTY) return CHECKOUT_CONFIG.MAX_QTY;
    return num;
  }

  function resolveOrderDate(value) {
    if (!value) return new Date();
    if (typeof value.toDate === 'function') return value.toDate();
    if (typeof value === 'object' && typeof value.seconds === 'number') {
      return new Date(value.seconds * 1000);
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  function formatOrderDate(rawValue) {
    try {
      const date = resolveOrderDate(rawValue);
      return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return String(rawValue || '—');
    }
  }

  /* ------------------------------------------------------------------
     DOM References
  ------------------------------------------------------------------ */
  const els = {
    cartCountBadge: document.getElementById('cartCountBadge'),
    wishlistCountBadge: document.getElementById('wishlistCountBadge'),
    accountIndicator: document.getElementById('accountIndicator'),
    checkoutPageHead: document.getElementById('checkoutPageHead'),
    checkoutPageDesc: document.getElementById('checkoutPageDesc'),
    backToBagBtn: document.getElementById('backToBagBtn'),
    emptyCheckoutState: document.getElementById('emptyCheckoutState'),
    savedOrdersBox: document.getElementById('savedOrdersBox'),
    savedOrdersList: document.getElementById('savedOrdersList'),
    checkoutWorkspace: document.getElementById('checkoutWorkspace'),
    checkoutForm: document.getElementById('checkoutForm'),
    checkoutFormError: document.getElementById('checkoutFormError'),
    fullName: document.getElementById('fullName'),
    mobileNumber: document.getElementById('mobileNumber'),
    emailAddress: document.getElementById('emailAddress'),
    houseFlat: document.getElementById('houseFlat'),
    streetArea: document.getElementById('streetArea'),
    landmark: document.getElementById('landmark'),
    city: document.getElementById('city'),
    stateSelect: document.getElementById('state'),
    pinCode: document.getElementById('pinCode'),
    checkoutItemsList: document.getElementById('checkoutItemsList'),
    checkoutItemCount: document.getElementById('checkoutItemCount'),
    checkoutSubtotal: document.getElementById('checkoutSubtotal'),
    checkoutMrpRow: document.getElementById('checkoutMrpRow'),
    checkoutMrpSavings: document.getElementById('checkoutMrpSavings'),
    checkoutPromoTag: document.getElementById('checkoutPromoTag'),
    checkoutDiscount: document.getElementById('checkoutDiscount'),
    checkoutDelivery: document.getElementById('checkoutDelivery'),
    checkoutTax: document.getElementById('checkoutTax'),
    checkoutTotal: document.getElementById('checkoutTotal'),
    placeOrderBtn: document.getElementById('placeOrderBtn'),
    orderConfirmationSection: document.getElementById('orderConfirmationSection'),
    confirmOrderId: document.getElementById('confirmOrderId'),
    confirmOrderDate: document.getElementById('confirmOrderDate'),
    confirmPaymentMethod: document.getElementById('confirmPaymentMethod'),
    confirmTotalAmount: document.getElementById('confirmTotalAmount'),
    confirmAddressSummary: document.getElementById('confirmAddressSummary'),
    confirmItemsList: document.getElementById('confirmItemsList'),
    confirmTotalsList: document.getElementById('confirmTotalsList'),
    mobileMenuBtn: document.getElementById('checkoutMobileMenuBtn'),
    mobileNavDrawer: document.getElementById('checkoutMobileNavDrawer'),
    mobileNavClose: document.getElementById('checkoutMobileNavClose'),
    toastContainer: document.getElementById('toastContainer')
  };

  /* ------------------------------------------------------------------
     State Sync & Calculations (Matches js/cart.js 1:1)
  ------------------------------------------------------------------ */
  function loadStateFromStorage() {
    const rawCart = readStorage(STORAGE_KEYS.CART, []);
    const merged = [];

    if (Array.isArray(rawCart)) {
      rawCart.forEach((entry) => {
        if (!entry || !entry.id) return;
        const product = getProductById(entry.id);
        if (!product) return;

        const size = entry.size || product.sizes[0] || 'One Size';
        const color = entry.color || product.color;
        const qty = clampQuantity(entry.qty);

        const existing = merged.find(
          (item) => item.id === product.id && item.size === size && item.color === color
        );
        if (existing) {
          existing.qty = clampQuantity(existing.qty + qty);
        } else {
          merged.push({ id: product.id, size, color, qty });
        }
      });
    }

    state.cart = merged;

    const rawWishlist = readStorage(STORAGE_KEYS.WISHLIST, []);
    state.wishlist = Array.isArray(rawWishlist) ? rawWishlist : [];

    const savedPromo = readStorage(STORAGE_KEYS.PROMO, null);
    state.promoCode =
      savedPromo && CHECKOUT_CONFIG.PROMO_CODES[savedPromo] ? savedPromo : null;
  }

  function calculateOrderSummary() {
    let subtotal = 0;
    let mrpSavings = 0;
    let totalItems = 0;
    const itemSnapshots = [];

    state.cart.forEach((entry) => {
      const product = getProductById(entry.id);
      if (!product) return;

      const lineTotal = product.price * entry.qty;
      const mrp = Math.max(product.originalPrice || product.price, product.price);
      subtotal += lineTotal;
      mrpSavings += (mrp - product.price) * entry.qty;
      totalItems += entry.qty;

      itemSnapshots.push({
        id: product.id,
        productId: product.id,
        name: product.name,
        categoryLabel: product.categoryLabel,
        image: product.image,
        size: entry.size,
        color: entry.color,
        qty: entry.qty,
        unitPrice: product.price,
        originalPrice: mrp,
        lineTotal
      });
    });

    let promoDiscount = 0;
    if (state.promoCode && CHECKOUT_CONFIG.PROMO_CODES[state.promoCode] && subtotal > 0) {
      const rate = CHECKOUT_CONFIG.PROMO_CODES[state.promoCode].rate;
      promoDiscount = Math.min(subtotal, Math.round(subtotal * rate));
    }

    const discountedSubtotal = Math.max(0, subtotal - promoDiscount);
    const isFreeDelivery = discountedSubtotal > CHECKOUT_CONFIG.FREE_DELIVERY_THRESHOLD;
    const deliveryCharge =
      totalItems === 0 ? 0 : isFreeDelivery ? 0 : CHECKOUT_CONFIG.DELIVERY_FEE;
    const estimatedTax = Math.round(discountedSubtotal * CHECKOUT_CONFIG.TAX_RATE);
    const finalTotal = discountedSubtotal + deliveryCharge + estimatedTax;

    return {
      totalItems,
      subtotal,
      mrpSavings,
      promoCode: state.promoCode,
      promoDiscount,
      discountedSubtotal,
      deliveryCharge,
      isFreeDelivery,
      estimatedTax,
      finalTotal,
      items: itemSnapshots
    };
  }

  function getSavedOrders() {
    return Array.isArray(state.ordersCache) ? state.ordersCache : [];
  }

  function findOrderById(orderId) {
    if (!orderId) return null;
    return getSavedOrders().find((o) => o && o.orderId === orderId) || null;
  }

  async function resolveAuthenticatedFirebaseUser() {
    const fb = typeof window !== 'undefined' ? window.TantanoesFirebase : null;
    if (!fb || !fb.services || !fb.services.auth) return null;
    const current = fb.services.auth.getCurrentAuthUser();
    if (current) return current;
    if (typeof fb.services.auth.waitForAuthReady === 'function') {
      try {
        return await fb.services.auth.waitForAuthReady();
      } catch {
        return null;
      }
    }
    return null;
  }

  async function loadUserOrdersFromFirestore() {
    removeStorage(STORAGE_KEYS.LEGACY_ORDERS);
    removeStorage(STORAGE_KEYS.LEGACY_LAST_ORDER);

    const fb = typeof window !== 'undefined' ? window.TantanoesFirebase : null;
    if (!fb || !fb.services || !fb.services.firestore || !fb.services.firestore.isFirestoreReady()) {
      return [];
    }

    const user = await resolveAuthenticatedFirebaseUser();
    if (!user || !user.uid) return [];

    try {
      const remoteOrders = await fb.services.firestore.getUserOrders(user.uid);
      state.ordersCache = Array.isArray(remoteOrders)
        ? remoteOrders.map((o) => ({
            ...o,
            formattedDate: o.formattedDate || formatOrderDate(o.createdAt)
          }))
        : [];
      state.ordersLoaded = true;

      const hashId = readOrderIdFromHash();
      if (hashId && !findOrderById(hashId)) {
        const directOrder = await fb.services.firestore.getUserOrderById(user.uid, hashId);
        if (directOrder) {
          state.ordersCache.unshift({
            ...directOrder,
            formattedDate: directOrder.formattedDate || formatOrderDate(directOrder.createdAt)
          });
        }
      }
      renderPageView();
      return state.ordersCache;
    } catch {
      state.ordersLoaded = false;
      return [];
    }
  }

  function readOrderIdFromHash() {
    const hash = String((window.location && window.location.hash) || '');
    const match = hash.match(/order=([A-Za-z0-9-]+)/);
    return match ? match[1] : null;
  }

  function generateUniqueOrderId(existingOrders) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const existingSet = new Set(existingOrders.map((o) => o.orderId));

    for (let attempt = 0; attempt < 20; attempt += 1) {
      const suffix = Math.floor(100000 + Math.random() * 900000);
      const candidate = `TN-${y}${m}${d}-${suffix}`;
      if (!existingSet.has(candidate)) return candidate;
    }
    return `TN-${y}${m}${d}-${Date.now().toString().slice(-6)}`;
  }

  /* ------------------------------------------------------------------
     Prefill Logged-In User Contact
  ------------------------------------------------------------------ */
  function prefillLoggedInUser() {
    const user = readStorage(STORAGE_KEYS.USER, null);
    if (!user) return;
    if (els.fullName && !els.fullName.value && user.name) els.fullName.value = user.name;
    if (els.emailAddress && !els.emailAddress.value && user.email) els.emailAddress.value = user.email;
    if (els.mobileNumber && !els.mobileNumber.value && user.mobile) {
      els.mobileNumber.value = String(user.mobile).replace(/\D/g, '').slice(-10);
    }
  }

  /* ------------------------------------------------------------------
     Field & Payment Validation
  ------------------------------------------------------------------ */
  function setFieldError(fieldKey, inputEl, message) {
    const errEl = document.getElementById(`err-${fieldKey}`);
    if (errEl) {
      errEl.textContent = message || '';
    }
    if (inputEl) {
      if (message) {
        inputEl.setAttribute('aria-invalid', 'true');
        if (inputEl.classList) inputEl.classList.add('is-invalid');
      } else {
        inputEl.setAttribute('aria-invalid', 'false');
        if (inputEl.classList) inputEl.classList.remove('is-invalid');
      }
    }
  }

  function clearAllErrors() {
    const keys = [
      ['fullName', els.fullName],
      ['mobileNumber', els.mobileNumber],
      ['emailAddress', els.emailAddress],
      ['houseFlat', els.houseFlat],
      ['streetArea', els.streetArea],
      ['city', els.city],
      ['state', els.stateSelect],
      ['pinCode', els.pinCode],
      ['paymentMethod', null]
    ];
    keys.forEach(([key, el]) => setFieldError(key, el, ''));
    if (els.checkoutFormError) {
      els.checkoutFormError.textContent = '';
      els.checkoutFormError.hidden = true;
    }
  }

  function validateCheckoutForm() {
    clearAllErrors();

    const errors = [];
    const values = {
      fullName: (els.fullName ? els.fullName.value : '').trim(),
      mobileNumber: (els.mobileNumber ? els.mobileNumber.value : '').trim().replace(/\s+/g, ''),
      emailAddress: (els.emailAddress ? els.emailAddress.value : '').trim(),
      houseFlat: (els.houseFlat ? els.houseFlat.value : '').trim(),
      streetArea: (els.streetArea ? els.streetArea.value : '').trim(),
      landmark: (els.landmark ? els.landmark.value : '').trim(),
      city: (els.city ? els.city.value : '').trim(),
      state: (els.stateSelect ? els.stateSelect.value : '').trim(),
      pinCode: (els.pinCode ? els.pinCode.value : '').trim().replace(/\s+/g, '')
    };

    if (!values.fullName || values.fullName.length < 2) {
      const msg = 'Please enter your full name (at least 2 characters).';
      setFieldError('fullName', els.fullName, msg);
      errors.push(msg);
    }

    if (!/^[6-9]\d{9}$/.test(values.mobileNumber)) {
      const msg = 'Enter a valid 10-digit Indian mobile number starting with 6–9.';
      setFieldError('mobileNumber', els.mobileNumber, msg);
      errors.push(msg);
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.emailAddress)) {
      const msg = 'Please enter a valid email address.';
      setFieldError('emailAddress', els.emailAddress, msg);
      errors.push(msg);
    }

    if (!values.houseFlat || values.houseFlat.length < 2) {
      const msg = 'Please enter your house or flat number.';
      setFieldError('houseFlat', els.houseFlat, msg);
      errors.push(msg);
    }

    if (!values.streetArea || values.streetArea.length < 3) {
      const msg = 'Please enter your street and area.';
      setFieldError('streetArea', els.streetArea, msg);
      errors.push(msg);
    }

    if (!values.city || values.city.length < 2) {
      const msg = 'Please enter your city.';
      setFieldError('city', els.city, msg);
      errors.push(msg);
    }

    if (!values.state) {
      const msg = 'Please select your state or union territory.';
      setFieldError('state', els.stateSelect, msg);
      errors.push(msg);
    }

    if (!/^[1-9]\d{5}$/.test(values.pinCode)) {
      const msg = 'Enter a valid 6-digit Indian PIN code.';
      setFieldError('pinCode', els.pinCode, msg);
      errors.push(msg);
    }

    if (!state.paymentMethod || !PAYMENT_LABELS[state.paymentMethod]) {
      const msg = 'Please select a payment method (Cash on Delivery, UPI, or Credit/Debit Card).';
      setFieldError('paymentMethod', null, msg);
      errors.push(msg);
    }

    if (errors.length > 0 && els.checkoutFormError) {
      els.checkoutFormError.textContent = `Please fix ${errors.length} highlighted ${
        errors.length === 1 ? 'issue' : 'issues'
      } before placing your order.`;
      els.checkoutFormError.hidden = false;
    }

    return {
      isValid: errors.length === 0,
      errors,
      values
    };
  }

  /* ------------------------------------------------------------------
     Rendering
  ------------------------------------------------------------------ */
  function syncNavBadges() {
    const cartCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
    if (els.cartCountBadge) {
      els.cartCountBadge.textContent = cartCount;
      els.cartCountBadge.classList.toggle('is-empty', cartCount === 0);
    }
    if (els.wishlistCountBadge) {
      els.wishlistCountBadge.textContent = state.wishlist.length;
      els.wishlistCountBadge.classList.toggle('is-empty', state.wishlist.length === 0);
    }
    const user = readStorage(STORAGE_KEYS.USER, null);
    if (els.accountIndicator) {
      if (user && user.name) {
        els.accountIndicator.title = `Signed in as ${user.name}`;
        els.accountIndicator.classList.add('is-signed-in');
      } else {
        els.accountIndicator.title = 'Sign In / Account';
        els.accountIndicator.classList.remove('is-signed-in');
      }
    }
  }

  function renderPaymentSelectionUI() {
    const cards = document.querySelectorAll('[data-payment-card]');
    cards.forEach((card) => {
      const method = card.dataset ? card.dataset.paymentCard : card.getAttribute('data-payment-card');
      const isActive = method === state.paymentMethod;
      if (card.classList) card.classList.toggle('is-selected', isActive);
      const panel = document.getElementById(`panel-${method}`);
      if (panel) panel.hidden = !isActive;
    });
  }

  function renderCheckoutSummary(summary) {
    if (els.checkoutItemCount) els.checkoutItemCount.textContent = String(summary.totalItems);
    if (els.checkoutSubtotal) els.checkoutSubtotal.textContent = formatINR(summary.subtotal);

    if (els.checkoutMrpRow && els.checkoutMrpSavings) {
      els.checkoutMrpRow.hidden = summary.mrpSavings <= 0;
      els.checkoutMrpSavings.textContent = `${formatINR(summary.mrpSavings)} saved`;
    }

    if (els.checkoutPromoTag) {
      els.checkoutPromoTag.textContent = summary.promoCode || '';
      els.checkoutPromoTag.hidden = !summary.promoCode;
    }

    if (els.checkoutDiscount) {
      els.checkoutDiscount.textContent =
        summary.promoDiscount > 0 ? `− ${formatINR(summary.promoDiscount)}` : '− ₹0';
      els.checkoutDiscount.classList.toggle('is-discount-active', summary.promoDiscount > 0);
    }

    if (els.checkoutDelivery) {
      if (summary.totalItems === 0) {
        els.checkoutDelivery.textContent = formatINR(0);
        els.checkoutDelivery.classList.remove('is-free-delivery');
      } else if (summary.isFreeDelivery) {
        els.checkoutDelivery.textContent = 'FREE';
        els.checkoutDelivery.classList.add('is-free-delivery');
      } else {
        els.checkoutDelivery.textContent = formatINR(summary.deliveryCharge);
        els.checkoutDelivery.classList.remove('is-free-delivery');
      }
    }

    if (els.checkoutTax) {
      els.checkoutTax.textContent =
        CHECKOUT_CONFIG.TAX_RATE > 0
          ? formatINR(summary.estimatedTax)
          : `Included (${formatINR(0)})`;
    }

    if (els.checkoutTotal) {
      els.checkoutTotal.textContent = formatINR(summary.finalTotal);
    }

    if (els.placeOrderBtn) {
      els.placeOrderBtn.textContent = `Place Order · ${formatINR(summary.finalTotal)}`;
    }

    if (els.checkoutItemsList) {
      els.checkoutItemsList.innerHTML = summary.items
        .map(
          (item) => `
        <div class="checkout-mini-item">
          <img src="${item.image}" alt="${escapeHtml(item.name)}" loading="lazy" />
          <div class="checkout-mini-meta">
            <strong>${escapeHtml(item.name)}</strong>
            <span>${escapeHtml(item.size)} · ${escapeHtml(item.color)}</span>
            <span>Qty: ${item.qty} × ${formatINR(item.unitPrice)}</span>
          </div>
          <strong class="checkout-mini-price">${formatINR(item.lineTotal)}</strong>
        </div>
      `
        )
        .join('');
    }
  }

  function renderSavedOrdersPreview() {
    if (!els.savedOrdersBox || !els.savedOrdersList) return;
    const orders = getSavedOrders();
    if (orders.length === 0) {
      els.savedOrdersBox.hidden = true;
      els.savedOrdersList.innerHTML = '';
      return;
    }

    els.savedOrdersBox.hidden = false;
    els.savedOrdersList.innerHTML = orders
      .slice(0, 3)
      .map(
        (order) => `
      <div class="saved-order-pill">
        <div>
          <strong>${escapeHtml(order.orderId)}</strong>
          <span>${escapeHtml(order.formattedDate || '')} · ${formatINR(order.summary.finalTotal)}</span>
        </div>
        <button type="button" class="btn btn-outline saved-order-view-btn" data-view-order="${escapeHtml(order.orderId)}">
          View Receipt
        </button>
      </div>
    `
      )
      .join('');
  }

  function renderOrderConfirmation(order) {
    if (!order || !els.orderConfirmationSection) return;
    state.activeOrderId = order.orderId;

    if (els.checkoutPageHead) els.checkoutPageHead.hidden = true;
    if (els.emptyCheckoutState) els.emptyCheckoutState.hidden = true;
    if (els.checkoutWorkspace) els.checkoutWorkspace.hidden = true;
    if (els.backToBagBtn) els.backToBagBtn.hidden = true;
    els.orderConfirmationSection.hidden = false;

    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    if (els.confirmOrderId) els.confirmOrderId.textContent = order.orderId;
    if (els.confirmOrderDate) {
      els.confirmOrderDate.textContent = order.formattedDate || formatOrderDate(order.createdAt);
    }
    if (els.confirmPaymentMethod) {
      els.confirmPaymentMethod.textContent = order.paymentLabel;
    }
    if (els.confirmTotalAmount) {
      els.confirmTotalAmount.textContent = formatINR(order.summary.finalTotal);
    }

    if (els.confirmAddressSummary) {
      const a = order.address;
      const landmarkLine = a.landmark ? `Near ${escapeHtml(a.landmark)}<br />` : '';
      els.confirmAddressSummary.innerHTML = `
        <p>
          <strong>${escapeHtml(order.customerName)}</strong><br />
          ${escapeHtml(a.houseFlat)}, ${escapeHtml(a.streetArea)}<br />
          ${landmarkLine}${escapeHtml(a.city)}, ${escapeHtml(a.state)} — ${escapeHtml(a.pinCode)}<br />
          Mobile: +91 ${escapeHtml(order.mobile)} · Email: ${escapeHtml(order.email)}
        </p>
      `;
    }

    if (els.confirmItemsList) {
      els.confirmItemsList.innerHTML = order.items
        .map(
          (item) => `
        <div class="checkout-mini-item">
          <img src="${item.image}" alt="${escapeHtml(item.name)}" loading="lazy" />
          <div class="checkout-mini-meta">
            <strong>${escapeHtml(item.name)}</strong>
            <span>${escapeHtml(item.size)} · ${escapeHtml(item.color)}</span>
            <span>Qty: ${item.qty} × ${formatINR(item.unitPrice)}</span>
          </div>
          <strong class="checkout-mini-price">${formatINR(item.lineTotal)}</strong>
        </div>
      `
        )
        .join('');
    }

    if (els.confirmTotalsList) {
      const s = order.summary;
      const promoLine =
        s.promoDiscount > 0
          ? `<div class="summary-row"><dt>Promo Discount (${escapeHtml(s.promoCode || '')})</dt><dd>− ${formatINR(s.promoDiscount)}</dd></div>`
          : '';
      const deliveryLabel = s.isFreeDelivery ? 'FREE' : formatINR(s.deliveryCharge);
      els.confirmTotalsList.innerHTML = `
        <div class="summary-row"><dt>Subtotal</dt><dd>${formatINR(s.subtotal)}</dd></div>
        ${promoLine}
        <div class="summary-row"><dt>Delivery Charges</dt><dd>${deliveryLabel}</dd></div>
        <div class="summary-row"><dt>Estimated Tax (GST)</dt><dd>Included (${formatINR(s.estimatedTax)})</dd></div>
        <div class="summary-total-row"><span>Final Payable Amount</span><strong>${formatINR(s.finalTotal)}</strong></div>
      `;
    }
  }

  function renderPageView() {
    syncNavBadges();

    // Restore order confirmation view if viewing a confirmed order via hash or active session
    const hashOrderId = readOrderIdFromHash();
    const targetOrderId = state.activeOrderId || hashOrderId;
    const restoredOrder = findOrderById(targetOrderId);

    if (restoredOrder && state.cart.length === 0) {
      renderOrderConfirmation(restoredOrder);
      return;
    }

    if (els.checkoutPageHead) els.checkoutPageHead.hidden = false;
    if (els.orderConfirmationSection) els.orderConfirmationSection.hidden = true;
    if (els.backToBagBtn) els.backToBagBtn.hidden = false;

    const isEmpty = state.cart.length === 0;
    if (els.emptyCheckoutState) els.emptyCheckoutState.hidden = !isEmpty;
    if (els.checkoutWorkspace) els.checkoutWorkspace.hidden = isEmpty;

    if (isEmpty) {
      if (els.checkoutPageDesc) {
        els.checkoutPageDesc.textContent = 'Add items to your shopping bag before completing checkout.';
      }
      renderSavedOrdersPreview();
      return;
    }

    const summary = calculateOrderSummary();
    if (els.checkoutPageDesc) {
      els.checkoutPageDesc.textContent = `Review ${summary.totalItems} ${
        summary.totalItems === 1 ? 'item' : 'items'
      }, enter your delivery address, and select a payment method to place your order.`;
    }
    renderCheckoutSummary(summary);
    renderPaymentSelectionUI();
  }

  /* ------------------------------------------------------------------
     Order Placement (Saves to Firestore `users/{uid}/orders/{orderId}`)
  ------------------------------------------------------------------ */
  async function placeOrder() {
    if (state.isPlacingOrder) return null;

    if (els.checkoutFormError) {
      els.checkoutFormError.hidden = true;
      els.checkoutFormError.textContent = '';
    }

    // 1. Always re-verify cart contains products
    loadStateFromStorage();
    if (state.cart.length === 0) {
      renderPageView();
      if (els.checkoutFormError) {
        els.checkoutFormError.textContent = 'Cannot place order: your shopping bag is empty.';
        els.checkoutFormError.hidden = false;
      }
      showToast('Your shopping bag is empty. Add items before checkout.');
      return null;
    }

    // 2. Validate delivery details and payment selection
    const result = validateCheckoutForm();
    if (!result.isValid) {
      showToast(result.errors[0]);
      return null;
    }

    // 3. Verify authenticated user & Firestore availability before mutating cart
    const fb = typeof window !== 'undefined' ? window.TantanoesFirebase : null;
    const authUser = await resolveAuthenticatedFirebaseUser();
    if (!authUser || !authUser.uid) {
      if (els.checkoutFormError) {
        els.checkoutFormError.textContent = 'Please sign in to your account before placing an order.';
        els.checkoutFormError.hidden = false;
      }
      showToast('Session required. Redirecting to sign in...');
      return null;
    }

    if (!fb || !fb.services || !fb.services.firestore || !fb.services.firestore.isFirestoreReady()) {
      if (els.checkoutFormError) {
        els.checkoutFormError.textContent =
          'Cloud Firestore service is unavailable right now. Your shopping bag is safe — please try again.';
        els.checkoutFormError.hidden = false;
      }
      showToast('Unable to connect to order service. Please try again.');
      return null;
    }

    state.isPlacingOrder = true;
    if (els.placeOrderBtn) {
      els.placeOrderBtn.disabled = true;
      els.placeOrderBtn.textContent = 'Saving Order...';
    }

    try {
      // 4. Build order summary using exact cart pricing rules
      const summary = calculateOrderSummary();
      const existingOrders = getSavedOrders();
      const orderId = generateUniqueOrderId(existingOrders);
      const localPlacedIso = new Date().toISOString();
      const method = state.paymentMethod;

      const orderPayload = {
        orderId,
        userId: authUser.uid,
        status: 'Confirmed',
        customerName: result.values.fullName,
        mobile: result.values.mobileNumber,
        email: result.values.emailAddress,
        address: {
          houseFlat: result.values.houseFlat,
          streetArea: result.values.streetArea,
          landmark: result.values.landmark,
          city: result.values.city,
          state: result.values.state,
          pinCode: result.values.pinCode
        },
        paymentMethod: method,
        paymentLabel: PAYMENT_LABELS[method],
        paymentMode: 'demo',
        items: summary.items,
        summary: {
          totalItems: summary.totalItems,
          subtotal: summary.subtotal,
          mrpSavings: summary.mrpSavings,
          promoCode: summary.promoCode,
          promoDiscount: summary.promoDiscount,
          deliveryCharge: summary.deliveryCharge,
          isFreeDelivery: summary.isFreeDelivery,
          estimatedTax: summary.estimatedTax,
          finalTotal: summary.finalTotal,
          currency: 'INR'
        }
      };

      // 5. Persist order to Cloud Firestore `users/{uid}/orders/{orderId}` FIRST
      const savedOrder = await fb.services.firestore.saveUserOrder(authUser.uid, orderPayload);
      const displayOrder = {
        ...savedOrder,
        createdAt: localPlacedIso,
        formattedDate: formatOrderDate(localPlacedIso)
      };

      state.ordersCache = [
        displayOrder,
        ...existingOrders.filter((o) => o && o.orderId !== displayOrder.orderId)
      ];
      state.ordersLoaded = true;

      // 6. Clear cart ONLY after Firestore persistence has succeeded
      state.cart = [];
      state.promoCode = null;
      writeStorage(STORAGE_KEYS.CART, []);
      removeStorage(STORAGE_KEYS.PROMO);

      // 7. Persist confirmation view across page refreshes via URL hash (loaded from Firestore)
      if (window.location) {
        window.location.hash = `order=${orderId}`;
      }

      syncNavBadges();
      renderOrderConfirmation(displayOrder);
      showToast(`Order ${orderId} saved cleanly!`);
      return displayOrder;
    } catch (err) {
      const errMsg =
        err && err.code === 'permission-denied'
          ? 'Permission denied while saving order to your account. Please sign in again.'
          : 'Unable to save your order to Cloud Firestore right now. Your shopping bag has not been cleared.';
      if (els.checkoutFormError) {
        els.checkoutFormError.textContent = errMsg;
        els.checkoutFormError.hidden = false;
      }
      showToast(errMsg);
      return null;
    } finally {
      state.isPlacingOrder = false;
      if (els.placeOrderBtn) {
        els.placeOrderBtn.disabled = false;
        const latestSummary = calculateOrderSummary();
        els.placeOrderBtn.textContent = `Place Order · ${formatINR(latestSummary.finalTotal)}`;
      }
    }
  }

  function showToast(message) {
    if (!els.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    els.toastContainer.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('is-visible'));
    setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  /* ------------------------------------------------------------------
     Event Wiring
  ------------------------------------------------------------------ */
  function bindEvents() {
    if (els.checkoutForm) {
      els.checkoutForm.addEventListener('submit', (e) => {
        e.preventDefault();
        placeOrder();
      });

      // Payment radio & state select change handling
      els.checkoutForm.addEventListener('change', (e) => {
        if (e.target && e.target.name === 'paymentMethod') {
          state.paymentMethod = e.target.value;
          setFieldError('paymentMethod', null, '');
          renderPaymentSelectionUI();
        } else if (e.target && e.target.id === 'state') {
          setFieldError('state', els.stateSelect, '');
        }
      });

      els.checkoutForm.addEventListener('input', (e) => {
        if (e.target && e.target.id) {
          setFieldError(e.target.id, e.target, '');
        }
      });
    }

    if (els.savedOrdersList) {
      els.savedOrdersList.addEventListener('click', (e) => {
        const btn = e.target.closest ? e.target.closest('[data-view-order]') : null;
        if (!btn) return;
        const order = findOrderById(btn.dataset.viewOrder);
        if (order) {
          if (window.location) window.location.hash = `order=${order.orderId}`;
          renderOrderConfirmation(order);
        }
      });
    }

    if (els.mobileMenuBtn && els.mobileNavDrawer) {
      els.mobileMenuBtn.addEventListener('click', () => {
        els.mobileNavDrawer.classList.add('is-open');
        els.mobileNavDrawer.setAttribute('aria-hidden', 'false');
        document.body.classList.add('no-scroll');
      });
    }

    if (els.mobileNavClose && els.mobileNavDrawer) {
      els.mobileNavClose.addEventListener('click', () => {
        els.mobileNavDrawer.classList.remove('is-open');
        els.mobileNavDrawer.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('no-scroll');
      });
    }

    if (els.mobileNavDrawer) {
      els.mobileNavDrawer.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          els.mobileNavDrawer.classList.remove('is-open');
          els.mobileNavDrawer.setAttribute('aria-hidden', 'true');
          document.body.classList.remove('no-scroll');
        });
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && els.mobileNavDrawer.classList.contains('is-open')) {
          els.mobileNavDrawer.classList.remove('is-open');
          els.mobileNavDrawer.setAttribute('aria-hidden', 'true');
          document.body.classList.remove('no-scroll');
        }
      });
    }

    window.addEventListener('storage', (e) => {
      if (
        e.key === STORAGE_KEYS.CART ||
        e.key === STORAGE_KEYS.WISHLIST ||
        e.key === STORAGE_KEYS.PROMO ||
        e.key === STORAGE_KEYS.USER
      ) {
        loadStateFromStorage();
        if (e.key === STORAGE_KEYS.USER) prefillLoggedInUser();
        renderPageView();
      }
    });

    window.addEventListener('pageshow', () => {
      loadStateFromStorage();
      prefillLoggedInUser();
      renderPageView();
      loadUserOrdersFromFirestore();
    });

    window.addEventListener('tantanoes:user-synced', () => {
      loadStateFromStorage();
      prefillLoggedInUser();
      loadUserOrdersFromFirestore();
    });

    window.addEventListener('tantanoes:firebase-ready', () => {
      loadUserOrdersFromFirestore();
    });

    window.addEventListener('hashchange', () => {
      const hashId = readOrderIdFromHash();
      state.activeOrderId = hashId;
      loadStateFromStorage();
      renderPageView();
      if (hashId && !findOrderById(hashId)) {
        loadUserOrdersFromFirestore();
      }
    });
  }

  /* ------------------------------------------------------------------
     Init
  ------------------------------------------------------------------ */
  function init() {
    loadStateFromStorage();
    prefillLoggedInUser();
    renderPageView();
    bindEvents();
    loadUserOrdersFromFirestore();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
