/**
 * TANTANOES — Homepage Interactive Controller
 * Manages LocalStorage cart & wishlist, live search, category filtering,
 * quick-view modal, mini-bag drawer, announcement ticker, and newsletter signup.
 */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    CART: 'tantanoes_cart',
    WISHLIST: 'tantanoes_wishlist',
    SELECTIONS: 'tantanoes_selections',
    NEWSLETTER: 'tantanoes_newsletter',
    USER: 'tantanoes_user'
  };

  const ANNOUNCEMENTS = [
    'Complimentary Express Pan-India Delivery on orders above ₹999',
    'The Lavender & Linen Festive Edit — Enjoy 15% off with code LILAC15',
    'Handcrafted by Master Artisans in Chanderi, Jaipur & Varanasi'
  ];

  const state = {
    cart: readStorage(STORAGE_KEYS.CART, []),
    wishlist: readStorage(STORAGE_KEYS.WISHLIST, []),
    selections: readStorage(STORAGE_KEYS.SELECTIONS, {}),
    activeCategory: 'all',
    priceRange: 'all',
    sortBy: 'featured',
    searchQuery: '',
    quickViewProductId: null,
    selectedSize: null,
    selectedColor: null,
    selectedQty: 1,
    announcementIndex: 0
  };

  /* ------------------------------------------------------------------
     Storage Helpers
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

  function formatINR(amount) {
    return '₹' + Number(amount).toLocaleString('en-IN');
  }

  function getProductById(id) {
    return TANTANOES_PRODUCTS.find((item) => item.id === id);
  }

  /* ------------------------------------------------------------------
     DOM References
  ------------------------------------------------------------------ */
  const els = {
    announcementText: document.getElementById('announcementText'),
    announcementPrev: document.getElementById('announcementPrev'),
    announcementNext: document.getElementById('announcementNext'),
    header: document.getElementById('siteHeader'),
    searchForm: document.getElementById('headerSearchForm'),
    searchInput: document.getElementById('headerSearchInput'),
    searchClear: document.getElementById('searchClearBtn'),
    searchResultsPanel: document.getElementById('searchResultsPanel'),
    cartCountBadge: document.getElementById('cartCountBadge'),
    cartTrigger: document.getElementById('cartTrigger'),
    wishlistTrigger: document.getElementById('wishlistTrigger'),
    wishlistCountBadge: document.getElementById('wishlistCountBadge'),
    wishlistDrawer: document.getElementById('wishlistDrawer'),
    wishlistBackdrop: document.getElementById('wishlistBackdrop'),
    wishlistClose: document.getElementById('wishlistClose'),
    wishlistItems: document.getElementById('wishlistItems'),
    wishlistDrawerCount: document.getElementById('wishlistDrawerCount'),
    wishlistContinueBtn: document.getElementById('wishlistContinueBtn'),
    wishlistMoveAllBtn: document.getElementById('wishlistMoveAllBtn'),
    accountIndicator: document.getElementById('accountIndicator'),
    categoryGrid: document.getElementById('categoryGrid'),
    featuredGrid: document.getElementById('featuredGrid'),
    trendingGrid: document.getElementById('trendingGrid'),
    filterChips: document.getElementById('catalogFilterChips'),
    catalogSectionTitle: document.getElementById('featuredSectionTitle'),
    catalogCount: document.getElementById('catalogCount'),
    catalogSearchInput: document.getElementById('catalogSearchInput'),
    catalogSearchClear: document.getElementById('catalogSearchClearBtn'),
    priceFilterSelect: document.getElementById('priceFilterSelect'),
    sortSelect: document.getElementById('sortSelect'),
    clearAllFiltersBtn: document.getElementById('clearAllFiltersBtn'),
    catalogEmptyState: document.getElementById('catalogEmptyState'),
    catalogEmptyMessage: document.getElementById('catalogEmptyMessage'),
    resetFilterBtn: document.getElementById('resetFilterBtn'),
    newsletterForm: document.getElementById('newsletterForm'),
    newsletterEmail: document.getElementById('newsletterEmail'),
    newsletterFeedback: document.getElementById('newsletterFeedback'),
    quickViewModal: document.getElementById('quickViewModal'),
    quickViewBackdrop: document.getElementById('quickViewBackdrop'),
    quickViewClose: document.getElementById('quickViewClose'),
    quickViewBody: document.getElementById('quickViewBody'),
    miniBagDrawer: document.getElementById('miniBagDrawer'),
    miniBagBackdrop: document.getElementById('miniBagBackdrop'),
    miniBagClose: document.getElementById('miniBagClose'),
    miniBagItems: document.getElementById('miniBagItems'),
    miniBagSubtotal: document.getElementById('miniBagSubtotal'),
    miniBagCount: document.getElementById('miniBagCount'),
    mobileMenuBtn: document.getElementById('mobileMenuBtn'),
    mobileNavDrawer: document.getElementById('mobileNavDrawer'),
    mobileNavClose: document.getElementById('mobileNavClose'),
    copyPromoBtn: document.getElementById('copyPromoBtn'),
    toastContainer: document.getElementById('toastContainer')
  };

  /* ------------------------------------------------------------------
     Rendering: Categories & Products
  ------------------------------------------------------------------ */
  function renderCategories() {
    if (!els.categoryGrid) return;

    els.categoryGrid.innerHTML = TANTANOES_CATEGORIES.map(
      (cat) => `
      <article class="category-card" data-category="${cat.id}" tabindex="0" role="button" aria-label="Explore ${cat.name}">
        <div class="category-media">
          <img src="${cat.image}" alt="${cat.name}" loading="lazy" />
          <div class="category-overlay"></div>
        </div>
        <div class="category-meta">
          <span class="category-count">${cat.count}</span>
          <h3>${cat.name}</h3>
          <p>${cat.subtitle}</p>
          <span class="category-link">Shop Collection <span aria-hidden="true">→</span></span>
        </div>
      </article>
    `
    ).join('');

    els.categoryGrid.querySelectorAll('.category-card').forEach((card) => {
      const activate = () => {
        const catId = card.dataset.category;
        setActiveCategory(catId);
        const target = document.getElementById('featured');
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };
      card.addEventListener('click', activate);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });
  }

  function buildProductCardHTML(product) {
    const savedInWishlist = isWishlisted(product.id);
    const discountPct =
      typeof product.discount === 'number'
        ? product.discount
        : product.originalPrice
          ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
          : 0;

    return `
      <article class="product-card" data-id="${product.id}">
        <div class="product-media">
          <img
            src="${product.image}"
            alt="${product.name}"
            class="product-img-trigger"
            data-action="quick-view"
            data-id="${product.id}"
            loading="lazy"
          />
          <div class="product-badges">
            ${product.badge ? `<span class="badge badge-lavender">${product.badge}</span>` : ''}
            ${discountPct > 0 ? `<span class="badge badge-dark">${discountPct}% OFF</span>` : ''}
          </div>
          <button
            type="button"
            class="wishlist-btn ${savedInWishlist ? 'is-active' : ''}"
            data-action="wishlist"
            data-id="${product.id}"
            aria-label="${savedInWishlist ? 'Remove from wishlist' : 'Save to wishlist'}"
            aria-pressed="${savedInWishlist}"
          >
            <svg viewBox="0 0 24 24" fill="${savedInWishlist ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6">
              <path d="M12 20.5s-7-4.35-9.33-8.56C.96 8.85 2.75 5 6.5 5c2.14 0 3.74 1.15 4.5 2.38C11.76 6.15 13.36 5 15.5 5c3.75 0 5.54 3.85 3.83 6.94C19 16.15 12 20.5 12 20.5z"/>
            </svg>
          </button>
          <div class="product-actions-hover">
            <button type="button" class="btn-quick-view" data-action="quick-view" data-id="${product.id}">
              View Product
            </button>
            <button type="button" class="btn-add-bag" data-action="add-cart" data-id="${product.id}">
              Add to Cart
            </button>
          </div>
        </div>
        <div class="product-info">
          <div class="product-top-row">
            <span class="product-category">${product.categoryLabel}</span>
          </div>
          <h3 class="product-title">
            <button type="button" class="product-title-btn" data-action="quick-view" data-id="${product.id}">
              ${product.name}
            </button>
          </h3>
          <p class="product-desc">${product.description}</p>
          <div class="product-price-row">
            <span class="product-price">${formatINR(product.price)}</span>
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
          <div class="product-card-footer">
            <button type="button" class="btn-card-cart" data-action="add-cart" data-id="${product.id}">
              Add to Cart
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function matchesPriceRange(price, rangeKey) {
    switch (rangeKey) {
      case 'under-500':
        return price < 500;
      case '500-1000':
        return price >= 500 && price <= 1000;
      case '1000-2000':
        return price > 1000 && price <= 2000;
      case 'above-2000':
        return price > 2000;
      default:
        return true;
    }
  }

  function sortProducts(list, sortKey) {
    const copy = [...list];
    switch (sortKey) {
      case 'price-asc':
        return copy.sort((a, b) => a.price - b.price);
      case 'price-desc':
        return copy.sort((a, b) => b.price - a.price);
      case 'rating-desc':
        return copy.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
      case 'newest':
        return copy.sort((a, b) => (b.arrivalOrder || 0) - (a.arrivalOrder || 0));
      default:
        return copy;
    }
  }

  function hasActiveFilters() {
    return (
      state.activeCategory !== 'all' ||
      state.priceRange !== 'all' ||
      state.sortBy !== 'featured' ||
      state.searchQuery.trim().length > 0
    );
  }

  function syncClearAllButton() {
    if (els.clearAllFiltersBtn) {
      els.clearAllFiltersBtn.hidden = !hasActiveFilters();
    }
  }

  function renderFeaturedSection() {
    if (!els.featuredGrid) return;

    const query = state.searchQuery.trim().toLowerCase();
    const filtered = TANTANOES_PRODUCTS.filter((p) => {
      const matchesCat = state.activeCategory === 'all' || p.category === state.activeCategory;
      const matchesPrice = matchesPriceRange(p.price, state.priceRange);
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.categoryLabel.toLowerCase().includes(query) ||
        p.craft.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.color.toLowerCase().includes(query);

      return matchesCat && matchesPrice && matchesQuery;
    });

    const items = sortProducts(filtered, state.sortBy);

    if (els.catalogSectionTitle) {
      if (query) {
        els.catalogSectionTitle.textContent = `Search Results for “${state.searchQuery.trim()}”`;
      } else if (state.activeCategory !== 'all') {
        const cat = TANTANOES_CATEGORIES.find((c) => c.id === state.activeCategory);
        els.catalogSectionTitle.textContent = cat ? cat.name : 'Explore Our Collection';
      } else {
        els.catalogSectionTitle.textContent = 'Explore Our Collection';
      }
    }

    if (els.catalogCount) {
      els.catalogCount.textContent = `Showing ${items.length} of ${TANTANOES_PRODUCTS.length} products`;
    }

    syncClearAllButton();

    if (items.length === 0) {
      els.featuredGrid.innerHTML = '';
      if (els.catalogEmptyMessage) {
        els.catalogEmptyMessage.textContent = query
          ? `No products matched “${state.searchQuery.trim()}” with your selected filters. Try clearing or adjusting your filters.`
          : 'No products matched the selected category and price range. Try another price bracket or reset filters.';
      }
      if (els.catalogEmptyState) els.catalogEmptyState.hidden = false;
    } else {
      if (els.catalogEmptyState) els.catalogEmptyState.hidden = true;
      els.featuredGrid.innerHTML = items.map(buildProductCardHTML).join('');
    }
  }

  function renderTrendingSection() {
    if (!els.trendingGrid) return;
    const trendingItems = TANTANOES_PRODUCTS.filter((p) => p.trending);
    els.trendingGrid.innerHTML = trendingItems.map(buildProductCardHTML).join('');
  }

  function setActiveCategory(categoryId) {
    state.activeCategory = categoryId;
    if (els.filterChips) {
      els.filterChips.querySelectorAll('.filter-chip').forEach((chip) => {
        const isActive = chip.dataset.filter === categoryId;
        chip.classList.toggle('is-active', isActive);
        chip.setAttribute('aria-pressed', String(isActive));
      });
    }
    renderFeaturedSection();
  }

  function setSearchQuery(value, source) {
    state.searchQuery = value;
    const hasValue = value.length > 0;

    if (els.searchInput && source !== 'header') {
      els.searchInput.value = value;
    }
    if (els.catalogSearchInput && source !== 'catalog') {
      els.catalogSearchInput.value = value;
    }
    if (els.searchClear) els.searchClear.hidden = !hasValue;
    if (els.catalogSearchClear) els.catalogSearchClear.hidden = !hasValue;

    renderSearchDropdown(value);
    renderFeaturedSection();
  }

  function clearAllFilters() {
    state.activeCategory = 'all';
    state.priceRange = 'all';
    state.sortBy = 'featured';
    state.searchQuery = '';

    if (els.searchInput) els.searchInput.value = '';
    if (els.catalogSearchInput) els.catalogSearchInput.value = '';
    if (els.searchClear) els.searchClear.hidden = true;
    if (els.catalogSearchClear) els.catalogSearchClear.hidden = true;
    if (els.searchResultsPanel) els.searchResultsPanel.hidden = true;
    if (els.priceFilterSelect) els.priceFilterSelect.value = 'all';
    if (els.sortSelect) els.sortSelect.value = 'featured';

    setActiveCategory('all');
  }

  /* ------------------------------------------------------------------
     Cart, Product Selections & Wishlist (LocalStorage)
  ------------------------------------------------------------------ */
  function getWishlistEntryId(entry) {
    return typeof entry === 'string' ? entry : entry && entry.id;
  }

  function isWishlisted(productId) {
    return state.wishlist.some((entry) => getWishlistEntryId(entry) === productId);
  }

  function getSavedSelection(product) {
    const saved = state.selections[product.id] || {};
    const validColors = (product.colors && product.colors.length)
      ? product.colors.map((c) => c.name)
      : [product.color];
    const size = product.sizes.includes(saved.size) ? saved.size : product.sizes[0] || 'One Size';
    const color = validColors.includes(saved.color) ? saved.color : validColors[0];
    const qty = Number(saved.qty) >= 1 && Number(saved.qty) <= 10 ? Number(saved.qty) : 1;
    return { size, color, qty };
  }

  function saveProductSelection(productId, patch) {
    const product = getProductById(productId);
    if (!product) return;
    const current = getSavedSelection(product);
    state.selections[productId] = { ...current, ...patch };
    writeStorage(STORAGE_KEYS.SELECTIONS, state.selections);
  }

  function getTotalCartCount() {
    return state.cart.reduce((sum, item) => sum + item.qty, 0);
  }

  function getCartSubtotal() {
    return state.cart.reduce((sum, item) => {
      const product = getProductById(item.id);
      return product ? sum + product.price * item.qty : sum;
    }, 0);
  }

  function syncBadges() {
    const cartCount = getTotalCartCount();
    const wishlistCount = state.wishlist.length;
    if (els.cartCountBadge) {
      els.cartCountBadge.textContent = cartCount;
      els.cartCountBadge.classList.toggle('is-empty', cartCount === 0);
    }
    if (els.miniBagCount) {
      els.miniBagCount.textContent = `${cartCount} ${cartCount === 1 ? 'item' : 'items'}`;
    }
    if (els.wishlistCountBadge) {
      els.wishlistCountBadge.textContent = wishlistCount;
      els.wishlistCountBadge.classList.toggle('is-empty', wishlistCount === 0);
    }
    if (els.wishlistDrawerCount) {
      els.wishlistDrawerCount.textContent = `${wishlistCount} ${wishlistCount === 1 ? 'item' : 'items'}`;
    }
  }

  function addToCart(productId, chosenSize, chosenColor, chosenQty) {
    const product = getProductById(productId);
    if (!product) return;

    const defaults = getSavedSelection(product);
    const size = chosenSize || defaults.size;
    const color = chosenColor || defaults.color;
    const qty = Math.max(1, Math.min(10, Number(chosenQty) || 1));

    const existing = state.cart.find(
      (item) => item.id === productId && item.size === size && (item.color || product.color) === color
    );

    if (existing) {
      existing.qty = Math.min(10, existing.qty + qty);
    } else {
      state.cart.push({ id: productId, size, color, qty });
    }

    writeStorage(STORAGE_KEYS.CART, state.cart);
    syncBadges();
    renderMiniBag();
    showToast(`${qty} × ${product.name} (${size}, ${color}) added to cart.`);
  }

  function updateCartQty(productId, size, delta, color) {
    const idx = state.cart.findIndex(
      (item) =>
        item.id === productId &&
        item.size === size &&
        (!color || (item.color || '') === color)
    );
    if (idx === -1) return;

    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) {
      state.cart.splice(idx, 1);
    }

    writeStorage(STORAGE_KEYS.CART, state.cart);
    syncBadges();
    renderMiniBag();
  }

  function toggleWishlist(productId, preferredSize, preferredColor) {
    const product = getProductById(productId);
    if (!product) return;

    const index = state.wishlist.findIndex((entry) => getWishlistEntryId(entry) === productId);
    if (index === -1) {
      const defaults = getSavedSelection(product);
      state.wishlist.push({
        id: productId,
        size: preferredSize || defaults.size,
        color: preferredColor || defaults.color,
        addedAt: new Date().toISOString()
      });
      showToast(`Saved ${product.name} to your wishlist.`);
    } else {
      state.wishlist.splice(index, 1);
      showToast(`Removed ${product.name} from your wishlist.`);
    }

    writeStorage(STORAGE_KEYS.WISHLIST, state.wishlist);
    syncBadges();
    renderFeaturedSection();
    renderTrendingSection();
    renderWishlistDrawer();
  }

  function removeFromWishlist(productId) {
    const product = getProductById(productId);
    const next = state.wishlist.filter((entry) => getWishlistEntryId(entry) !== productId);
    if (next.length === state.wishlist.length) return;

    state.wishlist = next;
    writeStorage(STORAGE_KEYS.WISHLIST, state.wishlist);
    syncBadges();
    renderFeaturedSection();
    renderTrendingSection();
    renderWishlistDrawer();
    if (product) showToast(`Removed ${product.name} from your wishlist.`);
  }

  function moveWishlistItemToCart(productId) {
    const entry = state.wishlist.find((item) => getWishlistEntryId(item) === productId);
    const product = getProductById(productId);
    if (!entry || !product) return;

    const defaults = getSavedSelection(product);
    const size = (typeof entry === 'object' && entry.size) || defaults.size;
    const color = (typeof entry === 'object' && entry.color) || defaults.color;

    addToCart(productId, size, color, 1);
    state.wishlist = state.wishlist.filter((item) => getWishlistEntryId(item) !== productId);
    writeStorage(STORAGE_KEYS.WISHLIST, state.wishlist);
    syncBadges();
    renderFeaturedSection();
    renderTrendingSection();
    renderWishlistDrawer();
  }

  function moveAllWishlistToCart() {
    if (state.wishlist.length === 0) return;
    const snapshot = [...state.wishlist];
    snapshot.forEach((entry) => {
      const id = getWishlistEntryId(entry);
      const product = getProductById(id);
      if (!product) return;
      const defaults = getSavedSelection(product);
      const size = (typeof entry === 'object' && entry.size) || defaults.size;
      const color = (typeof entry === 'object' && entry.color) || defaults.color;
      addToCart(id, size, color, 1);
    });
    state.wishlist = [];
    writeStorage(STORAGE_KEYS.WISHLIST, state.wishlist);
    syncBadges();
    renderFeaturedSection();
    renderTrendingSection();
    renderWishlistDrawer();
    closeWishlistDrawer();
    openMiniBag();
  }

  /* ------------------------------------------------------------------
     Wishlist Drawer
  ------------------------------------------------------------------ */
  function renderWishlistDrawer() {
    if (!els.wishlistItems) return;

    const validEntries = state.wishlist
      .map((entry) => {
        const id = getWishlistEntryId(entry);
        const product = getProductById(id);
        return product ? { entry, product } : null;
      })
      .filter(Boolean);

    if (els.wishlistMoveAllBtn) {
      els.wishlistMoveAllBtn.hidden = validEntries.length === 0;
    }

    if (validEntries.length === 0) {
      els.wishlistItems.innerHTML = `
        <div class="mini-bag-empty wishlist-empty">
          <p>Your wishlist is currently empty.</p>
          <span>Tap the heart icon on any piece or inside Product Details to save your favourites here.</span>
        </div>
      `;
      return;
    }

    els.wishlistItems.innerHTML = validEntries
      .map(({ entry, product }) => {
        const defaults = getSavedSelection(product);
        const size = (typeof entry === 'object' && entry.size) || defaults.size;
        const color = (typeof entry === 'object' && entry.color) || defaults.color;
        return `
          <div class="wishlist-drawer-item" data-wishlist-id="${product.id}">
            <img
              src="${product.image}"
              alt="${product.name}"
              data-wishlist-view="${product.id}"
            />
            <div class="wishlist-drawer-details">
              <span class="wishlist-item-cat">${product.categoryLabel}</span>
              <h4>
                <button type="button" class="wishlist-title-btn" data-wishlist-view="${product.id}">
                  ${product.name}
                </button>
              </h4>
              <p class="mini-bag-meta">Size: ${size} · ${color}</p>
              <div class="wishlist-price-line">
                <strong>${formatINR(product.price)}</strong>
                ${
                  product.originalPrice
                    ? `<span class="product-price-old">${formatINR(product.originalPrice)}</span>`
                    : ''
                }
              </div>
              <div class="wishlist-item-actions">
                <button type="button" class="btn-wishlist-move" data-wishlist-move="${product.id}">
                  Move to Cart
                </button>
                <button type="button" class="btn-wishlist-remove" data-wishlist-remove="${product.id}">
                  Remove
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function openWishlistDrawer() {
    renderWishlistDrawer();
    if (!els.wishlistDrawer) return;
    els.wishlistDrawer.classList.add('is-open');
    els.wishlistDrawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }

  function closeWishlistDrawer() {
    if (!els.wishlistDrawer) return;
    els.wishlistDrawer.classList.remove('is-open');
    els.wishlistDrawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
  }

  /* ------------------------------------------------------------------
     Mini-Bag Drawer
  ------------------------------------------------------------------ */
  function renderMiniBag() {
    if (!els.miniBagItems || !els.miniBagSubtotal) return;

    if (state.cart.length === 0) {
      els.miniBagItems.innerHTML = `
        <div class="mini-bag-empty">
          <p>Your shopping bag is currently empty.</p>
          <span>Explore our Chanderi, Linen &amp; Banarasi edits to begin.</span>
        </div>
      `;
      els.miniBagSubtotal.textContent = formatINR(0);
      return;
    }

    els.miniBagItems.innerHTML = state.cart
      .map((entry) => {
        const product = getProductById(entry.id);
        if (!product) return '';
        return `
          <div class="mini-bag-item">
            <img src="${product.image}" alt="${product.name}" />
            <div class="mini-bag-details">
              <h4>${product.name}</h4>
              <p class="mini-bag-meta">Size: ${entry.size} · ${entry.color || product.color}</p>
              <div class="mini-bag-row">
                <div class="qty-control">
                  <button type="button" data-bag-qty="-1" data-id="${entry.id}" data-size="${entry.size}" data-color="${entry.color || product.color}" aria-label="Decrease quantity">−</button>
                  <span>${entry.qty}</span>
                  <button type="button" data-bag-qty="1" data-id="${entry.id}" data-size="${entry.size}" data-color="${entry.color || product.color}" aria-label="Increase quantity">+</button>
                </div>
                <span class="mini-bag-price">${formatINR(product.price * entry.qty)}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    els.miniBagSubtotal.textContent = formatINR(getCartSubtotal());
  }

  function openMiniBag() {
    renderMiniBag();
    els.miniBagDrawer.classList.add('is-open');
    els.miniBagDrawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }

  function closeMiniBag() {
    els.miniBagDrawer.classList.remove('is-open');
    els.miniBagDrawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
  }

  /* ------------------------------------------------------------------
     Product Details Modal (Gallery, Sizes, Colours, Qty, Cart & Wishlist)
  ------------------------------------------------------------------ */
  function openQuickView(productId) {
    const product = getProductById(productId);
    if (!product || !els.quickViewBody) return;

    const savedSelection = getSavedSelection(product);
    state.quickViewProductId = productId;
    state.selectedSize = savedSelection.size;
    state.selectedColor = savedSelection.color;
    state.selectedQty = savedSelection.qty;

    const savedInWishlist = isWishlisted(productId);
    const availableColors =
      product.colors && product.colors.length
        ? product.colors
        : [{ name: product.color, hex: product.colorHex }];
    const discountPct =
      typeof product.discount === 'number'
        ? product.discount
        : product.originalPrice
          ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
          : 0;

    const galleryViews = [
      { label: 'Full Look', pos: 'center top', scale: '1' },
      { label: 'Detail Crop', pos: 'center 38%', scale: '1.35' },
      { label: 'Finish Focus', pos: 'center 72%', scale: '1.5' }
    ];

    els.quickViewBody.innerHTML = `
      <div class="qv-gallery">
        <div class="qv-media">
          <img id="qvMainImg" src="${product.image}" alt="${product.name}" style="object-position: center top; transform: scale(1);" />
        </div>
        <div class="qv-thumbs" role="group" aria-label="Product image views">
          ${galleryViews
            .map(
              (view, idx) => `
            <button
              type="button"
              class="qv-thumb-btn ${idx === 0 ? 'is-active' : ''}"
              data-qv-pos="${view.pos}"
              data-qv-scale="${view.scale}"
              aria-label="${view.label}"
            >
              <img src="${product.image}" alt="${product.name} — ${view.label}" style="object-position: ${view.pos};" />
              <span>${view.label}</span>
            </button>
          `
            )
            .join('')}
        </div>
      </div>
      <div class="qv-details">
        <span class="qv-category">${product.categoryLabel}${product.craft ? ` · ${product.craft}` : ''}</span>
        <h2>${product.name}</h2>
        <div class="qv-price-row">
          <span class="qv-price">${formatINR(product.price)}</span>
          ${
            product.originalPrice
              ? `<span class="qv-price-old">${formatINR(product.originalPrice)}</span>`
              : ''
          }
          ${
            discountPct > 0
              ? `<span class="product-discount-text">${discountPct}% OFF</span>`
              : ''
          }
          <span class="qv-tax-note">Inclusive of all taxes</span>
        </div>
        <p class="qv-description">${product.description}</p>

        <div class="qv-colors">
          <div class="qv-color-header">
            <span class="qv-label">Colour:</span>
            <strong id="qvSelectedColorName">${state.selectedColor}</strong>
          </div>
          <div class="qv-color-list" role="group" aria-label="Available colours">
            ${availableColors
              .map(
                (col) => `
              <button
                type="button"
                class="qv-color-btn ${col.name === state.selectedColor ? 'is-selected' : ''}"
                data-qv-color="${col.name}"
                aria-label="Select colour ${col.name}"
                aria-pressed="${col.name === state.selectedColor}"
                title="${col.name}"
              >
                <span class="qv-swatch" style="background-color: ${col.hex};"></span>
                <span>${col.name}</span>
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="qv-sizes">
          <span class="qv-label">Available Sizes</span>
          <div class="qv-size-list" role="group" aria-label="Available sizes">
            ${product.sizes
              .map(
                (size) => `
              <button
                type="button"
                class="qv-size-btn ${size === state.selectedSize ? 'is-selected' : ''}"
                data-qv-size="${size}"
                aria-pressed="${size === state.selectedSize}"
              >${size}</button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="qv-qty-row">
          <span class="qv-label">Quantity</span>
          <div class="qty-control qv-qty-control">
            <button type="button" id="qvQtyMinus" aria-label="Decrease quantity">−</button>
            <span id="qvQtyValue">${state.selectedQty}</span>
            <button type="button" id="qvQtyPlus" aria-label="Increase quantity">+</button>
          </div>
        </div>

        <div class="qv-actions">
          <button type="button" class="btn btn-primary btn-full" id="qvAddToBagBtn">
            Add to Cart
          </button>
          <button type="button" class="btn btn-outline ${savedInWishlist ? 'is-wishlisted' : ''}" id="qvWishlistBtn">
            ${savedInWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
          </button>
          <button type="button" class="qv-back-link" id="qvBackBtn">
            ← Back to Catalogue
          </button>
        </div>
      </div>
    `;

    // Gallery thumbnail switching
    const mainImg = document.getElementById('qvMainImg');
    els.quickViewBody.querySelectorAll('.qv-thumb-btn').forEach((thumbBtn) => {
      thumbBtn.addEventListener('click', () => {
        if (mainImg) {
          mainImg.style.objectPosition = thumbBtn.dataset.qvPos;
          mainImg.style.transform = `scale(${thumbBtn.dataset.qvScale})`;
        }
        els.quickViewBody.querySelectorAll('.qv-thumb-btn').forEach((b) => b.classList.remove('is-active'));
        thumbBtn.classList.add('is-active');
      });
    });

    // Colour selection (persisted in LocalStorage)
    const colorLabelEl = document.getElementById('qvSelectedColorName');
    els.quickViewBody.querySelectorAll('.qv-color-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedColor = btn.dataset.qvColor;
        saveProductSelection(productId, { color: state.selectedColor });
        if (colorLabelEl) colorLabelEl.textContent = state.selectedColor;
        els.quickViewBody.querySelectorAll('.qv-color-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-selected', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });

    // Size selection (persisted in LocalStorage)
    els.quickViewBody.querySelectorAll('.qv-size-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedSize = btn.dataset.qvSize;
        saveProductSelection(productId, { size: state.selectedSize });
        els.quickViewBody.querySelectorAll('.qv-size-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-selected', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });

    // Quantity selector (persisted in LocalStorage)
    const qtyMinus = document.getElementById('qvQtyMinus');
    const qtyPlus = document.getElementById('qvQtyPlus');
    const qtyValue = document.getElementById('qvQtyValue');
    const setQty = (nextQty) => {
      state.selectedQty = Math.max(1, Math.min(10, nextQty));
      saveProductSelection(productId, { qty: state.selectedQty });
      if (qtyValue) qtyValue.textContent = String(state.selectedQty);
    };
    if (qtyMinus) qtyMinus.addEventListener('click', () => setQty(state.selectedQty - 1));
    if (qtyPlus) qtyPlus.addEventListener('click', () => setQty(state.selectedQty + 1));

    const addBtn = document.getElementById('qvAddToBagBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        addToCart(productId, state.selectedSize, state.selectedColor, state.selectedQty);
        closeQuickView();
        openMiniBag();
      });
    }

    const wishBtn = document.getElementById('qvWishlistBtn');
    if (wishBtn) {
      wishBtn.addEventListener('click', () => {
        toggleWishlist(productId, state.selectedSize, state.selectedColor);
        const saved = isWishlisted(productId);
        wishBtn.textContent = saved ? 'Remove from Wishlist' : 'Add to Wishlist';
        wishBtn.classList.toggle('is-wishlisted', saved);
      });
    }

    const backBtn = document.getElementById('qvBackBtn');
    if (backBtn) backBtn.addEventListener('click', closeQuickView);

    els.quickViewModal.classList.add('is-open');
    els.quickViewModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }

  function closeQuickView() {
    els.quickViewModal.classList.remove('is-open');
    els.quickViewModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
  }

  /* ------------------------------------------------------------------
     Search Live Suggestions
  ------------------------------------------------------------------ */
  function renderSearchDropdown(query) {
    if (!els.searchResultsPanel) return;
    const trimmed = query.trim().toLowerCase();

    if (!trimmed) {
      els.searchResultsPanel.hidden = true;
      els.searchResultsPanel.innerHTML = '';
      return;
    }

    const matches = TANTANOES_PRODUCTS.filter(
      (p) =>
        p.name.toLowerCase().includes(trimmed) ||
        p.categoryLabel.toLowerCase().includes(trimmed) ||
        p.description.toLowerCase().includes(trimmed) ||
        p.craft.toLowerCase().includes(trimmed)
    ).slice(0, 5);

    if (matches.length === 0) {
      els.searchResultsPanel.innerHTML = `<div class="search-empty">No pieces matched “${query.trim()}”. Try “Kurta”, “Saree”, or “Linen”.</div>`;
    } else {
      els.searchResultsPanel.innerHTML = matches
        .map(
          (p) => `
        <button type="button" class="search-result-item" data-search-id="${p.id}">
          <img src="${p.image}" alt="${p.name}" />
          <div>
            <strong>${p.name}</strong>
            <span>${p.categoryLabel} · ${formatINR(p.price)}</span>
          </div>
        </button>
      `
        )
        .join('');
    }

    els.searchResultsPanel.hidden = false;
  }

  /* ------------------------------------------------------------------
     Announcements, Toast & Account Sync
  ------------------------------------------------------------------ */
  function updateAnnouncement(delta) {
    if (!els.announcementText) return;
    state.announcementIndex =
      (state.announcementIndex + delta + ANNOUNCEMENTS.length) % ANNOUNCEMENTS.length;
    els.announcementText.style.opacity = '0';
    setTimeout(() => {
      els.announcementText.textContent = ANNOUNCEMENTS[state.announcementIndex];
      els.announcementText.style.opacity = '1';
    }, 180);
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

  function syncUserAccountIndicator() {
    if (!els.accountIndicator) return;
    const user = readStorage(STORAGE_KEYS.USER, null);
    if (user && user.name) {
      els.accountIndicator.title = `Signed in as ${user.name}`;
      els.accountIndicator.classList.add('is-signed-in');
    } else {
      els.accountIndicator.title = 'Sign In / Account';
      els.accountIndicator.classList.remove('is-signed-in');
    }
  }

  /* ------------------------------------------------------------------
     Event Wiring
  ------------------------------------------------------------------ */
  function bindEvents() {
    // Announcement controls
    if (els.announcementPrev) {
      els.announcementPrev.addEventListener('click', () => updateAnnouncement(-1));
    }
    if (els.announcementNext) {
      els.announcementNext.addEventListener('click', () => updateAnnouncement(1));
    }
    setInterval(() => updateAnnouncement(1), 6000);

    // Sticky header shadow on scroll
    window.addEventListener(
      'scroll',
      () => {
        if (els.header) {
          els.header.classList.toggle('is-scrolled', window.scrollY > 12);
        }
      },
      { passive: true }
    );

    // Search interactions (Header + Catalogue Toolbar synced)
    if (els.searchInput) {
      els.searchInput.addEventListener('input', (e) => {
        setSearchQuery(e.target.value, 'header');
      });
      els.searchInput.addEventListener('search', (e) => {
        setSearchQuery(e.target.value, 'header');
      });
    }

    if (els.searchClear) {
      els.searchClear.addEventListener('click', () => {
        setSearchQuery('', 'clear');
      });
    }

    if (els.catalogSearchInput) {
      els.catalogSearchInput.addEventListener('input', (e) => {
        setSearchQuery(e.target.value, 'catalog');
      });
      els.catalogSearchInput.addEventListener('search', (e) => {
        setSearchQuery(e.target.value, 'catalog');
      });
    }

    if (els.catalogSearchClear) {
      els.catalogSearchClear.addEventListener('click', () => {
        setSearchQuery('', 'clear');
      });
    }

    if (els.priceFilterSelect) {
      els.priceFilterSelect.addEventListener('change', (e) => {
        state.priceRange = e.target.value;
        renderFeaturedSection();
      });
    }

    if (els.sortSelect) {
      els.sortSelect.addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        renderFeaturedSection();
      });
    }

    if (els.clearAllFiltersBtn) {
      els.clearAllFiltersBtn.addEventListener('click', clearAllFilters);
    }

    if (els.searchForm) {
      els.searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (els.searchResultsPanel) els.searchResultsPanel.hidden = true;
        const target = document.getElementById('featured');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    if (els.searchResultsPanel) {
      els.searchResultsPanel.addEventListener('click', (e) => {
        const btn = e.target.closest('.search-result-item');
        if (!btn) return;
        els.searchResultsPanel.hidden = true;
        openQuickView(btn.dataset.searchId);
      });
    }

    document.addEventListener('click', (e) => {
      if (els.searchForm && !els.searchForm.contains(e.target) && els.searchResultsPanel) {
        els.searchResultsPanel.hidden = true;
      }
    });

    // Category filter chips
    if (els.filterChips) {
      els.filterChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.filter-chip');
        if (!chip) return;
        setActiveCategory(chip.dataset.filter);
      });
    }

    // Footer collection category quick filters
    document.querySelectorAll('[data-footer-category]').forEach((link) => {
      link.addEventListener('click', () => {
        setActiveCategory(link.dataset.footerCategory);
      });
    });

    if (els.resetFilterBtn) {
      els.resetFilterBtn.addEventListener('click', clearAllFilters);
    }

    // Delegated product card actions (Featured + Trending)
    [els.featuredGrid, els.trendingGrid].forEach((grid) => {
      if (!grid) return;
      grid.addEventListener('click', (e) => {
        const actionEl = e.target.closest('[data-action]');
        if (!actionEl) return;
        const { action, id } = actionEl.dataset;

        if (action === 'add-cart') {
          addToCart(id);
        } else if (action === 'wishlist') {
          toggleWishlist(id);
        } else if (action === 'quick-view') {
          openQuickView(id);
        }
      });
    });

    // Mini-bag drawer events
    if (els.cartTrigger) {
      els.cartTrigger.addEventListener('click', (e) => {
        e.preventDefault();
        openMiniBag();
      });
    }
    if (els.miniBagClose) els.miniBagClose.addEventListener('click', closeMiniBag);
    if (els.miniBagBackdrop) els.miniBagBackdrop.addEventListener('click', closeMiniBag);
    if (els.miniBagItems) {
      els.miniBagItems.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-bag-qty]');
        if (!btn) return;
        updateCartQty(btn.dataset.id, btn.dataset.size, Number(btn.dataset.bagQty), btn.dataset.color);
      });
    }

    // Wishlist drawer events
    if (els.wishlistTrigger) {
      els.wishlistTrigger.addEventListener('click', (e) => {
        e.preventDefault();
        openWishlistDrawer();
      });
    }
    if (els.wishlistClose) els.wishlistClose.addEventListener('click', closeWishlistDrawer);
    if (els.wishlistBackdrop) els.wishlistBackdrop.addEventListener('click', closeWishlistDrawer);
    if (els.wishlistContinueBtn) els.wishlistContinueBtn.addEventListener('click', closeWishlistDrawer);
    if (els.wishlistMoveAllBtn) els.wishlistMoveAllBtn.addEventListener('click', moveAllWishlistToCart);
    if (els.wishlistItems) {
      els.wishlistItems.addEventListener('click', (e) => {
        const moveBtn = e.target.closest('[data-wishlist-move]');
        if (moveBtn) {
          moveWishlistItemToCart(moveBtn.dataset.wishlistMove);
          return;
        }
        const removeBtn = e.target.closest('[data-wishlist-remove]');
        if (removeBtn) {
          removeFromWishlist(removeBtn.dataset.wishlistRemove);
          return;
        }
        const viewEl = e.target.closest('[data-wishlist-view]');
        if (viewEl) {
          closeWishlistDrawer();
          openQuickView(viewEl.dataset.wishlistView);
        }
      });
    }

    // Quick view modal events
    if (els.quickViewClose) els.quickViewClose.addEventListener('click', closeQuickView);
    if (els.quickViewBackdrop) els.quickViewBackdrop.addEventListener('click', closeQuickView);

    // Mobile drawer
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
    }

    // Promo code copy
    if (els.copyPromoBtn) {
      els.copyPromoBtn.addEventListener('click', () => {
        const code = 'LILAC15';
        if (navigator.clipboard) {
          navigator.clipboard.writeText(code).catch(() => {});
        }
        els.copyPromoBtn.textContent = 'Copied: LILAC15';
        showToast('Promo code LILAC15 copied to clipboard.');
        setTimeout(() => {
          els.copyPromoBtn.textContent = 'Copy Code: LILAC15';
        }, 2500);
      });
    }

    // Newsletter subscription
    if (els.newsletterForm) {
      const savedEmail = readStorage(STORAGE_KEYS.NEWSLETTER, null);
      if (savedEmail && els.newsletterFeedback) {
        els.newsletterFeedback.textContent = `You’re subscribed with ${savedEmail}. Welcome to the TANTANOES Atelier.`;
        els.newsletterFeedback.classList.add('is-success');
      }

      els.newsletterForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = els.newsletterEmail.value.trim();
        const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

        if (!emailValid) {
          els.newsletterFeedback.textContent = 'Please enter a valid email address.';
          els.newsletterFeedback.className = 'newsletter-feedback is-error';
          return;
        }

        writeStorage(STORAGE_KEYS.NEWSLETTER, email);
        els.newsletterFeedback.textContent = `Thank you — ${email} has been added to our private preview list.`;
        els.newsletterFeedback.className = 'newsletter-feedback is-success';
        els.newsletterEmail.value = '';
        showToast('Subscribed to TANTANOES Atelier.');
      });
    }

    // Keyboard Escape closes overlays
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeQuickView();
        closeMiniBag();
        closeWishlistDrawer();
      }
    });

    // Keep cart, wishlist & account state synchronized across navigation and tabs
    function refreshSharedCartAndWishlist() {
      const latestCart = readStorage(STORAGE_KEYS.CART, []);
      const latestWishlist = readStorage(STORAGE_KEYS.WISHLIST, []);
      state.cart = Array.isArray(latestCart) ? latestCart : [];
      state.wishlist = Array.isArray(latestWishlist) ? latestWishlist : [];
      syncBadges();
      syncUserAccountIndicator();
      renderMiniBag();
      renderWishlistDrawer();
      renderFeaturedSection();
      renderTrendingSection();
    }

    window.addEventListener('pageshow', (e) => {
      if (e && e.persisted) {
        const currentUser = readStorage(STORAGE_KEYS.USER, null);
        if (!currentUser || typeof currentUser.email !== 'string' || !currentUser.email.trim()) {
          window.location.replace('login.html');
          return;
        }
      }
      refreshSharedCartAndWishlist();
    });
    window.addEventListener('tantanoes:user-synced', syncUserAccountIndicator);
    window.addEventListener('storage', (e) => {
      if (
        e.key === STORAGE_KEYS.CART ||
        e.key === STORAGE_KEYS.WISHLIST ||
        e.key === STORAGE_KEYS.USER
      ) {
        refreshSharedCartAndWishlist();
      }
    });
  }

  /* ------------------------------------------------------------------
     Init
  ------------------------------------------------------------------ */
  function init() {
    renderCategories();
    renderFeaturedSection();
    renderTrendingSection();
    syncBadges();
    renderMiniBag();
    renderWishlistDrawer();
    syncUserAccountIndicator();
    bindEvents();

    if (window.location && window.location.hash === '#wishlist') {
      openWishlistDrawer();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
