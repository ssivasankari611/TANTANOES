/**
 * TANTANOES — Order History Controller (Cloud Firestore `users/{uid}/orders`)
 *
 * Retrieves orders exclusively for the authenticated Firebase Auth UID,
 * categorizes them into Current Orders (Confirmed, Processing, Shipped) and
 * Previous Orders (Delivered, Cancelled), and handles loading, empty, and error states.
 */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    CART: 'tantanoes_cart',
    WISHLIST: 'tantanoes_wishlist',
    USER: 'tantanoes_user',
    LEGACY_ORDERS: 'tantanoes_orders',
    LEGACY_LAST_ORDER: 'tantanoes_last_order'
  };

  const VALID_STATUSES = ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  const PREVIOUS_STATUSES = new Set(['Delivered', 'Cancelled']);

  const state = {
    loading: true,
    error: null,
    orders: [],
    currentUser: null
  };

  /* ------------------------------------------------------------------
     Helpers
  ------------------------------------------------------------------ */
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function clearLegacyOrderCache() {
    try {
      localStorage.removeItem(STORAGE_KEYS.LEGACY_ORDERS);
      localStorage.removeItem(STORAGE_KEYS.LEGACY_LAST_ORDER);
    } catch {
      // Ignore storage errors gracefully
    }
  }

  function formatINR(amount) {
    return '₹' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolveOrderDate(value) {
    if (!value) return null;
    if (typeof value.toDate === 'function') return value.toDate();
    if (typeof value === 'object' && typeof value.seconds === 'number') {
      return new Date(value.seconds * 1000);
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function formatOrderDate(value) {
    const date = resolveOrderDate(value);
    if (!date) return 'Date recorded';
    try {
      return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return date.toISOString();
    }
  }

  function normalizeOrderStatus(rawStatus) {
    const candidate = String(rawStatus || '').trim();
    const matched = VALID_STATUSES.find((s) => s.toLowerCase() === candidate.toLowerCase());
    return matched || 'Confirmed';
  }

  function partitionOrders(orders) {
    const currentOrders = [];
    const previousOrders = [];

    (Array.isArray(orders) ? orders : []).forEach((order) => {
      if (!order) return;
      const status = normalizeOrderStatus(order.status);
      const normalized = { ...order, status };
      if (PREVIOUS_STATUSES.has(status)) {
        previousOrders.push(normalized);
      } else {
        currentOrders.push(normalized);
      }
    });

    return { currentOrders, previousOrders };
  }

  /* ------------------------------------------------------------------
     DOM References
  ------------------------------------------------------------------ */
  const els = {
    cartCountBadge: document.getElementById('cartCountBadge'),
    wishlistCountBadge: document.getElementById('wishlistCountBadge'),
    accountIndicator: document.getElementById('accountIndicator'),
    ordersAccountSubtitle: document.getElementById('ordersAccountSubtitle'),
    refreshOrdersBtn: document.getElementById('refreshOrdersBtn'),
    retryOrdersBtn: document.getElementById('retryOrdersBtn'),
    ordersOverviewStrip: document.getElementById('ordersOverviewStrip'),
    ordersTotalCount: document.getElementById('ordersTotalCount'),
    currentOrdersStatCount: document.getElementById('currentOrdersStatCount'),
    previousOrdersStatCount: document.getElementById('previousOrdersStatCount'),
    ordersLoadingState: document.getElementById('ordersLoadingState'),
    ordersErrorState: document.getElementById('ordersErrorState'),
    ordersErrorMessage: document.getElementById('ordersErrorMessage'),
    ordersEmptyState: document.getElementById('ordersEmptyState'),
    ordersContent: document.getElementById('ordersContent'),
    currentOrdersBadge: document.getElementById('currentOrdersBadge'),
    previousOrdersBadge: document.getElementById('previousOrdersBadge'),
    currentOrdersEmptyNote: document.getElementById('currentOrdersEmptyNote'),
    previousOrdersEmptyNote: document.getElementById('previousOrdersEmptyNote'),
    currentOrdersList: document.getElementById('currentOrdersList'),
    previousOrdersList: document.getElementById('previousOrdersList'),
    mobileMenuBtn: document.getElementById('ordersMobileMenuBtn'),
    mobileNavDrawer: document.getElementById('ordersMobileNavDrawer'),
    mobileNavClose: document.getElementById('ordersMobileNavClose'),
    toastContainer: document.getElementById('toastContainer')
  };

  /* ------------------------------------------------------------------
     Navigation Badges & UI States
  ------------------------------------------------------------------ */
  function syncNavBadges() {
    const cart = readStorage(STORAGE_KEYS.CART, []);
    const wishlist = readStorage(STORAGE_KEYS.WISHLIST, []);
    const cartCount = Array.isArray(cart)
      ? cart.reduce((sum, item) => sum + Math.max(0, Number(item && item.qty) || 0), 0)
      : 0;
    const wishCount = Array.isArray(wishlist) ? wishlist.length : 0;

    if (els.cartCountBadge) {
      els.cartCountBadge.textContent = cartCount;
      els.cartCountBadge.classList.toggle('is-empty', cartCount === 0);
    }
    if (els.wishlistCountBadge) {
      els.wishlistCountBadge.textContent = wishCount;
      els.wishlistCountBadge.classList.toggle('is-empty', wishCount === 0);
    }

    const user = readStorage(STORAGE_KEYS.USER, null);
    if (els.accountIndicator && user && user.name) {
      els.accountIndicator.title = `Signed in as ${user.name}`;
      els.accountIndicator.classList.add('is-signed-in');
    }
    if (els.ordersAccountSubtitle && user && user.name) {
      els.ordersAccountSubtitle.textContent = `Showing orders placed under ${user.name} (${user.email || ''}).`;
    }
  }

  function renderOrderCardHtml(order) {
    const status = normalizeOrderStatus(order.status);
    const statusClass = `status-${status.toLowerCase()}`;
    const summary = order.summary || {};
    const address = order.address || {};
    const items = Array.isArray(order.items) ? order.items : [];
    const orderId = order.orderId || order.id || 'TN-ORDER';
    const paymentText = order.paymentLabel || String(order.paymentMethod || 'Confirmed').toUpperCase();
    const deliveryLabel = summary.isFreeDelivery
      ? 'FREE'
      : formatINR(summary.deliveryCharge || 0);
    const subtotalAmount = Number(summary.subtotal || 0);
    const finalAmount = Number(summary.finalTotal || 0);
    const addressText = [address.city, address.state, address.pinCode].filter(Boolean).join(', ');

    const itemsHtml = items
      .map((item) => {
        const linePrice = Number(item.lineTotal ?? Number(item.unitPrice || 0) * Number(item.qty || 1));
        const safeImg = item.image || 'assets/prod-01-cotton-shirt.jpg';
        const variantParts = [item.size, item.color].filter(Boolean).join(' · ');
        return `
          <div class="order-history-item">
            <img src="${escapeHtml(safeImg)}" alt="${escapeHtml(item.name)}" loading="lazy" />
            <div class="order-history-item-meta">
              <strong>${escapeHtml(item.name || 'TANTANOES Piece')}</strong>
              ${variantParts ? `<span>${escapeHtml(variantParts)}</span>` : ''}
              <span>Qty: ${Number(item.qty || 1)} × ${formatINR(item.unitPrice || 0)}</span>
            </div>
            <strong class="order-history-item-price">${formatINR(linePrice)}</strong>
          </div>
        `;
      })
      .join('');

    return `
      <article class="order-history-card" data-order-id="${escapeHtml(orderId)}" data-order-status="${escapeHtml(status)}">
        <div class="order-card-header">
          <div class="order-card-identity">
            <span class="order-card-kicker">Order ID</span>
            <h3>${escapeHtml(orderId)}</h3>
            <p class="order-card-date">${escapeHtml(formatOrderDate(order.createdAt))}</p>
          </div>
          <div class="order-card-status-wrap">
            <span class="order-status-pill ${statusClass}">${escapeHtml(status)}</span>
            <strong class="order-card-total">${formatINR(finalAmount)}</strong>
          </div>
        </div>

        <div class="order-history-items-list">
          ${itemsHtml}
        </div>

        <div class="order-card-footer">
          <div class="order-card-meta-grid">
            <div>
              <span>Payment Method</span>
              <strong>${escapeHtml(paymentText)}</strong>
            </div>
            <div>
              <span>Delivery</span>
              <strong>${escapeHtml(addressText || order.customerName || 'Recorded Address')}</strong>
            </div>
            <div>
              <span>Price Summary</span>
              <strong>Subtotal ${formatINR(subtotalAmount)} · Delivery ${deliveryLabel}</strong>
            </div>
          </div>

          <a href="checkout.html#order=${encodeURIComponent(orderId)}" class="btn btn-outline order-receipt-link">
            View Receipt
          </a>
        </div>
      </article>
    `;
  }

  function renderPage() {
    syncNavBadges();

    if (els.ordersLoadingState) els.ordersLoadingState.hidden = !state.loading;
    if (els.ordersErrorState) els.ordersErrorState.hidden = state.loading || !state.error;
    if (els.refreshOrdersBtn) els.refreshOrdersBtn.disabled = state.loading;

    if (state.loading) {
      if (els.ordersEmptyState) els.ordersEmptyState.hidden = true;
      if (els.ordersContent) els.ordersContent.hidden = true;
      if (els.ordersOverviewStrip) els.ordersOverviewStrip.hidden = true;
      return;
    }

    if (state.error) {
      if (els.ordersErrorMessage) els.ordersErrorMessage.textContent = state.error;
      if (els.ordersEmptyState) els.ordersEmptyState.hidden = true;
      if (els.ordersContent) els.ordersContent.hidden = true;
      if (els.ordersOverviewStrip) els.ordersOverviewStrip.hidden = true;
      return;
    }

    const { currentOrders, previousOrders } = partitionOrders(state.orders);
    const total = currentOrders.length + previousOrders.length;

    if (els.ordersOverviewStrip) els.ordersOverviewStrip.hidden = total === 0;
    if (els.ordersTotalCount) els.ordersTotalCount.textContent = String(total);
    if (els.currentOrdersStatCount) els.currentOrdersStatCount.textContent = String(currentOrders.length);
    if (els.previousOrdersStatCount) els.previousOrdersStatCount.textContent = String(previousOrders.length);

    if (total === 0) {
      if (els.ordersEmptyState) els.ordersEmptyState.hidden = false;
      if (els.ordersContent) els.ordersContent.hidden = true;
      return;
    }

    if (els.ordersEmptyState) els.ordersEmptyState.hidden = true;
    if (els.ordersContent) els.ordersContent.hidden = false;

    if (els.currentOrdersBadge) els.currentOrdersBadge.textContent = String(currentOrders.length);
    if (els.previousOrdersBadge) els.previousOrdersBadge.textContent = String(previousOrders.length);

    if (els.currentOrdersEmptyNote) els.currentOrdersEmptyNote.hidden = currentOrders.length > 0;
    if (els.previousOrdersEmptyNote) els.previousOrdersEmptyNote.hidden = previousOrders.length > 0;

    if (els.currentOrdersList) {
      els.currentOrdersList.innerHTML = currentOrders.map(renderOrderCardHtml).join('');
    }
    if (els.previousOrdersList) {
      els.previousOrdersList.innerHTML = previousOrders.map(renderOrderCardHtml).join('');
    }
  }

  /* ------------------------------------------------------------------
     Firestore Order Loading (Scoped Strictly to Authenticated UID)
  ------------------------------------------------------------------ */
  async function waitForFirebaseReady() {
    if (window.TantanoesFirebase && window.TantanoesFirebase.services) {
      return window.TantanoesFirebase;
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(window.TantanoesFirebase || null), 4000);
      window.addEventListener(
        'tantanoes:firebase-ready',
        () => {
          clearTimeout(timer);
          resolve(window.TantanoesFirebase || null);
        },
        { once: true }
      );
    });
  }

  async function fetchOrdersForSignedInUser(showRefreshToast = false) {
    clearLegacyOrderCache();
    state.loading = true;
    state.error = null;
    renderPage();

    try {
      const fb = await waitForFirebaseReady();
      if (!fb || !fb.services || !fb.services.auth || !fb.services.firestore) {
        throw new Error('Firebase services could not be initialized on this page.');
      }

      if (fb.sessionReady) {
        await fb.sessionReady;
      }

      const authUser = await fb.services.auth.waitForAuthReady();
      if (!authUser || !authUser.uid) {
        // Bootstrap route guard redirects unauthenticated users cleanly to login.html
        return;
      }

      state.currentUser = authUser;
      const orders = await fb.services.firestore.getUserOrders(authUser.uid);
      state.orders = Array.isArray(orders) ? orders : [];
      state.loading = false;
      renderPage();

      if (showRefreshToast) {
        showToast('Order history updated.');
      }
    } catch (err) {
      state.loading = false;
      state.error =
        err && err.code === 'permission-denied'
          ? 'Access denied reading your order history. Please verify your account session or security rules.'
          : (err && err.message) || 'Failed to load orders from Cloud Firestore.';
      renderPage();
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
    }, 2600);
  }

  /* ------------------------------------------------------------------
     Event Wiring
  ------------------------------------------------------------------ */
  function bindEvents() {
    if (els.refreshOrdersBtn) {
      els.refreshOrdersBtn.addEventListener('click', () => fetchOrdersForSignedInUser(true));
    }
    if (els.retryOrdersBtn) {
      els.retryOrdersBtn.addEventListener('click', () => fetchOrdersForSignedInUser(false));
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

    window.addEventListener('tantanoes:user-synced', syncNavBadges);
    window.addEventListener('pageshow', () => {
      syncNavBadges();
    });
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEYS.CART || e.key === STORAGE_KEYS.WISHLIST || e.key === STORAGE_KEYS.USER) {
        syncNavBadges();
      }
    });
  }

  function init() {
    syncNavBadges();
    bindEvents();
    fetchOrdersForSignedInUser(false);
  }

  if (typeof window !== 'undefined') {
    window.__TantanoesOrdersHelpers = {
      VALID_STATUSES,
      normalizeOrderStatus,
      partitionOrders,
      formatOrderDate
    };
  }

  document.addEventListener('DOMContentLoaded', init);
})();
