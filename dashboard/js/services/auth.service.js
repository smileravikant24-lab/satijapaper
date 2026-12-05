import {
  auth, db,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged,
  browserLocalPersistence, setPersistence,
  doc, getDoc, setDoc
} from './firebase.js';

import { DEFAULT_ADMIN_EMAIL } from '../config.js?v=20261204_sec1';
import { getDeviceFingerprint } from '../security/auth-shield.js?v=20261205_noblock1';

export const DEFAULT_SESSION_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours
export const SHORT_SESSION_TIMEOUT_MS   = 30 * 60 * 1000;     // 30 minutes
export const SHORT_SESSION_EMAIL        = 'pranavsatija@satijapaper.com';
const SESSION_META_KEY = '_sp_session_meta';

export const getSessionMaxDurationMs = email =>
  String(email || '').trim().toLowerCase() === SHORT_SESSION_EMAIL
    ? SHORT_SESSION_TIMEOUT_MS
    : DEFAULT_SESSION_TIMEOUT_MS;

function readSessionMeta() {
  try {
    const raw = localStorage.getItem(SESSION_META_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function markSessionStarted(email, startMs = Date.now()) {
  const emailLower = String(email || '').trim().toLowerCase();
  if (!emailLower) return null;
  const parsed = Number(startMs);
  const loginAt = Number.isFinite(parsed) && parsed > 0 ? parsed : Date.now();
  const maxMs = getSessionMaxDurationMs(emailLower);
  const meta = { email: emailLower, loginAt, expiresAt: loginAt + maxMs };
  try { localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta)); } catch (_) {}
  return meta;
}

export function getSessionRemainingMs(email, fallbackSignInMs) {
  const emailLower = String(email || '').trim().toLowerCase();
  if (!emailLower) return 0;
  const maxMs = getSessionMaxDurationMs(emailLower);
  const now = Date.now();
  let meta = readSessionMeta();
  if (!meta || meta.email !== emailLower || !Number.isFinite(Number(meta.loginAt))) {
    const parsedFallback = Number(fallbackSignInMs);
    const startAt = Number.isFinite(parsedFallback) && parsedFallback > 0 ? parsedFallback : now;
    meta = markSessionStarted(emailLower, startAt);
  }
  const deadline = Number(meta.loginAt) + maxMs;
  return Math.max(0, deadline - now);
}

export const emailToId = email =>
email.toLowerCase().replace(/[^a-z0-9]/g, '_');
export const login = async (email, password) => {
  await setPersistence(auth, browserLocalPersistence);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  markSessionStarted(cred.user?.email || email, Date.now());
  return cred;
};
export const logout = async () => {
  try { localStorage.removeItem(SESSION_META_KEY); } catch (_) {}
  try { localStorage.setItem('_sp_sm_logout_ts', String(Date.now())); } catch (_) {}
  return signOut(auth);
};
export const resetPassword = email =>
sendPasswordResetEmail(auth, email);
export const onAuth = callback => onAuthStateChanged(auth, callback);
export const getIdToken = () => auth.currentUser?.getIdToken(true);

export async function fetchOrCreateProfile(fbUser){
  const emailLower = (fbUser.email || '').toLowerCase();
  const emailId    = emailToId(emailLower);
  const ref        = doc(db, 'users', emailId);
  const snap       = await getDoc(ref);

  if (snap.exists()){
    const d = snap.data();

    // Enforce admin block / suspension at login time
    if (d.blocked === true || d.status === 'disabled' || (d.lockedUntil && Number(d.lockedUntil) > Date.now())) {
      await logout();
      const err = new Error('Account access is blocked or suspended by Administrator.');
      err.reason = 'BLOCKED_ACCOUNT_LOGIN';
      throw err;
    }

    try {
      await setDoc(ref, {
        uid: fbUser.uid,
        lastLoginAt: Date.now(),
        lastDeviceFp: getDeviceFingerprint()
      }, { merge: true });
    } catch (_) { /* non-fatal */ }

    return {
      id:            emailId,
      uid:           fbUser.uid,
      email:         fbUser.email,
      name:          d.name           || fbUser.email.split('@')[0],
      role:          d.role           || 'Team Member',
      deptAccess:    Array.isArray(d.deptAccess)    ? d.deptAccess    : [],
      processAccess: Array.isArray(d.processAccess) ? d.processAccess : [],
      linkAccess:    (d.linkAccess && typeof d.linkAccess === 'object') ? d.linkAccess : {}
    };
  }

  // Strictly block unknown / removed users from auto-registering access
  if (emailLower !== DEFAULT_ADMIN_EMAIL) {
    await logout();
    const err = new Error('Unauthorized account — User profile not approved in System Master.');
    err.reason = 'UNAUTHORIZED_ACCOUNT_ACCESS';
    throw err;
  }

  const profile = {
    id:            emailId,
    email:         emailLower,
    uid:           fbUser.uid,
    name:          fbUser.email.split('@')[0],
    role:          'Admin',
    deptAccess:    ['All'],
    processAccess: [],
    linkAccess:    {},
    lastLoginAt:   Date.now(),
    lastDeviceFp:  getDeviceFingerprint()
  };
  await setDoc(ref, profile);
  return profile;
}
