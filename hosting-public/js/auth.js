/**
 * TANTANOES — Firebase Authentication Controller (Login & Registration Page)
 *
 * Manages Login & Registration mode switching, field validation, Firebase
 * Email/Password registration + `users/{uid}` Firestore profile creation,
 * session persistence (`browserLocalPersistence` / `browserSessionPersistence`),
 * password reset email, and automatic redirect when already authenticated.
 */

import {
  registerWithEmail,
  signInWithEmail,
  requestPasswordReset,
  waitForAuthReady,
  hydrateSignedInUserProfile,
  clearSafeUserDisplayCache,
  mapAuthErrorMessage
} from './firebase/auth-service.js';

const STORAGE_KEYS = {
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

let isAuthTransitioning = false;

/* ------------------------------------------------------------------
   Storage Helpers (Non-sensitive Remembered Email Only)
------------------------------------------------------------------ */
function readRememberedEmail() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REMEMBERED_EMAIL);
    return raw ? JSON.parse(raw) : '';
  } catch {
    return '';
  }
}

function writeRememberedEmail(email) {
  try {
    localStorage.setItem(STORAGE_KEYS.REMEMBERED_EMAIL, JSON.stringify(email));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function removeRememberedEmail() {
  try {
    localStorage.removeItem(STORAGE_KEYS.REMEMBERED_EMAIL);
  } catch {
    // Ignore storage errors gracefully
  }
}

function revealAuthPage() {
  if (typeof window !== 'undefined') {
    window.__TANTANOES_AUTH_RESOLVED = true;
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.style.visibility = '';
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

function setSubmitBusy(formEl, busy, busyLabel, idleLabel) {
  const btn = formEl ? formEl.querySelector('button[type="submit"]') : null;
  if (!btn) return;
  btn.disabled = Boolean(busy);
  btn.textContent = busy ? busyLabel : idleLabel;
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
   Handlers: Firebase Registration, Login, Session & Password Reset
------------------------------------------------------------------ */
async function handleRegisterSubmit(event) {
  event.preventDefault();
  if (isAuthTransitioning) return;
  clearAlert();

  if (!validateRegistration()) {
    showAlert('Please review the highlighted fields before creating your account.', 'error');
    return;
  }

  const name = els.regName.value.trim();
  const email = els.regEmail.value.trim().toLowerCase();
  const mobile = normalizeIndianMobile(els.regMobile.value.trim());
  const password = els.regPassword.value;

  isAuthTransitioning = true;
  setSubmitBusy(els.registerForm, true, 'Creating Account...', 'Create Account');

  try {
    await registerWithEmail({
      name,
      email,
      mobile,
      password,
      autoSignOutAfterCreate: true
    });

    els.registerForm.reset();
    if (els.loginEmail) els.loginEmail.value = email;
    if (els.loginPassword) els.loginPassword.value = '';

    switchMode('login', true);
    showAlert(
      `Account created for ${name}. Please sign in with your email and password.`,
      'success'
    );
  } catch (err) {
    const code = err && err.code ? err.code : '';
    const friendlyMsg = mapAuthErrorMessage(err, 'Unable to create your account right now.');

    if (code === 'auth/email-already-in-use' || code === 'auth/invalid-email') {
      setFieldError(els.regEmail, els.regEmailError, friendlyMsg);
    } else if (code === 'auth/weak-password') {
      setFieldError(els.regPassword, els.regPasswordError, friendlyMsg);
    }
    showAlert(friendlyMsg, 'error');
  } finally {
    setSubmitBusy(els.registerForm, false, 'Creating Account...', 'Create Account');
    isAuthTransitioning = false;
  }
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  if (isAuthTransitioning) return;
  clearAlert();

  if (!validateLogin()) {
    showAlert('Please enter a valid email address and password.', 'error');
    return;
  }

  const email = els.loginEmail.value.trim().toLowerCase();
  const password = els.loginPassword.value;
  const remember = Boolean(els.rememberMe && els.rememberMe.checked);

  isAuthTransitioning = true;
  setSubmitBusy(els.loginForm, true, 'Signing In...', 'Sign In');

  try {
    const { user, profile } = await signInWithEmail({ email, password, remember });

    if (remember) {
      writeRememberedEmail(email);
    } else {
      removeRememberedEmail();
    }

    const displayName =
      (profile && profile.name) || user.displayName || email.split('@')[0];

    showAlert(`Welcome back, ${displayName}! Redirecting to TANTANOES...`, 'success');

    setTimeout(() => {
      window.location.replace('index.html');
    }, 650);
  } catch (err) {
    const code = err && err.code ? err.code : '';
    const friendlyMsg = mapAuthErrorMessage(err, 'Sign in failed. Please verify your credentials.');

    if (code === 'auth/invalid-email' || code === 'auth/user-not-found') {
      setFieldError(els.loginEmail, els.loginEmailError, friendlyMsg);
    } else if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      setFieldError(els.loginPassword, els.loginPasswordError, friendlyMsg);
    }
    showAlert(friendlyMsg, 'error');
    setSubmitBusy(els.loginForm, false, 'Signing In...', 'Sign In');
    isAuthTransitioning = false;
  }
}

async function handleForgotPassword() {
  clearFormErrors(getLoginFieldPairs());
  const email = els.loginEmail ? els.loginEmail.value.trim().toLowerCase() : '';

  if (!email || !REGEX.EMAIL.test(email)) {
    setFieldError(
      els.loginEmail,
      els.loginEmailError,
      'Enter your registered email to receive password reset instructions.'
    );
    showAlert('Please enter your email address first, then click Forgot password.', 'info');
    if (els.loginEmail) els.loginEmail.focus();
    return;
  }

  try {
    await requestPasswordReset(email);
    showAlert(
      `If an account exists for ${email}, a password reset link has been sent to your inbox.`,
      'success'
    );
  } catch (err) {
    showAlert(mapAuthErrorMessage(err, 'Unable to send password reset email right now.'), 'error');
  }
}

async function redirectIfAuthenticated() {
  if (isAuthTransitioning) return false;
  try {
    const activeUser = await waitForAuthReady();
    if (activeUser && !isAuthTransitioning) {
      await hydrateSignedInUserProfile(activeUser);
      window.location.replace('index.html');
      return true;
    }
    clearSafeUserDisplayCache();
    revealAuthPage();
    return false;
  } catch {
    clearSafeUserDisplayCache();
    revealAuthPage();
    return false;
  }
}

function restoreRememberedEmail() {
  const rememberedEmail = readRememberedEmail();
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

  window.addEventListener('pageshow', (e) => {
    if (e && e.persisted && !isAuthTransitioning) {
      redirectIfAuthenticated();
    }
  });

  bindClearOnInput(getLoginFieldPairs());
  bindClearOnInput(getRegisterFieldPairs());
  bindPasswordToggles();
}

async function init() {
  restoreRememberedEmail();
  bindEvents();

  if (window.location.hash === '#register') {
    switchMode('register');
  }

  await redirectIfAuthenticated();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
