/**
 * System Master — Active Attacker Defense & Brute-Force Shield
 * Protects login against brute-force, automated bots, URL bypass probes,
 * DevTools/storage tampering, and dispatches real-time security alerts.
 */
import { SECURITY_ALERT_URL } from '../config.js?v=20261204_sec1';

const STORAGE_KEY_A = '_sp_sm_sec_v1';
const STORAGE_KEY_B = '_sp_sm_sec_chk';
const SALT          = 'SP#Master!2026$Shield';
const MAX_HARD_FAIL = 8;

let _timerId       = null;
let _formLoadedAt  = Date.now();
let _lastSubmitAt  = 0;
let _captchaCode   = '';
let _cachedIpInfo  = null;
let _guardBound    = false;

function _hashSync(str) {
  let h1 = 0x811c9dc5 ^ str.length;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 + c + (i * 7), 2654435761) >>> 0;
  }
  return h1.toString(36) + '-' + h2.toString(36);
}

export function getDeviceFingerprint() {
  try {
    const raw = [
      navigator.userAgent || '',
      navigator.language || '',
      navigator.platform || '',
      screen ? `${screen.width}x${screen.height}x${screen.colorDepth || ''}` : '',
      (typeof Intl !== 'undefined' && Intl.DateTimeFormat)
        ? (Intl.DateTimeFormat().resolvedOptions().timeZone || '')
        : '',
      String(navigator.hardwareConcurrency || '')
    ].join('|');
    return 'DEV-' + _hashSync(raw).toUpperCase();
  } catch (_) {
    return 'DEV-UNKNOWN';
  }
}

function _signState(st) {
  const payload = `${st.fails}|${st.lockedUntil}|${st.lockLevel}|${st.resetCount}|${st.resetWindowStart}|${st.incidentId}`;
  return _hashSync(payload + '|' + SALT + '|' + getDeviceFingerprint());
}

function _defaultState() {
  return {
    fails: 0,
    lockedUntil: 0,
    lockLevel: 0,
    resetCount: 0,
    resetWindowStart: 0,
    lastEmail: '',
    incidentId: '',
    lastReason: ''
  };
}

function _saveState(st) {
  const signed = { ...st, sig: _signState(st) };
  const raw = JSON.stringify(signed);
  try { localStorage.setItem(STORAGE_KEY_A, raw); } catch (_) {}
  try { sessionStorage.setItem(STORAGE_KEY_B, raw); } catch (_) {}
}

function _loadState() {
  let rawA = null, rawB = null;
  try { rawA = localStorage.getItem(STORAGE_KEY_A); } catch (_) {}
  try { rawB = sessionStorage.getItem(STORAGE_KEY_B); } catch (_) {}

  const pickRaw = rawA || rawB;
  if (!pickRaw) {
    // Only session copy missing is normal across new tab, keep localStorage if valid.
    return _defaultState();
  }

  // If attacker wiped localStorage while sessionStorage still had an active lock, escalate!
  if (!rawA && rawB) {
    try {
      const parsedB = JSON.parse(rawB);
      if (parsedB && parsedB.sig === _signState(parsedB) && parsedB.fails > 0) {
        return _escalateTamper('STORAGE_WIPE_ATTEMPT', parsedB.lastEmail || '');
      }
    } catch (_) {}
  }

  try {
    const parsed = JSON.parse(pickRaw);
    if (!parsed || parsed.sig !== _signState(parsed)) {
      return _escalateTamper('STORAGE_TAMPER', '');
    }
    if (parsed.lockedUntil && Date.now() >= parsed.lockedUntil && parsed.lockLevel > 0) {
      // Lock window expired; preserve elevated strike history until a valid sign-in resets it.
      const decayed = {
        ...parsed,
        lockedUntil: 0
      };
      _saveState(decayed);
      return decayed;
    }
    return parsed;
  } catch (_) {
    return _escalateTamper('CORRUPT_SECURITY_STATE', '');
  }
}

function _escalateTamper(reason, email) {
  const incidentId = _genIncidentId();
  const st = {
    fails: MAX_HARD_FAIL,
    lockedUntil: Date.now() + 24 * 60 * 60 * 1000,
    lockLevel: 3,
    resetCount: 0,
    resetWindowStart: 0,
    lastEmail: email || '',
    incidentId,
    lastReason: reason
  };
  _saveState(st);
  reportSecurityIncident({
    incidentId,
    eventType: reason,
    severity: 'CRITICAL',
    emailAttempted: email || '(tampered)',
    attempts: MAX_HARD_FAIL
  });
  return st;
}

function _genIncidentId() {
  return 'SEC-' + Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function _resolveIpInfo() {
  if (_cachedIpInfo) return _cachedIpInfo;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 1400) : null;
  try {
    const resp = await fetch('https://ipapi.co/json/', ctrl ? { signal: ctrl.signal } : undefined);
    if (timer) clearTimeout(timer);
    if (resp.ok) {
      const d = await resp.json();
      if (d && d.ip) {
        _cachedIpInfo = {
          ip: String(d.ip),
          location: [d.city, d.region, d.country_name].filter(Boolean).join(', ') + (d.org ? ` (${d.org})` : '')
        };
        return _cachedIpInfo;
      }
    }
  } catch (_) {
    if (timer) clearTimeout(timer);
  }
  try {
    const r2 = await fetch('https://api.ipify.org?format=json');
    if (r2.ok) {
      const d2 = await r2.json();
      if (d2 && d2.ip) {
        _cachedIpInfo = { ip: String(d2.ip), location: 'Lookup limited' };
        return _cachedIpInfo;
      }
    }
  } catch (_) {}
  return { ip: 'Unavailable', location: 'Unknown' };
}

export async function reportSecurityIncident({ incidentId, eventType, severity, emailAttempted, attempts }) {
  try {
    const ipInfo = await _resolveIpInfo();
    const payload = {
      action: 'securityAlert',
      source: 'system_master',
      incidentId: incidentId || _genIncidentId(),
      severity: severity || 'HIGH',
      eventType: eventType || 'LOGIN_ATTACK',
      emailAttempted: String(emailAttempted || '').slice(0, 120),
      attempts: Number(attempts || 0),
      ip: ipInfo.ip,
      location: ipInfo.location,
      fingerprint: getDeviceFingerprint(),
      userAgent: (navigator.userAgent || '').slice(0, 220),
      pageUrl: (window.location.href || '').slice(0, 240),
      timestamp: new Date().toISOString()
    };

    if (SECURITY_ALERT_URL) {
      fetch(SECURITY_ALERT_URL, {
        method: 'POST',
        mode: 'no-cors',
        keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      }).catch(() => {});
    }
  } catch (_) {}
}

function _formatDuration(ms) {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function generateLoginCaptcha() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  _captchaCode = code;

  const colors = ['#93c5fd', '#6ee7b7', '#fcd34d', '#f9a8d4', '#f8fafc'];
  let lines = '';
  for (let i = 0; i < 5; i++) {
    const x1 = Math.floor(Math.random() * 40);
    const y1 = Math.floor(Math.random() * 52);
    const x2 = 140 + Math.floor(Math.random() * 50);
    const y2 = Math.floor(Math.random() * 52);
    const cx = 50 + Math.floor(Math.random() * 90);
    const cy = Math.floor(Math.random() * 52);
    lines += `<path d="M${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" stroke="${colors[i % colors.length]}" stroke-opacity="0.35" stroke-width="1.5" fill="none"/>`;
  }
  let text = '';
  for (let c = 0; c < code.length; c++) {
    const x = 22 + c * 32 + Math.floor(Math.random() * 5 - 2);
    const y = 34 + Math.floor(Math.random() * 8 - 4);
    const rot = Math.floor(Math.random() * 30 - 15);
    const col = colors[c % colors.length];
    text += `<text x="${x}" y="${y}" font-family="monospace" font-size="24" font-weight="bold" fill="${col}" transform="rotate(${rot} ${x} ${y})">${code.charAt(c)}</text>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="186" height="52" viewBox="0 0 186 52"><rect width="186" height="52" rx="8" fill="#0f172a" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>${lines}${text}</svg>`;

  const box = document.getElementById('loginCaptchaSvg');
  if (box) box.innerHTML = svg;
  const inp = document.getElementById('loginCaptchaInput');
  if (inp) inp.value = '';
}

export function renderLockUI() {
  const st = _loadState();
  const banner = document.getElementById('loginLockBanner');
  const captchaWrap = document.getElementById('loginCaptchaWrap');
  const loginBtn = document.getElementById('loginBtn');
  const userInp = document.getElementById('loginUser');
  const passInp = document.getElementById('loginPass');

  if (st.fails >= 2) {
    if (captchaWrap) captchaWrap.style.display = 'block';
    if (!_captchaCode) generateLoginCaptcha();
  } else {
    if (captchaWrap) captchaWrap.style.display = 'none';
  }

  const remaining = st.lockedUntil ? (st.lockedUntil - Date.now()) : 0;
  if (remaining > 0) {
    if (_timerId) clearInterval(_timerId);
    const paint = () => {
      const rem = st.lockedUntil - Date.now();
      if (rem <= 0) {
        clearInterval(_timerId);
        _timerId = null;
        if (banner) banner.style.display = 'none';
        if (loginBtn) loginBtn.disabled = false;
        if (userInp) userInp.disabled = false;
        if (passInp) passInp.disabled = false;
        _loadState();
        return;
      }
      if (banner) {
        banner.style.display = 'block';
        const severityLabel = st.lockLevel >= 3 ? 'CRITICAL SECURITY LOCKDOWN' : 'SECURITY LOCKOUT ACTIVE';
        banner.innerHTML = `
          <div class="lock-title"><i class="fas fa-shield-halved"></i> ${severityLabel}</div>
          <div class="lock-desc">Unauthorized activity / too many failed attempts detected. Access temporarily blocked.</div>
          <div class="lock-meta">
            <span>Wait: <strong id="lockCountdown">${_formatDuration(rem)}</strong></span>
            <span>Incident: <strong>${st.incidentId || 'SEC-LOGGED'}</strong></span>
          </div>
          <div class="lock-foot">Device (${getDeviceFingerprint()}) &amp; IP activity logged and alerted to Administrator.</div>
        `;
      }
      if (loginBtn) loginBtn.disabled = true;
      if (userInp) userInp.disabled = true;
      if (passInp) passInp.disabled = true;
    };
    paint();
    _timerId = setInterval(paint, 1000);
  } else {
    if (_timerId) { clearInterval(_timerId); _timerId = null; }
    if (banner) banner.style.display = 'none';
    if (loginBtn) loginBtn.disabled = false;
    if (userInp) userInp.disabled = false;
    if (passInp) passInp.disabled = false;
  }
}

export function isCaptchaRequired() {
  return _loadState().fails >= 2;
}

export function assertCanAttemptLogin(email) {
  const st = _loadState();
  if (st.lockedUntil && Date.now() < st.lockedUntil) {
    renderLockUI();
    throw new Error(`Security Lockout active (${_formatDuration(st.lockedUntil - Date.now())} remaining).`);
  }

  // Bot honeypot check
  const hp = document.getElementById('hpAccessCode');
  if (hp && hp.value && hp.value.trim() !== '') {
    const incidentId = _genIncidentId();
    const botState = {
      ...st,
      fails: MAX_HARD_FAIL,
      lockLevel: 3,
      lockedUntil: Date.now() + 24 * 60 * 60 * 1000,
      lastEmail: email || '',
      incidentId,
      lastReason: 'BOT_HONEYPOT_TRIGGERED'
    };
    _saveState(botState);
    renderLockUI();
    reportSecurityIncident({
      incidentId,
      eventType: 'BOT_HONEYPOT_TRIGGERED',
      severity: 'CRITICAL',
      emailAttempted: email,
      attempts: botState.fails
    });
    throw new Error('Automated intrusion detected. Access locked for 24 hours.');
  }

  // Rapid fire / bot timing protection
  const now = Date.now();
  if ((now - _formLoadedAt < 500) || (_lastSubmitAt && now - _lastSubmitAt < 750)) {
    _lastSubmitAt = now;
    recordFailedAttempt(email, 'RAPID_BOT_ATTEMPT', true);
    throw new Error('Too fast. Please slow down and verify security code.');
  }
  _lastSubmitAt = now;

  // Enforce CAPTCHA after 2 failures
  if (st.fails >= 2) {
    const capInp = document.getElementById('loginCaptchaInput');
    const ans = (capInp ? capInp.value : '').replace(/\s+/g, '').toUpperCase();
    if (!ans || !_captchaCode || ans !== _captchaCode) {
      generateLoginCaptcha();
      recordFailedAttempt(email, 'INVALID_LOGIN_CAPTCHA', false);
      throw new Error('Security CAPTCHA galat hai. Naya code enter karein.');
    }
  }
}

export function recordFailedAttempt(email, reason, skipCaptchaRefresh) {
  const prev = _loadState();
  const fails = (prev.fails || 0) + 1;
  let lockMs = 0;
  let lockLevel = prev.lockLevel || 0;
  let severity = 'LOW';

  if (fails >= MAX_HARD_FAIL) {
    lockMs = 24 * 60 * 60 * 1000; // 24 hours
    lockLevel = 3;
    severity = 'CRITICAL';
  } else if (fails >= 5) {
    lockMs = 15 * 60 * 1000; // 15 minutes
    lockLevel = 2;
    severity = 'CRITICAL';
  } else if (fails >= 3) {
    lockMs = 60 * 1000; // 60 seconds
    lockLevel = 1;
    severity = 'HIGH';
  }

  const incidentId = prev.incidentId || _genIncidentId();
  const next = {
    ...prev,
    fails,
    lockLevel,
    lockedUntil: lockMs > 0 ? Date.now() + lockMs : 0,
    lastFailAt: Date.now(),
    lastEmail: String(email || '').slice(0, 100),
    incidentId,
    lastReason: reason || 'INVALID_CREDENTIALS'
  };
  _saveState(next);
  if (!skipCaptchaRefresh && fails >= 2) {
    generateLoginCaptcha();
  }
  renderLockUI();

  if (fails >= 3 || reason === 'UNAUTHORIZED_ACCOUNT_ACCESS' || reason === 'BLOCKED_ACCOUNT_LOGIN' || reason === 'URL_BYPASS_PROBE') {
    reportSecurityIncident({
      incidentId,
      eventType: reason || 'BRUTE_FORCE_ATTEMPT',
      severity,
      emailAttempted: email,
      attempts: fails
    });
  }

  return next;
}

export function recordResetAttempt(email) {
  const st = _loadState();
  if (st.lockedUntil && Date.now() < st.lockedUntil) {
    throw new Error('Account temporarily locked. Try again later.');
  }
  const now = Date.now();
  const withinWindow = st.resetWindowStart && (now - st.resetWindowStart < 10 * 60 * 1000);
  const count = withinWindow ? (st.resetCount || 0) + 1 : 1;
  if (count > 2) {
    reportSecurityIncident({
      incidentId: st.incidentId || _genIncidentId(),
      eventType: 'PASSWORD_RESET_ABUSE',
      severity: 'HIGH',
      emailAttempted: email,
      attempts: count
    });
    throw new Error('Password reset limit reached. Please wait 10 minutes.');
  }
  _saveState({
    ...st,
    resetCount: count,
    resetWindowStart: withinWindow ? st.resetWindowStart : now
  });
}

export function clearFailuresOnSuccess() {
  const cleared = _defaultState();
  _saveState(cleared);
  _captchaCode = '';
  renderLockUI();
}

export function detectBypassProbe() {
  const params = new URLSearchParams(window.location.search);
  const hash = (window.location.hash || '').toLowerCase();
  const suspiciousKeys = ['demo', 'admin', 'bypass', 'debug', 'role', 'token', 'override'];
  const hitKey = suspiciousKeys.find(k => params.has(k)) || (/demo|bypass|admin=/.test(hash) ? 'hash_probe' : null);
  if (hitKey) {
    const incidentId = _genIncidentId();
    const st = _loadState();
    const fails = Math.max((st.fails || 0) + 3, 5);
    const next = {
      ...st,
      fails,
      lockLevel: Math.max(st.lockLevel || 0, 2),
      lockedUntil: Date.now() + 15 * 60 * 1000,
      lastEmail: '(URL bypass probe: ' + hitKey + ')',
      incidentId,
      lastReason: 'URL_BYPASS_PROBE'
    };
    _saveState(next);
    try {
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (_) {}
    reportSecurityIncident({
      incidentId,
      eventType: 'URL_BYPASS_PROBE',
      severity: 'CRITICAL',
      emailAttempted: `param:${hitKey}`,
      attempts: fails
    });
    return true;
  }
  return false;
}

export function installLoginScreenGuard() {
  if (_guardBound) return;
  _guardBound = true;
  document.addEventListener('contextmenu', e => {
    const overlay = document.getElementById('loginOverlay');
    if (overlay && !overlay.classList.contains('hidden')) {
      const tag = (e.target?.tagName || '').toUpperCase();
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') e.preventDefault();
    }
  }, { capture: true });

  document.addEventListener('keydown', e => {
    const overlay = document.getElementById('loginOverlay');
    if (!overlay || overlay.classList.contains('hidden')) return;
    const key = (e.key || '').toUpperCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (key === 'F12') { e.preventDefault(); return; }
    if (ctrl && e.shiftKey && (key === 'I' || key === 'J' || key === 'C')) { e.preventDefault(); return; }
    if (ctrl && (key === 'U' || key === 'S')) { e.preventDefault(); }
  }, { capture: true });
}

export function initAuthShield() {
  _formLoadedAt = Date.now();
  installLoginScreenGuard();
  detectBypassProbe();
  renderLockUI();
}
