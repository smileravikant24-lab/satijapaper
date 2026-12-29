import { state }                        from './state.js';
import { onAuth, fetchOrCreateProfile, getSessionRemainingMs, logout } from './services/auth.service.js?v=20261205_sess1';
import {
  handleLogin, handleLogout, forgotPass, togglePwd,
  showLoginScreen, showCheckingSession, showAuthError
}                                       from './ui/login.view.js?v=20261205_sess1';
import {
  initAuthShield,
  generateLoginCaptcha,
  clearFailuresOnSuccess,
  recordFailedAttempt,
  renderLockUI
}                                       from './security/auth-shield.js?v=20261205_noblock1';

// Expose login handlers to window for inline onclicks in index.html
Object.assign(window, {
  handleLogin,
  handleLogout,
  forgotPass,
  togglePwd,
  refreshLoginCaptcha: generateLoginCaptcha
});

let _preserveAuthError = false;
let _sessionExpiredNotice = false;

initAuthShield();
showCheckingSession();

// Cross-tab logout enforcement
window.addEventListener('storage', e => {
  if (e.key === '_sp_sm_logout_ts' && state.curUser) {
    handleLogout();
  }
});

onAuth(async fbUser => {
  if (!fbUser) {
    state.curUser = null;
    showLoginScreen({ keepMessages: _preserveAuthError || _sessionExpiredNotice });
    if (_sessionExpiredNotice) {
      showAuthError('Session expired. Please sign in again.');
      _sessionExpiredNotice = false;
    }
    _preserveAuthError = false;
    renderLockUI();
    return;
  }
  try {
    const fbSignInMs = fbUser.metadata?.lastSignInTime ? Date.parse(fbUser.metadata.lastSignInTime) : NaN;
    if (getSessionRemainingMs(fbUser.email, fbSignInMs) <= 0) {
      _sessionExpiredNotice = true;
      await logout();
      return;
    }
    const profile = await fetchOrCreateProfile(fbUser);
    clearFailuresOnSuccess();
    // Dynamically load the dashboard application ONLY after login & authorization are verified!
    const { startDashboard } = await import('./app.js?v=20261229_masters1');
    startDashboard(profile);
  } catch (err) {
    console.error('Authorization denied:', err);
    _preserveAuthError = true;
    recordFailedAttempt(fbUser.email || '', err?.reason || 'UNAUTHORIZED_ACCOUNT_ACCESS');
    showLoginScreen({ keepMessages: true });
    showAuthError(err?.message || 'Access denied. Contact Administrator.');
    renderLockUI();
  }
});
