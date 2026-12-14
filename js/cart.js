/**
 * TANTANOES — Shopping Cart Page Controller
 * Shares LocalStorage state with index.html (tantanoes_cart, tantanoes_wishlist, tantanoes_user),
 * enforces valid quantities, prevents duplicate variants, and computes INR order summary.
 */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    CART: 'tantanoes_cart',
    WISHLIST: 'tantanoes_wishlist',
    PROMO: 'tantanoes_promo',
    USER: 'tantanoes_user'
  };

  const CART_CONFIG = {
    MIN_QTY: 1,
    MAX_QTY: 10,
    FREE_DELIVERY_THRESHOLD: 999, // Free delivery for orders above ₹999
    DELIVERY_FEE: 49, // ₹49 delivery fee for orders at/below ₹999
    TAX_RATE: 0, // GST is already included in displayed INR prices
    PROMO_CODES: {
      LILAC15: { rate: 0.15, label: '15% Festive Privilege' }
    }
  };

  const state = {
    cart: [],
    wishlist: [],
    promoCode: null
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

  function getProductById(id) {
    return typeof TANTANOES_PRODUCTS !== 'undefined'
      ? TANTANOES_PRODUCTS.find((item) => item.id === id)
      : null;
  }

  function clampQuantity(rawQty) {
    const num = Math.floor(Number(rawQty));
    if (!Number.isFinite(num) || num < CART_CONFIG.MIN_QTY) return CART_CONFIG.MIN_QTY;
    if (num > CART_CONFIG.MAX_QTY) return CART_CONFIG.MAX_QTY;
    return num;
  }

  function resolveColorHex(product, colorName) {
    if (product.colors && product.colors.length) {
      const match = product.colors.find((c) => c.name === colorName);
      if (match) return match.hex;
    }
    return product.colorHex || '#c8b6e2';
  }

  /* ------------------------------------------------------------------
     DOM References
  ------------------------------------------------------------------ */
  const els = {
    header: document.getElementById('siteHeader'),
    cartCountBadge: document.getElementById('cartCountBadge'),
    wishlistCountBadge: document.getElementById('wishlistCountBadge'),
    accountIndicator: document.getElementById('accountIndicator'),
    cartPageDesc: document.getElementById('cartPageDesc'),
    clearCartBtn: document.getElementById('clearCartBtn'),
    emptyCartState: document.getElementById('emptyCartState'),
    cartWorkspace: document.getElementById('cartWorkspace'),
    cartItemCountLabel: document.getElementById('cartItemCountLabel'),
    cartItemsList: document.getElementById('cartItemsList'),
    deliveryProgressBox: document.getElementById('deliveryProgressBox'),
    deliveryProgressText: document.getElementById('deliveryProgressText'),
    deliveryProgressFill: document.getElementById('deliveryProgressFill'),
    promoForm: document.getElementById('promoForm'),
    promoInput: document.getElementById('promoInput'),
    promoFeedback: document.getElementById('promoFeedback'),
    removePromoBtn: document.getElementById('removePromoBtn'),
    summaryItemCount: document.getElementById('summaryItemCount'),
    summarySubtotal: document.getElementById('summarySubtotal'),
    summaryMrpRow: document.getElementById('summaryMrpRow'),
    summaryMrpSavings: document.getElementById('summaryMrpSavings'),
    summaryPromoTag: document.getElementById('summaryPromoTag'),
    summaryDiscount: document.getElementById('summaryDiscount'),
    summaryDelivery: document.getElementById('summaryDelivery'),
    summaryTax: document.getElementById('summaryTax'),
    summaryTotal: document.getElementById('summaryTotal'),
    proceedCheckoutBtn: document.getElementById('proceedCheckoutBtn'),
    mobileMenuBtn: document.getElementById('cartMobileMenuBtn'),
    mobileNavDrawer: document.getElementById('cartMobileNavDrawer'),
    mobileNavClose: document.getElementById('cartMobileNavClose'),
    toastContainer: document.getElementById('toastContainer')
  };

  /* ------------------------------------------------------------------
     State Normalization & Persistence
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
    writeStorage(STORAGE_KEYS.CART, state.cart);

    const rawWishlist = readStorage(STORAGE_KEYS.WISHLIST, []);
    state.wishlist = Array.isArray(rawWishlist) ? rawWishlist : [];

    const savedPromo = readStorage(STORAGE_KEYS.PROMO, null);
    state.promoCode =
      savedPromo && CART_CONFIG.PROMO_CODES[savedPromo] ? savedPromo : null;
  }

  function saveCart() {
    writeStorage(STORAGE_KEYS.CART, state.cart);
  }

  function getTotalItemCount() {
    return state.cart.reduce((sum, item) => sum + item.qty, 0);
  }

  /* ------------------------------------------------------------------
     Calculations (Never Double-Applies Discounts)
  ------------------------------------------------------------------ */
  function calculateOrderSummary() {
    let subtotal = 0;
    let mrpSavings = 0;
    let totalItems = 0;

    state.cart.forEach((entry) => {
      const product = getProductById(entry.id);
      if (!product) return;
      subtotal += product.price * entry.qty;
      const mrp = Math.max(product.originalPrice || product.price, product.price);
      mrpSavings += (mrp - product.price) * entry.qty;
      totalItems += entry.qty;
    });

    let promoDiscount = 0;
    if (state.promoCode && CART_CONFIG.PROMO_CODES[state.promoCode] && subtotal > 0) {
      const rate = CART_CONFIG.PROMO_CODES[state.promoCode].rate;
      promoDiscount = Math.min(subtotal, Math.round(subtotal * rate));
    }

    const discountedSubtotal = Math.max(0, subtotal - promoDiscount);
    const isFreeDelivery = discountedSubtotal > CART_CONFIG.FREE_DELIVERY_THRESHOLD;
    const deliveryCharge =
      totalItems === 0 ? 0 : isFreeDelivery ? 0 : CART_CONFIG.DELIVERY_FEE;
    const estimatedTax = Math.round(discountedSubtotal * CART_CONFIG.TAX_RATE);
    const finalTotal = discountedSubtotal + deliveryCharge + estimatedTax;

    return {
      totalItems,
      subtotal,
      mrpSavings,
      promoDiscount,
      discountedSubtotal,
      deliveryCharge,
      isFreeDelivery,
      estimatedTax,
      finalTotal
    };
  }

  /* ------------------------------------------------------------------
     Cart Mutations
  ------------------------------------------------------------------ */
  function findCartIndex(productId, size, color) {
    return state.cart.findIndex(
      (item) => item.id === productId && item.size === size && item.color === color
    );
  }

  function updateItemQuantity(productId, size, color, delta) {
    const idx = findCartIndex(productId, size, color);
    if (idx === -1) return;

    const currentQty = state.cart[idx].qty;
    const nextRaw = currentQty + delta;

    if (nextRaw < CART_CONFIG.MIN_QTY) {
      showToast('Minimum quantity is 1. Click Remove to delete this item.');
      return;
    }
    if (nextRaw > CART_CONFIG.MAX_QTY) {
      showToast(`Maximum ${CART_CONFIG.MAX_QTY} units allowed per item.`);
      return;
    }

    state.cart[idx].qty = clampQuantity(nextRaw);
    saveCart();
    renderAll();
  }

  function setItemQuantity(productId, size, color, rawValue) {
    const idx = findCartIndex(productId, size, color);
    if (idx === -1) return;

    const clamped = clampQuantity(rawValue);
    state.cart[idx].qty = clamped;
    saveCart();
    renderAll();
  }

  function removeItem(productId, size, color) {
    const idx = findCartIndex(productId, size, color);
    if (idx === -1) return;

    const product = getProductById(productId);
    state.cart.splice(idx, 1);
    saveCart();
    renderAll();
    if (product) showToast(`Removed ${product.name} from your shopping bag.`);
  }

  function clearCart() {
    if (state.cart.length === 0) return;
    state.cart = [];
    saveCart();
    renderAll();
    showToast('Your shopping bag has been cleared.');
  }

  function applyPromoCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      setPromoFeedback('Please enter a promo code (try LILAC15).', 'error');
      return;
    }
    if (state.promoCode === code) {
      setPromoFeedback(
        `${code} is already applied — the same discount cannot be applied twice.`,
        'info'
      );
      return;
    }
    if (!CART_CONFIG.PROMO_CODES[code]) {
      setPromoFeedback(`Code “${code}” is invalid. Try LILAC15 for 15% off.`, 'error');
      return;
    }

    state.promoCode = code;
    writeStorage(STORAGE_KEYS.PROMO, code);
    if (els.promoInput) els.promoInput.value = '';
    setPromoFeedback(`${code} applied — ${CART_CONFIG.PROMO_CODES[code].label}!`, 'success');
    renderAll();
    showToast(`Promo code ${code} applied.`);
  }

  function removePromoCode() {
    if (!state.promoCode) return;
    const prev = state.promoCode;
    state.promoCode = null;
    removeStorage(STORAGE_KEYS.PROMO);
    setPromoFeedback(`Removed promo code ${prev}.`, 'info');
    renderAll();
  }

  /* ------------------------------------------------------------------
     Rendering
  ------------------------------------------------------------------ */
  function setPromoFeedback(message, type) {
    if (!els.promoFeedback) return;
    els.promoFeedback.textContent = message || '';
    els.promoFeedback.className = type ? `promo-feedback is-${type}` : 'promo-feedback';
  }

  function syncNavBadges() {
    const count = getTotalItemCount();
    if (els.cartCountBadge) {
      els.cartCountBadge.textContent = count;
      els.cartCountBadge.classList.toggle('is-empty', count === 0);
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

  function buildCartItemHTML(entry) {
    const product = getProductById(entry.id);
    if (!product) return '';

    const lineTotal = product.price * entry.qty;
    const colorHex = resolveColorHex(product, entry.color);
    const discountPct =
      typeof product.discount === 'number'
        ? product.discount
        : product.originalPrice
          ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
          : 0;

    return `
      <article class="cart-row" data-id="${entry.id}" data-size="${entry.size}" data-color="${entry.color}">
        <a href="index.html#featured" class="cart-row-media" aria-label="${product.name}">
          <img src="${product.image}" alt="${product.name}" loading="lazy" />
        </a>

        <div class="cart-row-info">
          <div class="cart-row-top">
            <div>
              <span class="cart-row-category">${product.categoryLabel}</span>
              <h3 class="cart-row-title">${product.name}</h3>
            </div>
            <button
              type="button"
              class="cart-remove-btn"
              data-cart-remove="true"
              aria-label="Remove ${product.name} from bag"
            >
              Remove
            </button>
          </div>

          <div class="cart-row-variants">
            <span class="cart-variant-pill">Size: <strong>${entry.size}</strong></span>
            <span class="cart-variant-pill">
              <span class="cart-swatch" style="background-color: ${colorHex};"></span>
              Colour: <strong>${entry.color}</strong>
            </span>
          </div>

          <div class="cart-row-pricing">
            <div class="cart-unit-price">
              <span class="cart-price-now">${formatINR(product.price)}</span>
              ${
                product.originalPrice
                  ? `<span class="product-price-old">${formatINR(product.originalPrice)}</span>`
                  : ''
              }
              ${
                discountPct > 0
                  ? `<span class="product-discount-text">(${discountPct}% OFF)</span>`
                  : ''
              }
            </div>

            <div class="cart-qty-total-group">
              <div class="qty-control cart-qty-control" role="group" aria-label="Quantity for ${product.name}">
                <button
                  type="button"
                  data-cart-delta="-1"
                  aria-label="Decrease quantity"
                  ${entry.qty <= CART_CONFIG.MIN_QTY ? 'disabled' : ''}
                >−</button>
                <input
                  type="number"
                  class="cart-qty-input"
                  value="${entry.qty}"
                  min="${CART_CONFIG.MIN_QTY}"
                  max="${CART_CONFIG.MAX_QTY}"
                  aria-label="Quantity"
                  data-cart-input="true"
                />
                <button
                  type="button"
                  data-cart-delta="1"
                  aria-label="Increase quantity"
                  ${entry.qty >= CART_CONFIG.MAX_QTY ? 'disabled' : ''}
                >+</button>
              </div>

              <div class="cart-line-total">
                <span>Total</span>
                <strong>${formatINR(lineTotal)}</strong>
              </div>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderCartListAndState(summary) {
    const isEmpty = state.cart.length === 0;

    if (els.emptyCartState) els.emptyCartState.hidden = !isEmpty;
    if (els.cartWorkspace) els.cartWorkspace.hidden = isEmpty;
    if (els.clearCartBtn) els.clearCartBtn.hidden = isEmpty;
    if (els.proceedCheckoutBtn) els.proceedCheckoutBtn.hidden = isEmpty;

    if (els.cartPageDesc) {
      els.cartPageDesc.textContent = isEmpty
        ? 'Your shopping bag is currently empty. Add pieces from our collection to get started.'
        : `You have ${summary.totalItems} ${summary.totalItems === 1 ? 'item' : 'items'} in your bag. Free delivery applies automatically above ₹999.`;
    }

    if (isEmpty) {
      if (els.cartItemsList) els.cartItemsList.innerHTML = '';
      return;
    }

    if (els.cartItemCountLabel) {
      els.cartItemCountLabel.textContent = `${summary.totalItems} ${summary.totalItems === 1 ? 'Item' : 'Items'} in Bag`;
    }

    if (els.cartItemsList) {
      els.cartItemsList.innerHTML = state.cart.map(buildCartItemHTML).join('');
    }
  }

  function renderOrderSummary(summary) {
    if (els.summaryItemCount) els.summaryItemCount.textContent = String(summary.totalItems);
    if (els.summarySubtotal) els.summarySubtotal.textContent = formatINR(summary.subtotal);

    if (els.summaryMrpRow && els.summaryMrpSavings) {
      els.summaryMrpRow.hidden = summary.mrpSavings <= 0;
      els.summaryMrpSavings.textContent = `${formatINR(summary.mrpSavings)} saved`;
    }

    if (els.summaryPromoTag) {
      els.summaryPromoTag.textContent = state.promoCode || '';
      els.summaryPromoTag.hidden = !state.promoCode;
    }

    if (els.summaryDiscount) {
      els.summaryDiscount.textContent =
        summary.promoDiscount > 0 ? `− ${formatINR(summary.promoDiscount)}` : '− ₹0';
      els.summaryDiscount.classList.toggle('is-discount-active', summary.promoDiscount > 0);
    }

    if (els.removePromoBtn) {
      els.removePromoBtn.hidden = !state.promoCode;
    }

    if (els.summaryDelivery) {
      if (summary.totalItems === 0) {
        els.summaryDelivery.textContent = formatINR(0);
        els.summaryDelivery.classList.remove('is-free-delivery');
      } else if (summary.isFreeDelivery) {
        els.summaryDelivery.textContent = 'FREE';
        els.summaryDelivery.classList.add('is-free-delivery');
      } else {
        els.summaryDelivery.textContent = formatINR(summary.deliveryCharge);
        els.summaryDelivery.classList.remove('is-free-delivery');
      }
    }

    if (els.summaryTax) {
      els.summaryTax.textContent =
        CART_CONFIG.TAX_RATE > 0
          ? formatINR(summary.estimatedTax)
          : `Included (${formatINR(0)})`;
    }

    if (els.summaryTotal) {
      els.summaryTotal.textContent = formatINR(summary.finalTotal);
    }

    // Free Delivery Progress Bar
    if (els.deliveryProgressText && els.deliveryProgressFill) {
      const target = CART_CONFIG.FREE_DELIVERY_THRESHOLD + 1; // Above ₹999
      if (summary.isFreeDelivery) {
        els.deliveryProgressText.textContent = 'Complimentary delivery unlocked on this order!';
        els.deliveryProgressFill.style.width = '100%';
      } else {
        const remaining = Math.max(1, target - summary.discountedSubtotal);
        const pct = Math.min(99, Math.round((summary.discountedSubtotal / target) * 100));
        els.deliveryProgressText.textContent = `Add ${formatINR(remaining)} more to unlock FREE delivery (above ₹999).`;
        els.deliveryProgressFill.style.width = `${pct}%`;
      }
    }
  }

  function renderAll() {
    const summary = calculateOrderSummary();
    syncNavBadges();
    renderCartListAndState(summary);
    renderOrderSummary(summary);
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
    if (els.cartItemsList) {
      els.cartItemsList.addEventListener('click', (e) => {
        const row = e.target.closest('.cart-row');
        if (!row) return;
        const { id, size, color } = row.dataset;

        const deltaBtn = e.target.closest('[data-cart-delta]');
        if (deltaBtn) {
          updateItemQuantity(id, size, color, Number(deltaBtn.dataset.cartDelta));
          return;
        }

        if (e.target.closest('[data-cart-remove]')) {
          removeItem(id, size, color);
        }
      });

      els.cartItemsList.addEventListener('change', (e) => {
        const input = e.target.closest('[data-cart-input]');
        if (!input) return;
        const row = input.closest('.cart-row');
        if (!row) return;
        setItemQuantity(row.dataset.id, row.dataset.size, row.dataset.color, input.value);
      });
    }

    if (els.clearCartBtn) {
      els.clearCartBtn.addEventListener('click', clearCart);
    }

    if (els.promoForm) {
      els.promoForm.addEventListener('submit', (e) => {
        e.preventDefault();
        applyPromoCode(els.promoInput ? els.promoInput.value : '');
      });
    }

    if (els.removePromoBtn) {
      els.removePromoBtn.addEventListener('click', removePromoCode);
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

    // Re-sync if cart/wishlist changes in another tab or browser back navigation
    window.addEventListener('storage', (e) => {
      if (
        e.key === STORAGE_KEYS.CART ||
        e.key === STORAGE_KEYS.WISHLIST ||
        e.key === STORAGE_KEYS.PROMO ||
        e.key === STORAGE_KEYS.USER
      ) {
        loadStateFromStorage();
        renderAll();
      }
    });

    window.addEventListener('pageshow', () => {
      loadStateFromStorage();
      renderAll();
    });
  }

  /* ------------------------------------------------------------------
     Init
  ------------------------------------------------------------------ */
  function init() {
    loadStateFromStorage();
    if (state.promoCode) {
      setPromoFeedback(
        `${state.promoCode} applied — ${CART_CONFIG.PROMO_CODES[state.promoCode].label}!`,
        'success'
      );
    }
    renderAll();
    bindEvents();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
