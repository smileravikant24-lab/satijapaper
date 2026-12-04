import { $ }                              from './dom.js';
import { login, resetPassword, logout }   from '../services/auth.service.js?v=20261204_sec1';
import { showToast }                      from './dom.js';
import {
  assertCanAttemptLogin,
  recordFailedAttempt,
  recordResetAttempt,
  renderLockUI
}                                         from '../security/auth-shield.js?v=20261204_sec1';

// ---- Status messages -----------------------------------------------------

function showError(msg){
  if ($('loginErrorMsg')) {
    $('loginErrorMsg').textContent = msg;
  } else if ($('loginError')) {
    $('loginError').textContent = msg;
  }
  $('loginError')?.classList.add('show');
  $('loginSuccess')?.classList.remove('show');
}
export const showAuthError = showError;

function showSuccess(msg){
  if ($('loginSuccessMsg')) {
    $('loginSuccessMsg').textContent = msg;
  } else if ($('loginSuccess')) {
    $('loginSuccess').textContent = msg;
  }
  $('loginSuccess')?.classList.add('show');
  $('loginError')?.classList.remove('show');
}
function clearMessages(){
  $('loginError')?.classList.remove('show');
  $('loginSuccess')?.classList.remove('show');
}
function setLoading(on){
  const b = $('loginBtn');
  if (!b) return;
  b.disabled = on;
  b.innerHTML = on
    ? '<i class="fas fa-circle-notch fa-spin"></i> Signing in...'
    : 'Sign In <i class="fas fa-arrow-right"></i>';
}

// ---- Public actions ------------------------------------------------------

export async function handleLogin(e){
  if (e && e.preventDefault) e.preventDefault();
  clearMessages();

  const userField = $('loginUser') || $('loginEmail');
  const passField = $('loginPass');
  const email = userField ? userField.value.trim() : '';
  const pass  = passField ? passField.value : '';

  try {
    assertCanAttemptLogin(email);
  } catch (shieldErr) {
    showError(shieldErr.message);
    return;
  }

  if (!email || !pass){ showError('Enter email and password.'); return; }
  setLoading(true);
  try {
    await login(email, pass);
  } catch(err){
    setLoading(false);
    const code = err.code || '';
    const st = recordFailedAttempt(email, code || 'LOGIN_FAILED');
    let msg = 'Invalid email or password.';
    if (st.lockedUntil && Date.now() < st.lockedUntil){
      msg = `Security Lockout activated after failed attempts. Wait before trying again.`;
    } else if (code === 'auth/too-many-requests'){
      msg = 'Too many attempts detected by server. Security lockout active.';
    } else if (code === 'auth/network-request-failed'){
      msg = 'Network connection error. Please check your internet.';
    } else if (st.fails === 1) {
      msg = 'Invalid email or password. (2nd wrong attempt will activate CAPTCHA)';
    } else if (st.fails === 2) {
      msg = 'Invalid email or password. Next wrong attempt triggers Security Lockout.';
    } else if (err.message && !err.message.includes('Firebase:')) {
      msg = err.message;
    }
    showError(msg);
  }
}

export async function forgotPass(e){
  if (e && e.preventDefault) e.preventDefault();
  const userField = $('loginUser') || $('loginEmail');
  const email = userField ? userField.value.trim() : '';
  if (!email){ showError('Enter your email first.'); return; }
  try {
    recordResetAttempt(email);
    await resetPassword(email);
    showSuccess('If an account exists for this email, a reset link has been sent.');
  } catch(err){
    let msg = err.message || 'Could not send reset email.';
    if (err.code === 'auth/user-not-found') {
      showSuccess('If an account exists for this email, a reset link has been sent.');
      return;
    }
    if (err.code === 'auth/too-many-requests') msg = 'Too many reset requests. Try again later.';
    showError(msg);
  }
}

export async function handleLogout(){
  await logout();
  showToast('Signed out.', 'info');
}

export function togglePwd(){
  const input = $('loginPass');
  const eye   = $('pwdEye');
  if (!input || !eye) return;
  if (input.type === 'password'){
    input.type = 'text';
    eye.className = 'fas fa-eye-slash';
  } else {
    input.type = 'password';
    eye.className = 'fas fa-eye';
  }
}

/** Reset the login overlay to its initial empty state. */
export function showLoginScreen(opts){
  const app = $('appContainer');
  if (app) { app.innerHTML = ''; app.classList.remove('visible'); }
  const modals = $('modalContainer');
  if (modals) modals.innerHTML = '';
  $('loginOverlay')?.classList.remove('hidden');
  if ($('loginForm')) $('loginForm').style.display = '';
  if ($('loadingState')) $('loadingState').style.display = 'none';

  const userField = $('loginUser') || $('loginEmail');
  if (userField && !opts?.keepMessages) userField.value = '';
  if ($('loginPass')) $('loginPass').value = '';

  setLoading(false);
  if (!opts?.keepMessages) clearMessages();
  renderLockUI();
}

/** Switch from form view to spinner ("checking session"). */
export function showCheckingSession(){
  if ($('loginForm')) $('loginForm').style.display = 'none';
  if ($('loadingState')) $('loadingState').style.display = '';
}

const _loginUser = $('loginUser') || $('loginEmail');
const _loginPass = $('loginPass');
const _loginCap  = $('loginCaptchaInput');
const _onEnter = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    handleLogin();
  }
};
if (_loginUser) _loginUser.addEventListener('keypress', _onEnter);
if (_loginPass) _loginPass.addEventListener('keypress', _onEnter);
if (_loginCap)  _loginCap.addEventListener('keypress', _onEnter);

const _loginForm = $('loginForm');
if (_loginForm) {
  _loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleLogin();
  });
}
