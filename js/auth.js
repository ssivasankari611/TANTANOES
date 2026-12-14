/**
 * TANTANOES — Authentication Module (Demo Frontend Only)
 * Handles Login & Registration form switching, field validation (email & Indian mobile),
 * show/hide password toggles, LocalStorage persistence, and redirect to index.html.
 */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    USERS: 'tantanoes_users',
    CURRENT_USER: 'tantanoes_user',
    REMEMBERED_EMAIL: 'tantanoes_remembered_email'
  };

  const REGEX = {
    EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    INDIAN_MOBILE: /^(?:\+91|0)?([6-9]\d{9})$/
  };

  const els = {
    tabLogin: document.getElementById('tabLogin'),
    tabRegister: document.getElementById('tabRegister'),
    loginForm: document.getElementById('loginForm'),
    registerForm: document.getElementById('registerForm'),
    switchToRegisterBtn: document.getElementById('switchToRegisterBtn'),
    switchToLoginBtn: document.getElementById('switchToLoginBtn'),
    authAlert: document.getElementById('authAlert'),
    activeSessionBanner: document.getElementById('activeSessionBanner'),
    activeSessionName: document.getElementById('activeSessionName'),
    signOutBtn: document.getElementById('signOutBtn'),
    signOutModal: document.getElementById('signOutModal'),
    signOutModalBackdrop: document.getElementById('signOutModalBackdrop'),
    cancelSignOutBtn: document.getElementById('cancelSignOutBtn'),
    confirmSignOutBtn: document.getElementById('confirmSignOutBtn'),
    signOutPromptBody: document.getElementById('signOutPromptBody'),
    signOutSuccessBody: document.getElementById('signOutSuccessBody'),

    loginEmail: document.getElementById('loginEmail'),
    loginPassword: document.getElementById('loginPassword'),
    loginEmailError: document.getElementById('loginEmailError'),
    loginPasswordError: document.getElementById('loginPasswordError'),
    rememberMe: document.getElementById('rememberMe'),
    forgotPasswordLink: document.getElementById('forgotPasswordLink'),

    regName: document.getElementById('regName'),
    regEmail: document.getElementById('regEmail'),
    regMobile: document.getElementById('regMobile'),
    regPassword: document.getElementById('regPassword'),
    regConfirmPassword: document.getElementById('regConfirmPassword'),
    regNameError: document.getElementById('regNameError'),
    regEmailError: document.getElementById('regEmailError'),
    regMobileError: document.getElementById('regMobileError'),
    regPasswordError: document.getElementById('regPasswordError'),
    regConfirmPasswordError: document.getElementById('regConfirmPasswordError')
  };

  /* ------------------------------------------------------------------
     LocalStorage Helpers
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

  /* ------------------------------------------------------------------
     UI Feedback Helpers
  ------------------------------------------------------------------ */
  function showAlert(message, type) {
    if (!els.authAlert) return;
    els.authAlert.textContent = message;
    els.authAlert.className = `auth-alert is-${type || 'info'}`;
    els.authAlert.hidden = false;
  }

  function clearAlert() {
    if (!els.authAlert) return;
    els.authAlert.hidden = true;
    els.authAlert.textContent = '';
    els.authAlert.className = 'auth-alert';
  }

  function setFieldError(inputEl, errorEl, message) {
    if (errorEl) errorEl.textContent = message || '';
    if (inputEl) {
      inputEl.classList.toggle('is-invalid', Boolean(message));
      inputEl.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
  }

  function clearFormErrors(pairs) {
    pairs.forEach(([inputEl, errorEl]) => setFieldError(inputEl, errorEl, ''));
  }

  function getLoginFieldPairs() {
    return [
      [els.loginEmail, els.loginEmailError],
      [els.loginPassword, els.loginPasswordError]
    ];
  }

  function getRegisterFieldPairs() {
    return [
      [els.regName, els.regNameError],
      [els.regEmail, els.regEmailError],
      [els.regMobile, els.regMobileError],
      [els.regPassword, els.regPasswordError],
      [els.regConfirmPassword, els.regConfirmPasswordError]
    ];
  }

  /* ------------------------------------------------------------------
     Mode Switching & Password Visibility
  ------------------------------------------------------------------ */
  function switchMode(mode, preserveAlert) {
    const isRegister = mode === 'register';

    if (els.loginForm) els.loginForm.hidden = isRegister;
    if (els.registerForm) els.registerForm.hidden = !isRegister;

    if (els.tabLogin) {
      els.tabLogin.classList.toggle('is-active', !isRegister);
      els.tabLogin.setAttribute('aria-selected', String(!isRegister));
    }
    if (els.tabRegister) {
      els.tabRegister.classList.toggle('is-active', isRegister);
      els.tabRegister.setAttribute('aria-selected', String(isRegister));
    }

    clearFormErrors(getLoginFieldPairs());
    clearFormErrors(getRegisterFieldPairs());

    if (!preserveAlert) {
      clearAlert();
    }
  }

  function bindPasswordToggles() {
    document.querySelectorAll('[data-toggle-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.toggleTarget);
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.textContent = show ? 'Hide' : 'Show';
        btn.setAttribute('aria-pressed', String(show));
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    });
  }

  /* ------------------------------------------------------------------
     Validation Helpers
  ------------------------------------------------------------------ */
  function normalizeIndianMobile(rawValue) {
    const compact = rawValue.replace(/[\s()-]/g, '');
    const match = compact.match(REGEX.INDIAN_MOBILE);
    return match ? `+91 ${match[1]}` : null;
  }

  function validateLogin() {
    const email = els.loginEmail.value.trim();
    const password = els.loginPassword.value;
    let valid = true;

    clearFormErrors(getLoginFieldPairs());

    if (!email) {
      setFieldError(els.loginEmail, els.loginEmailError, 'Email address is required.');
      valid = false;
    } else if (!REGEX.EMAIL.test(email)) {
      setFieldError(els.loginEmail, els.loginEmailError, 'Please enter a valid email address.');
      valid = false;
    }

    if (!password) {
      setFieldError(els.loginPassword, els.loginPasswordError, 'Password is required.');
      valid = false;
    }

    return valid;
  }

  function validateRegistration() {
    const name = els.regName.value.trim();
    const email = els.regEmail.value.trim();
    const mobileRaw = els.regMobile.value.trim();
    const password = els.regPassword.value;
    const confirmPassword = els.regConfirmPassword.value;
    let valid = true;

    clearFormErrors(getRegisterFieldPairs());

    if (!name || name.length < 2) {
      setFieldError(els.regName, els.regNameError, 'Please enter your full name (min. 2 characters).');
      valid = false;
    }

    if (!email) {
      setFieldError(els.regEmail, els.regEmailError, 'Email address is required.');
      valid = false;
    } else if (!REGEX.EMAIL.test(email)) {
      setFieldError(els.regEmail, els.regEmailError, 'Please enter a valid email address.');
      valid = false;
    }

    if (!mobileRaw) {
      setFieldError(els.regMobile, els.regMobileError, 'Mobile number is required.');
      valid = false;
    } else if (!normalizeIndianMobile(mobileRaw)) {
      setFieldError(
        els.regMobile,
        els.regMobileError,
        'Enter a valid 10-digit Indian mobile number (starts with 6–9).'
      );
      valid = false;
    }

    if (!password) {
      setFieldError(els.regPassword, els.regPasswordError, 'Password is required.');
      valid = false;
    } else if (password.length < 6) {
      setFieldError(
        els.regPassword,
        els.regPasswordError,
        'Password must be at least 6 characters long.'
      );
      valid = false;
    }

    if (!confirmPassword) {
      setFieldError(els.regConfirmPassword, els.regConfirmPasswordError, 'Please confirm your password.');
      valid = false;
    } else if (confirmPassword !== password) {
      setFieldError(
        els.regConfirmPassword,
        els.regConfirmPasswordError,
        'Passwords do not match.'
      );
      valid = false;
    }

    return valid;
  }

  /* ------------------------------------------------------------------
     Handlers: Registration, Login, Session & Forgot Password
  ------------------------------------------------------------------ */
  function handleRegisterSubmit(event) {
    event.preventDefault();
    clearAlert();

    if (!validateRegistration()) {
      showAlert('Please review the highlighted fields before creating your account.', 'error');
      return;
    }

    const name = els.regName.value.trim();
    const email = els.regEmail.value.trim().toLowerCase();
    const mobile = normalizeIndianMobile(els.regMobile.value.trim());
    const password = els.regPassword.value;

    const users = readStorage(STORAGE_KEYS.USERS, []);
    const duplicate = users.some((u) => u.email.toLowerCase() === email);

    if (duplicate) {
      setFieldError(
        els.regEmail,
        els.regEmailError,
        'An account with this email is already registered.'
      );
      showAlert('This email already exists in our demo store. Please sign in instead.', 'error');
      return;
    }

    const newUser = {
      id: 'usr-' + Date.now(),
      name,
      email,
      mobile,
      password,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    writeStorage(STORAGE_KEYS.USERS, users);

    els.registerForm.reset();
    if (els.loginEmail) els.loginEmail.value = email;
    if (els.loginPassword) els.loginPassword.value = '';

    switchMode('login', true);
    showAlert(
      `Account created for ${name}. Please sign in with your email and password.`,
      'success'
    );
  }

  function handleLoginSubmit(event) {
    event.preventDefault();
    clearAlert();

    if (!validateLogin()) {
      showAlert('Please enter a valid email address and password.', 'error');
      return;
    }

    const email = els.loginEmail.value.trim().toLowerCase();
    const password = els.loginPassword.value;
    const remember = Boolean(els.rememberMe && els.rememberMe.checked);

    const users = readStorage(STORAGE_KEYS.USERS, []);
    const matchedUser = users.find((u) => u.email.toLowerCase() === email);

    if (!matchedUser) {
      setFieldError(els.loginEmail, els.loginEmailError, 'No account found for this email.');
      showAlert(
        'No registered demo account matches this email. Please create an account first.',
        'error'
      );
      return;
    }

    if (matchedUser.password !== password) {
      setFieldError(els.loginPassword, els.loginPasswordError, 'Incorrect password.');
      showAlert('The password you entered is incorrect. Please try again.', 'error');
      return;
    }

    const sessionUser = {
      id: matchedUser.id,
      name: matchedUser.name,
      email: matchedUser.email,
      mobile: matchedUser.mobile,
      remembered: remember,
      loggedInAt: new Date().toISOString()
    };

    writeStorage(STORAGE_KEYS.CURRENT_USER, sessionUser);

    if (remember) {
      writeStorage(STORAGE_KEYS.REMEMBERED_EMAIL, matchedUser.email);
    } else {
      removeStorage(STORAGE_KEYS.REMEMBERED_EMAIL);
    }

    syncSessionBanner();
    showAlert(`Welcome back, ${matchedUser.name}! Redirecting to TANTANOES...`, 'success');

    setTimeout(() => {
      window.location.href = 'index.html';
    }, 850);
  }

  function handleForgotPassword() {
    clearFormErrors(getLoginFieldPairs());
    const email = els.loginEmail ? els.loginEmail.value.trim().toLowerCase() : '';

    if (!email || !REGEX.EMAIL.test(email)) {
      setFieldError(
        els.loginEmail,
        els.loginEmailError,
        'Enter your registered email to receive demo reset instructions.'
      );
      showAlert('Please enter your email address first, then click Forgot password.', 'info');
      if (els.loginEmail) els.loginEmail.focus();
      return;
    }

    const users = readStorage(STORAGE_KEYS.USERS, []);
    const found = users.find((u) => u.email.toLowerCase() === email);

    if (!found) {
      showAlert(
        'Demo mode: No local account is registered under that email yet. Use Create Account to register.',
        'info'
      );
      return;
    }

    showAlert(
      `Demo mode: If this were connected to a backend, a password reset link would be sent to ${email}.`,
      'info'
    );
  }

  function syncSessionBanner() {
    if (!els.activeSessionBanner) return;
    const currentUser = readStorage(STORAGE_KEYS.CURRENT_USER, null);

    if (currentUser && currentUser.name) {
      els.activeSessionName.textContent = `${currentUser.name} (${currentUser.email})`;
      els.activeSessionBanner.hidden = false;
    } else {
      els.activeSessionBanner.hidden = true;
    }
  }

  function restoreRememberedEmail() {
    const rememberedEmail = readStorage(STORAGE_KEYS.REMEMBERED_EMAIL, '');
    if (rememberedEmail && els.loginEmail) {
      els.loginEmail.value = rememberedEmail;
      if (els.rememberMe) els.rememberMe.checked = true;
    }
  }

  /* ------------------------------------------------------------------
     Event Wiring & Init
  ------------------------------------------------------------------ */
  function bindClearOnInput(pairs) {
    pairs.forEach(([inputEl, errorEl]) => {
      if (!inputEl) return;
      inputEl.addEventListener('input', () => {
        if (inputEl.classList.contains('is-invalid')) {
          setFieldError(inputEl, errorEl, '');
        }
      });
    });
  }

  function openSignOutModal() {
    if (!els.signOutModal) return;
    if (els.signOutPromptBody) els.signOutPromptBody.hidden = false;
    if (els.signOutSuccessBody) els.signOutSuccessBody.hidden = true;
    els.signOutModal.hidden = false;
    els.signOutModal.classList.add('is-open');
    els.signOutModal.setAttribute('aria-hidden', 'false');
    if (els.cancelSignOutBtn && els.cancelSignOutBtn.focus) {
      els.cancelSignOutBtn.focus();
    }
  }

  function closeSignOutModal() {
    if (!els.signOutModal) return;
    els.signOutModal.classList.remove('is-open');
    els.signOutModal.setAttribute('aria-hidden', 'true');
    els.signOutModal.hidden = true;
  }

  function performSignOut() {
    // Clear ONLY authentication session; preserve cart, wishlist, and orders
    removeStorage(STORAGE_KEYS.CURRENT_USER);
    syncSessionBanner();
    if (els.signOutPromptBody) els.signOutPromptBody.hidden = true;
    if (els.signOutSuccessBody) els.signOutSuccessBody.hidden = false;
    showAlert('You have signed out successfully!', 'success');

    setTimeout(() => {
      closeSignOutModal();
      window.location.href = 'login.html';
    }, 850);
  }

  function bindEvents() {
    if (els.tabLogin) els.tabLogin.addEventListener('click', () => switchMode('login'));
    if (els.tabRegister) els.tabRegister.addEventListener('click', () => switchMode('register'));
    if (els.switchToRegisterBtn) {
      els.switchToRegisterBtn.addEventListener('click', () => switchMode('register'));
    }
    if (els.switchToLoginBtn) {
      els.switchToLoginBtn.addEventListener('click', () => switchMode('login'));
    }

    if (els.loginForm) els.loginForm.addEventListener('submit', handleLoginSubmit);
    if (els.registerForm) els.registerForm.addEventListener('submit', handleRegisterSubmit);
    if (els.forgotPasswordLink) {
      els.forgotPasswordLink.addEventListener('click', handleForgotPassword);
    }

    if (els.signOutBtn) {
      els.signOutBtn.addEventListener('click', openSignOutModal);
    }
    if (els.cancelSignOutBtn) {
      els.cancelSignOutBtn.addEventListener('click', closeSignOutModal);
    }
    if (els.signOutModalBackdrop) {
      els.signOutModalBackdrop.addEventListener('click', closeSignOutModal);
    }
    if (els.confirmSignOutBtn) {
      els.confirmSignOutBtn.addEventListener('click', performSignOut);
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && els.signOutModal && !els.signOutModal.hidden) {
        closeSignOutModal();
      }
    });

    bindClearOnInput(getLoginFieldPairs());
    bindClearOnInput(getRegisterFieldPairs());
    bindPasswordToggles();
  }

  function init() {
    restoreRememberedEmail();
    syncSessionBanner();
    bindEvents();

    if (window.location.hash === '#register') {
      switchMode('register');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
