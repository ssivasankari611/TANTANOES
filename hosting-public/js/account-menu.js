/**
 * TANTANOES — Shared Profile Menu & Sign-Out Confirmation Controller
 * Keeps navigation consistent across index.html, cart.html, and checkout.html:
 * clicking #accountIndicator opens a profile popup (Sign Out when logged in,
 * Sign In link when signed out) instead of redirecting or signing out immediately.
 */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    USER: 'tantanoes_user'
  };

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.USER);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initAccountMenu() {
    const accountBtn = document.getElementById('accountIndicator');
    if (!accountBtn) return;

    const container = accountBtn.parentElement || document.body;

    // Create profile popup near the profile icon
    let dropdown = document.getElementById('profileDropdown');
    if (!dropdown) {
      dropdown = document.createElement('div');
      dropdown.id = 'profileDropdown';
      dropdown.className = 'profile-dropdown';
      dropdown.setAttribute('role', 'region');
      dropdown.setAttribute('aria-label', 'Account Menu');
      dropdown.hidden = true;
      container.appendChild(dropdown);
    }

    // Create confirmation modal once in body
    let modal = document.getElementById('signOutModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'signOutModal';
      modal.className = 'modal confirm-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-hidden', 'true');
      modal.setAttribute('aria-labelledby', 'signOutModalTitle');
      modal.hidden = true;
      modal.innerHTML = `
        <div class="modal-backdrop" id="signOutModalBackdrop"></div>
        <div class="confirm-modal-dialog">
          <div class="confirm-modal-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </div>
          <div id="signOutPromptBody">
            <h2 id="signOutModalTitle">Are you sure you want to sign out?</h2>
            <p>
              Your shopping bag, saved wishlist items, and placed orders will stay saved on this browser.
            </p>
            <div class="confirm-modal-actions">
              <button type="button" class="btn btn-outline" id="cancelSignOutBtn">
                Cancel
              </button>
              <button type="button" class="btn btn-primary" id="confirmSignOutBtn">
                Yes, Sign Out
              </button>
            </div>
          </div>
          <div id="signOutSuccessBody" hidden>
            <h2 id="signOutSuccessMsg">You have signed out successfully!</h2>
            <p>Redirecting you to the login page...</p>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const modalBackdrop = document.getElementById('signOutModalBackdrop');
    const cancelBtn = document.getElementById('cancelSignOutBtn');
    const confirmBtn = document.getElementById('confirmSignOutBtn');
    const promptBody = document.getElementById('signOutPromptBody');
    const successBody = document.getElementById('signOutSuccessBody');

    function syncIndicator() {
      const user = getCurrentUser();
      if (user && user.name) {
        accountBtn.title = `Account: ${user.name}`;
        accountBtn.classList.add('is-signed-in');
      } else {
        accountBtn.title = 'Sign In / Account';
        accountBtn.classList.remove('is-signed-in');
      }
    }

    function renderDropdown() {
      const user = getCurrentUser();
      if (user && user.name) {
        dropdown.innerHTML = `
          <div class="profile-dropdown-header">
            <span class="profile-dropdown-status">Signed in</span>
            <strong>${escapeHtml(user.name)}</strong>
            <span>${escapeHtml(user.email || '')}</span>
          </div>
          <div class="profile-dropdown-actions">
            <a href="orders.html" class="profile-menu-btn profile-orders-link" id="profileOrdersLink">
              Order History
            </a>
            <button type="button" class="profile-menu-btn profile-signout-btn" id="profileSignOutBtn">
              Sign Out
            </button>
          </div>
        `;
      } else {
        dropdown.innerHTML = `
          <div class="profile-dropdown-header">
            <span class="profile-dropdown-status">Account</span>
            <strong>Guest Shopper</strong>
            <span>Sign in to access your account</span>
          </div>
          <div class="profile-dropdown-actions">
            <a href="login.html" class="btn btn-primary btn-full profile-signin-link">
              Sign In / Create Account
            </a>
          </div>
        `;
      }
    }

    function openDropdown() {
      renderDropdown();
      dropdown.hidden = false;
      dropdown.classList.add('is-open');
      accountBtn.setAttribute('aria-expanded', 'true');
    }

    function closeDropdown() {
      dropdown.hidden = true;
      dropdown.classList.remove('is-open');
      accountBtn.setAttribute('aria-expanded', 'false');
    }

    function openSignOutModal() {
      closeDropdown();
      if (promptBody) promptBody.hidden = false;
      if (successBody) successBody.hidden = true;
      modal.hidden = false;
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      if (cancelBtn && cancelBtn.focus) cancelBtn.focus();
    }

    function closeSignOutModal() {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      modal.hidden = true;
    }

    function showToastIfAvailable(msg) {
      const toastContainer = document.getElementById('toastContainer');
      if (!toastContainer) return;
      const toast = document.createElement('div');
      toast.className = 'toast is-visible';
      toast.textContent = msg;
      toastContainer.appendChild(toast);
      setTimeout(() => {
        if (toast.remove) toast.remove();
      }, 2600);
    }

    async function confirmSignOut() {
      // Clear ONLY Firebase Auth & UI display cache; preserve cart, wishlist & saved orders
      if (confirmBtn) confirmBtn.disabled = true;
      const fb = typeof window !== 'undefined' ? window.TantanoesFirebase : null;
      if (fb && typeof fb.markSignOutTransition === 'function') {
        fb.markSignOutTransition(true);
      }

      try {
        if (fb && fb.services && fb.services.auth && fb.services.auth.isFirebaseAuthReady()) {
          await fb.services.auth.signOutFirebaseUser();
        }
      } catch {
        // Fallback to clearing local display session below
      }

      try {
        localStorage.removeItem(STORAGE_KEYS.USER);
        localStorage.removeItem('tantanoes_users');
      } catch {
        // Ignore storage error gracefully
      }

      syncIndicator();
      if (promptBody) promptBody.hidden = true;
      if (successBody) successBody.hidden = false;
      showToastIfAvailable('You have signed out successfully!');

      setTimeout(() => {
        window.location.replace('login.html');
      }, 850);
    }

    accountBtn.setAttribute('aria-haspopup', 'true');
    accountBtn.setAttribute('aria-expanded', 'false');

    accountBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (dropdown.hidden) {
        openDropdown();
      } else {
        closeDropdown();
      }
    });

    dropdown.addEventListener('click', (e) => {
      const signOutBtn = e.target.closest ? e.target.closest('#profileSignOutBtn') : null;
      if (signOutBtn) {
        openSignOutModal();
      }
    });

    if (cancelBtn) cancelBtn.addEventListener('click', closeSignOutModal);
    if (modalBackdrop) modalBackdrop.addEventListener('click', closeSignOutModal);
    if (confirmBtn) confirmBtn.addEventListener('click', confirmSignOut);

    document.addEventListener('click', (e) => {
      if (
        !dropdown.hidden &&
        e.target !== accountBtn &&
        !(accountBtn.contains && accountBtn.contains(e.target)) &&
        !(dropdown.contains && dropdown.contains(e.target))
      ) {
        closeDropdown();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!dropdown.hidden) closeDropdown();
        if (!modal.hidden) closeSignOutModal();
      }
    });

    window.addEventListener('pageshow', () => {
      closeDropdown();
      syncIndicator();
    });
    window.addEventListener('tantanoes:user-synced', syncIndicator);
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEYS.USER) syncIndicator();
    });

    syncIndicator();
  }

  document.addEventListener('DOMContentLoaded', initAccountMenu);
})();
