import { $, showToast, escapeHtml } from './ui/dom.js';
import { state }                           from './state.js';
import { handleLogout }                     from './ui/login.view.js?v=20261205_sess1';
import { getSessionRemainingMs }            from './services/auth.service.js?v=20261205_sess1';
import {
  updateCounts, filterCat, runFilter, paintSidebarUser
}                                          from './ui/sidebar.view.js?v=20261229_masters1';
import { renderFiltered, secureOpen, getCardActions, getPrimaryAction } from './ui/cards.view.js?v=20261229_masters1';
import { showAdmin as _origShowAdmin }     from './admin/admin.view.js?v=20261204_sec1';
import {
  openModal, closeModal, editUser, saveUser, deleteUserAct,
  onRoleChange, selectAllProcs
}                                          from './admin/modal.view.js?v=20261204_sec1';
import { canAccessProc }                   from './ui/access.js';
import { PRODUCTS, DB, NAV_TABS }          from './data.js?v=20261229_masters1';
import { fetchBankDetails, getBankById } from './services/bank.service.js';
import { fetchGodownList, getGodownList } from './services/godown.service.js';
import { BANK_QR }                        from './bank-qr.js';
import { renderSalesDashboard, sdashSetView } from './ui/sales.view.js?v=20261121_fix1';
import { getConfigUrl } from './services/config.service.js';
import { mountDashboardLayout, openImgLightbox, closeImgLightbox } from './ui/layout.template.js?v=20261223_ui1';

const _origFilterCat = filterCat;
const _origRunFilter = runFilter;

// ── Company Profile Banner ────────────────────────────────────────────────
let _cpUrl = null;

async function _initCPBanner() {
  _cpUrl = await getConfigUrl('companyProfile');
  if (_cpUrl) { _renderCPBannerHTML(); _showCPBanner(); }
}
function _renderCPBannerHTML() {
  const banner = document.getElementById('cpBanner');
  if (!banner || !_cpUrl) return;
  const absUrl = _cpUrl.startsWith('http') ? _cpUrl : `${location.origin}/${_cpUrl.replace(/^\//,'')}`;
  const waText = encodeURIComponent(`Satija Paper — Company Profile\n${absUrl}`);
  banner.innerHTML = `
    <div class="cp-banner">
      <div class="cp-banner-left">
        <div class="cp-banner-icon"><img src="logo.png" alt="SP" class="cp-logo-img"></div>
        <div class="cp-banner-info">
          <div class="cp-banner-title">SP Company Profile</div>
          <div class="cp-banner-sub">Download &amp; Share with clients</div>
        </div>
      </div>
      <div class="cp-banner-actions">
        <a href="${absUrl}" target="_blank" rel="noopener" class="cp-btn cp-btn-open">
          <i class="fas fa-eye"></i><span>Open</span>
        </a>
        <a href="https://wa.me/?text=${waText}" target="_blank" rel="noopener" class="cp-btn cp-btn-wa">
          <i class="fab fa-whatsapp"></i><span>WhatsApp</span>
        </a>
        <button onclick="cpCopyLink()" class="cp-btn cp-btn-copy">
          <i class="fas fa-link"></i><span>Copy Link</span>
        </button>
      </div>
    </div>`;
}
function _showCPBanner() {
  const b = document.getElementById('cpBanner');
  if (b && _cpUrl) b.style.display = 'block';
}
function _hideCPBanner() {
  const b = document.getElementById('cpBanner');
  if (b) b.style.display = 'none';
}
// ─────────────────────────────────────────────────────────────────────────

// ── Session lifetime security (8h standard, 30m for Pranav) ─────────────
let   _idleTimer      = null;
let   _sessionCheckIv = null;
let   _sessionEmail   = '';
let   _securityLocked = false;

function _checkSessionExpiry() {
  if (!state.curUser || !_sessionEmail) {
    _stopIdleWatcher();
    return false;
  }
  const remainingMs = getSessionRemainingMs(_sessionEmail);
  if (remainingMs <= 0) {
    _stopIdleWatcher();
    showToast('Session expired. Please sign in again.', 'err');
    setTimeout(handleLogout, 1000);
    return true;
  }
  return false;
}
function _onSessionWake() {
  if (document.visibilityState === 'hidden') return;
  _checkSessionExpiry();
}
function _startIdleWatcher(user) {
  _stopIdleWatcher();
  _sessionEmail = String(user?.email || state.curUser?.email || '').trim().toLowerCase();
  if (!_sessionEmail) return;
  const remainingMs = getSessionRemainingMs(_sessionEmail);
  if (remainingMs <= 0) {
    _checkSessionExpiry();
    return;
  }
  _idleTimer = setTimeout(_checkSessionExpiry, remainingMs);
  _sessionCheckIv = setInterval(_checkSessionExpiry, 30 * 1000);
  document.addEventListener('visibilitychange', _onSessionWake);
  window.addEventListener('focus', _onSessionWake);
}
function _stopIdleWatcher() {
  clearTimeout(_idleTimer);
  clearInterval(_sessionCheckIv);
  _idleTimer = null;
  _sessionCheckIv = null;
  document.removeEventListener('visibilitychange', _onSessionWake);
  window.removeEventListener('focus', _onSessionWake);
}
function _lockContextMenu(isAdmin) {
  if (_securityLocked) return;
  _securityLocked = true;
  document.addEventListener('contextmenu', e => e.preventDefault(), { capture: true });
  if (!isAdmin) {
    document.addEventListener('keydown', e => {
      if (e.key === 'F12') { e.preventDefault(); return; }
      if (e.ctrlKey && e.shiftKey && ['i','I','j','J','c','C'].includes(e.key)) { e.preventDefault(); return; }
      if (e.ctrlKey && ['u','U','s','S'].includes(e.key)) e.preventDefault();
    }, { capture: true });
  }
}
// ─────────────────────────────────────────────────────────────────────────

// ── World-Class Theme & Command Palette Engine ───────────────────────────
let _clockInterval = null;

function initDashboardTheme() {
  const saved = localStorage.getItem('sp_theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  _applyDashboardTheme(saved);
}

function _applyDashboardTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const icon = document.getElementById('themeIcon');
  if (icon) {
    icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
  }
}

function toggleDashboardTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  localStorage.setItem('sp_theme', next);
  _applyDashboardTheme(next);
  showToast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} Mode`, 'info');
}

function _initLiveClock() {
  if (_clockInterval) clearInterval(_clockInterval);
  const el = document.getElementById('heroLiveClock');
  if (!el) return;
  const update = () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    const dayStr = now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    el.textContent = `${timeStr} IST • ${dayStr}`;
  };
  update();
  _clockInterval = setInterval(update, 1000);
}

// ── Raycast / Linear Style Command Palette ────────────────────────────────
let _cmdCategory = 'All';
let _cmdAllEntries = [];
let _cmdResults = [];
let _cmdSelectedIdx = 0;

const _CMD_CATS = [
  { id: 'All',          label: 'All' },
  { id: 'Import',       label: 'Import' },
  { id: 'Sales',        label: 'Sales' },
  { id: 'Double A',     label: 'Double A' },
  { id: 'Warehouse',    label: 'Warehouse' },
  { id: 'Purchase',     label: 'Purchase' },
  { id: 'Accounts',     label: 'Accounts' },
  { id: 'AdminMIS',     label: 'Admin & MIS' },
  { id: 'Support',      label: 'Support' },
  { id: 'Family',       label: 'SP Family' },
  { id: 'Products',     label: 'Products' },
  { id: 'Bank Details', label: 'Bank Details' },
];

const _CMD_CAT_DISPLAY = {
  Import:         'Import & Procurement',
  Sales:          'Sales & Marketing',
  Warehouse:      'Warehouse & Logistics',
  Purchase:       'Purchase & Inventory',
  Accounts:       'Accounts, GST & Tax',
  AdminMIS:       'Admin & MIS',
  Support:        'Team / Support',
  Family:         'SP Family',
  Products:       'Products',
  'Bank Details': 'Bank Details',
};

const _CMD_ICON_MAP = {
  Import:         'fas fa-ship',
  Sales:          'fas fa-chart-line',
  Warehouse:      'fas fa-warehouse',
  Purchase:       'fas fa-cart-shopping',
  Accounts:       'fas fa-calculator',
  AdminMIS:       'fas fa-clipboard-check',
  Support:        'fas fa-headset',
  Family:         'fas fa-folder-heart',
  Products:       'fas fa-cubes',
  'Bank Details': 'fas fa-landmark',
};

function _buildCmdEntries() {
  const user = state.curUser;
  const isAdmin = user?.role === 'Admin';
  const da = user?.deptAccess || [];
  const hasAllAccess = da.includes('All');
  const entries = [];
  let addedBankNav = false;

  DB.forEach(it => {
    if (!canAccessProc(user, it)) return;

    if (it.navTo === 'BankDetails') {
      const canSeeBank = isAdmin || hasAllAccess || da.includes('Bank Details');
      if (!canSeeBank || addedBankNav) return;
      addedBankNav = true;
      entries.push({
        name: 'Bank Details',
        cat: 'Bank Details',
        alsoCats: ['Sales', 'Accounts'],
        meta: 'Bank Details • Company & Personal Accounts',
        icon: 'fas fa-landmark',
        searchExtra: 'bank accounts upi qr ifsc hsbc pnb yes kotak personal',
        actions: [
          { label: 'View Bank Details', icon: 'fas fa-landmark', cls: 'btn-dash', run: () => showBankDetails(document.getElementById('navBankDetails')) }
        ],
        primaryIdx: 0
      });
      return;
    }

    if (it.navTo === 'GodownAddress') {
      entries.push({
        name: 'Godown Address',
        cat: 'Warehouse',
        meta: 'Warehouse & Logistics • Location & Keeper Info',
        icon: 'fas fa-warehouse',
        searchExtra: 'godown address location warehouse keeper copy share',
        actions: [
          { label: 'View Card', icon: 'fas fa-eye', cls: 'btn-dash', run: () => {
            filterCatPatched('Warehouse', document.getElementById('navWarehouse'));
            setTimeout(() => document.querySelector('.godown-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
          }},
          { label: 'Copy Details', icon: 'fas fa-copy', cls: 'btn-sheet', run: () => {
            fetchGodownList().then(() => copyGodownAddr());
          }},
          { label: 'Share', icon: 'fas fa-share-nodes', cls: 'btn-form', run: () => {
            fetchGodownList().then(() => shareGodownAddr());
          }}
        ],
        primaryIdx: 0
      });
      return;
    }

    if (it.navTo) return;

    const normCat = it.cat === 'Documents' ? 'Family' : it.cat;
    const cardActs = getCardActions(it);
    const actions = cardActs.map(act => ({
      label: act.label,
      icon: act.icon,
      cls: act.cls,
      linkType: act.linkType,
      run: act.type === 'custom' && act.actionId === 'personalAccounts'
        ? () => {
            filterCatPatched('Family', document.getElementById('navFamily'));
            _showPersonalBanks().then(() => {
              document.getElementById('personalBankPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
          }
        : () => secureOpen(it.name, act.linkType)
    }));
    const primary = getPrimaryAction(it);
    const primaryIdx = primary ? Math.max(0, cardActs.indexOf(primary)) : 0;
    const roleMeta = it.pc && it.pc !== '-' ? `PC: ${it.pc}` : (it.exec && it.exec !== '-' ? `Exec: ${it.exec}` : 'Satija Paper');
    const actionLabels = cardActs.map(a => a.label.replace(/&amp;/g, '&')).join(' ');

    entries.push({
      name: it.name,
      cat: normCat,
      subcat: it.subcat || '',
      meta: `${_CMD_CAT_DISPLAY[normCat] || normCat} • ${roleMeta}`,
      icon: _CMD_ICON_MAP[normCat] || 'fas fa-file-lines',
      searchExtra: `${it.pc || ''} ${it.solver || ''} ${it.exec || ''} ${it.subcat || ''} ${actionLabels}`,
      actions,
      primaryIdx
    });
  });

  if ((isAdmin || hasAllAccess || da.includes('Products')) && Array.isArray(PRODUCTS)) {
    PRODUCTS.forEach(brand => {
      const variantSummary = (brand.variants || [])
        .map(v => `${v.name || ''} ${v.gsm ? v.gsm + ' GSM' : ''} ${v.colorName || ''} ${v.bestFor || ''}`)
        .join(' ');
      entries.push({
        name: brand.fullName && brand.fullName !== brand.name ? `${brand.name} (${brand.fullName})` : brand.name,
        cat: 'Products',
        meta: `Products • ${brand.origin || 'Paper'} • ${(brand.variants || []).length} variants`,
        icon: 'fas fa-cubes',
        searchExtra: `${brand.name} ${brand.fullName || ''} ${brand.origin || ''} ${brand.tagline || ''} ${(brand.cert || []).join(' ')} ${variantSummary}`,
        actions: [
          {
            label: 'View Catalog',
            icon: 'fas fa-cubes',
            cls: 'btn-dash',
            run: () => {
              showProducts(document.getElementById('navProducts'));
              setTimeout(() => document.getElementById(`prod-${brand.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
            }
          }
        ],
        primaryIdx: 0
      });
    });
  }

  if (isAdmin || hasAllAccess || da.includes('Sales') || da.includes('SalesDash')) {
    entries.push({
      name: 'Sales Dashboard (Live Analytics)',
      cat: 'Sales',
      meta: 'Sales & Marketing • Analytics View',
      icon: 'fas fa-chart-bar',
      searchExtra: 'sales dashboard gstr-3b analytics chart performance',
      actions: [
        { label: 'Open Dashboard', icon: 'fas fa-chart-bar', cls: 'btn-dash', run: () => showSalesDashboard(document.getElementById('navSalesDash')) }
      ],
      primaryIdx: 0
    });
  }

  entries.push({
    name: 'Gallery',
    cat: 'Assets',
    meta: 'Enterprise Assets • Media & Photos',
    icon: 'fas fa-images',
    searchExtra: 'gallery photos images media assets',
    actions: [
      { label: 'Open Gallery', icon: 'fas fa-images', cls: 'btn-dash', run: () => showGallery(document.getElementById('navGallery')) }
    ],
    primaryIdx: 0
  });

  if (isAdmin) {
    entries.push({
      name: 'Admin Control (User Management)',
      cat: 'AdminMIS',
      meta: 'Admin & MIS • Manage Users & Access',
      icon: 'fas fa-user-gear',
      searchExtra: 'admin control user management permissions roles access',
      actions: [
        { label: 'Open Admin', icon: 'fas fa-user-gear', cls: 'btn-admin', run: () => showAdmin(document.getElementById('adminNavBtn')) }
      ],
      primaryIdx: 0
    });
  }

  return entries;
}

function _matchesCmdCategory(entry, cat) {
  if (cat === 'All') return true;
  if (cat === 'Double A') {
    return entry.subcat === 'Double A' || (entry.name || '').includes('Double A');
  }
  return entry.cat === cat || (Array.isArray(entry.alsoCats) && entry.alsoCats.includes(cat));
}

function _renderCmdFilters(allEntries) {
  const wrap = document.getElementById('cmdFilters');
  if (!wrap) return;
  wrap.innerHTML = _CMD_CATS.map(c => {
    const count = allEntries.filter(e => _matchesCmdCategory(e, c.id)).length;
    if (c.id !== 'All' && count === 0) return '';
    const active = _cmdCategory === c.id ? 'active' : '';
    return `<button class="cmd-filter-pill ${active}" onclick="setCmdCategory('${c.id}', this)">${escapeHtml(c.label)} <span class="cmd-pill-cnt">${count}</span></button>`;
  }).join('');
}

function openCmdPalette() {
  const bd = document.getElementById('cmdBackdrop');
  const input = document.getElementById('cmdInput');
  if (!bd || !input) return;
  bd.classList.add('open');
  input.value = '';
  _cmdCategory = 'All';
  _cmdAllEntries = _buildCmdEntries();
  _renderCmdFilters(_cmdAllEntries);
  _filterCmdResults('');
  setTimeout(() => input.focus(), 60);
}

function closeCmdPalette() {
  const bd = document.getElementById('cmdBackdrop');
  if (bd) bd.classList.remove('open');
}

function closeCmdPaletteOnBackdrop(e) {
  if (e.target && e.target.id === 'cmdBackdrop') closeCmdPalette();
}

function handleSearchClick(e) {
  if (window.innerWidth > 768) {
    e.preventDefault();
    openCmdPalette();
  }
}

function setCmdCategory(cat, btn) {
  _cmdCategory = cat;
  document.querySelectorAll('#cmdFilters .cmd-filter-pill').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const input = document.getElementById('cmdInput');
  _filterCmdResults(input ? input.value : '');
}

function onCmdInput(val) {
  _filterCmdResults(val);
}

function _filterCmdResults(query) {
  const q = (query || '').toLowerCase().trim();
  const pool = _cmdAllEntries.length ? _cmdAllEntries : _buildCmdEntries();

  _cmdResults = pool.filter(entry => {
    if (!_matchesCmdCategory(entry, _cmdCategory)) return false;
    if (!q) return true;
    const catLabel = _CMD_CAT_DISPLAY[entry.cat] || entry.cat || '';
    const haystack = `${entry.name} ${entry.cat} ${catLabel} ${entry.searchExtra || ''}`.toLowerCase();
    return q.split(/\s+/).every(word => haystack.includes(word));
  });

  _cmdSelectedIdx = 0;
  _renderCmdList();
}

function executeCmdEntry(idx) {
  const entry = _cmdResults[idx];
  if (!entry) return;
  const actIdx = typeof entry.primaryIdx === 'number' && entry.actions?.[entry.primaryIdx]
    ? entry.primaryIdx
    : 0;
  const act = entry.actions?.[actIdx];
  closeCmdPalette();
  if (act && typeof act.run === 'function') act.run();
}

function executeCmdAction(idx, actIdx, ev) {
  if (ev) ev.stopPropagation();
  const entry = _cmdResults[idx];
  const act = entry?.actions?.[actIdx];
  closeCmdPalette();
  if (act && typeof act.run === 'function') act.run();
}

function _renderCmdList() {
  const listEl = document.getElementById('cmdList');
  const cntEl = document.getElementById('cmdCount');
  if (cntEl) {
    cntEl.textContent = `${_cmdResults.length} ${_cmdResults.length === 1 ? 'item' : 'items'}`;
  }
  if (!listEl) return;
  if (!_cmdResults.length) {
    listEl.innerHTML = `<div style="padding:36px 16px;text-align:center;color:var(--text-3);font-size:13px"><i class="fas fa-search" style="font-size:26px;margin-bottom:10px;opacity:.25;display:block"></i><p>No matching items found</p></div>`;
    return;
  }

  listEl.innerHTML = _cmdResults.map((entry, idx) => {
    const isSel = idx === _cmdSelectedIdx;
    const actionChips = (entry.actions || []).map((act, aIdx) => {
      const iconHtml = act.icon && act.icon.startsWith('http')
        ? `<img src="${act.icon}" alt="">`
        : `<i class="${act.icon || 'fas fa-arrow-up-right-from-square'}"></i>`;
      return `<button class="cmd-quick-btn ${act.cls || ''}" onclick="executeCmdAction(${idx},${aIdx},event)">${iconHtml}<span>${act.label}</span></button>`;
    }).join('');

    return `<div class="cmd-item ${isSel ? 'selected' : ''}" onclick="executeCmdEntry(${idx})">
      <div class="cmd-item-left">
        <div class="cmd-item-icon"><i class="${entry.icon}"></i></div>
        <div class="cmd-item-info">
          <div class="cmd-item-name">${escapeHtml(entry.name || '')}</div>
          <div class="cmd-item-meta">${escapeHtml(entry.meta || '')}</div>
        </div>
      </div>
      <div class="cmd-item-actions">
        ${actionChips || '<span style="font-size:10.5px;color:var(--text-4)">No links</span>'}
      </div>
    </div>`;
  }).join('');
}

let _cmdKeyBound = false;
function _initCommandPaletteShortcuts() {
  if (_cmdKeyBound) return;
  _cmdKeyBound = true;
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      const bd = document.getElementById('cmdBackdrop');
      if (bd && bd.classList.contains('open')) closeCmdPalette();
      else openCmdPalette();
      return;
    }
    const bd = document.getElementById('cmdBackdrop');
    if (bd && bd.classList.contains('open')) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCmdPalette();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (_cmdResults.length) {
          _cmdSelectedIdx = (_cmdSelectedIdx + 1) % _cmdResults.length;
          _renderCmdList();
          _scrollSelectedCmdItem();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (_cmdResults.length) {
          _cmdSelectedIdx = (_cmdSelectedIdx - 1 + _cmdResults.length) % _cmdResults.length;
          _renderCmdList();
          _scrollSelectedCmdItem();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (_cmdResults[_cmdSelectedIdx]) {
          executeCmdEntry(_cmdSelectedIdx);
        }
      }
    }
  });
}

function _scrollSelectedCmdItem() {
  const sel = document.querySelector('.cmd-item.selected');
  if (sel) sel.scrollIntoView({ block: 'nearest' });
}

function enterApp(user) {
  state.curUser  = user;
  state.curGroup = null;
  state.daMode   = 'hidden';
  mountDashboardLayout();
  $('loginOverlay').classList.add('hidden');
  $('appContainer').classList.add('visible');
  initDashboardTheme();
  _initLiveClock();
  const heroName = document.getElementById('heroUserName');
  if (heroName) heroName.textContent = user.name || 'Team';
  paintSidebarUser(user);
  updateCounts();
  fetchGodownList();
  renderFiltered();
  _forceLocalCounts();
  _setProductsCount();
  _initMobileSidebar();
  _initCommandPaletteShortcuts();
  _stopIdleWatcher();
  _startIdleWatcher(user);
  _lockContextMenu(user.role === 'Admin');
  _initCPBanner();
}


function _forceLocalCounts() {
  NAV_TABS.forEach(tab => {
    if (tab.cat === 'All' || tab.cat === 'Products' || tab.cat === 'Bank Details') return;
    const cnt = document.getElementById(tab.cnt);
    if (!cnt) return;
    const n = tab.cat === 'Family'
      ? DB.filter(d => (d.cat === 'Family' || d.cat === 'Documents') && !d.navTo && canAccessProc(state.curUser, d)).length
      : DB.filter(d => d.cat === tab.cat && !d.navTo && canAccessProc(state.curUser, d)).length;
    if (n > 0) cnt.textContent = n;
  });
  const cntAll = document.getElementById('cntAll');
  if (cntAll) cntAll.textContent = DB.filter(d => !d.navTo && canAccessProc(state.curUser, d)).length;
}

function _loadDashboardCSS() {
  const styles = [
    'css/sidebar.css?v=20261223_ui1',
    'css/cards.css?v=20261223_ui1',
    'css/admin.css?v=20261121_fix1',
    'css/modal.css?v=20261121_fix1',
    'css/products.css?v=20261121_fix1',
    'css/salary.css?v=20261121_fix1',
    'css/responsive-patch.css?v=20261223_ui1',
    'css/dispatch-patch.css?v=20261121_fix1',
    'css/sales.css?v=20261121_fix1'
  ];
  styles.forEach(href => {
    if (!document.querySelector(`link[href="${href}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  });
}

export function startDashboard(user) {
  _loadDashboardCSS();
  enterApp(user);
}

function _initMobileSidebar() {
  // Mobile uses horizontal tab row (no sidebar drawer needed).
  // Keep toggle functions available in case of future use.
}
function _toggleSidebar() {
  document.querySelector('.tab-row')?.classList.contains('sidebar-open')
    ? _closeSidebar() : _openSidebar();
}
function _openSidebar() {
  document.querySelector('.tab-row')?.classList.add('sidebar-open');
  document.getElementById('sidebarBackdrop')?.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function _closeSidebar() {
  document.querySelector('.tab-row')?.classList.remove('sidebar-open');
  document.getElementById('sidebarBackdrop')?.classList.remove('open');
  document.body.style.overflow = '';
}


function openAIQA() {
  window.open(
    'https://chatgpt.com/g/g-6a0c9090a45c81919ac3a2682dfe1dfa-satija-paper-ai-command-center',
    '_blank', 'noopener,noreferrer'
  );
}

function _setProductsCount() {
  const badge = document.getElementById('cntProducts');
  if (badge) badge.textContent = PRODUCTS.length;
}

async function showGallery(btn) {
  document.querySelectorAll('.tab-btn,.menu-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const url = await getConfigUrl('gallery');
  if (!url) { showToast('Gallery not configured.', 'err'); return; }
  window.open(url, '_blank', 'noopener,noreferrer');
  document.querySelectorAll('.tab-btn,.menu-btn').forEach(b => b.classList.remove('active'));
}

function _hidePersonalBankPanel() {
  const p = document.getElementById('personalBankPanel');
  if (p) { p.style.display = 'none'; p.innerHTML = ''; }
}

function _hideSalesPanel() {
  const sp = document.getElementById('salesPanel');
  if (sp) sp.style.display = 'none';
}

async function showSalesDashboard(btn) {
  const da = state.curUser?.deptAccess || [];
  if (!(state.curUser?.role === 'Admin' || da.includes('All') || da.includes('Sales') || da.includes('SalesDash'))) {
    showToast('Access Denied.', 'err');
    return;
  }
  _hidePersonalBankPanel();
  _hideCPBanner();
  document.querySelectorAll('.tab-btn,.menu-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  state.curCat   = 'SalesDash';
  state.curGroup = null;
  state.daMode   = 'all';
  document.getElementById('pageHeader').textContent   = 'Sales Dashboard';
  document.getElementById('searchWrap').style.display = window.innerWidth > 768 ? '' : 'none';
  document.getElementById('cardBox').style.display    = 'none';
  document.getElementById('adminPanel').style.display = 'none';
  document.getElementById('productsPanel').style.display = 'none';
  const sp = document.getElementById('salesPanel');
  sp.style.display = 'block';
  await renderSalesDashboard(sp);
}

function showProducts(btn) {
  if (!(state.curUser?.role === 'Admin' || state.curUser?.deptAccess?.includes('All') || state.curUser?.deptAccess?.includes('Products'))) {
    showToast('Access Denied.', 'err');
    return;
  }
  _hideSalesPanel();
  _hidePersonalBankPanel();
  _hideCPBanner();
  document.querySelectorAll('.tab-btn,.menu-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.curCat   = 'Products';
  state.curGroup = null;
  state.daMode   = 'all';
  document.getElementById('pageHeader').textContent   = 'Products';
  document.getElementById('searchWrap').style.display = window.innerWidth > 768 ? '' : 'none';
  document.getElementById('cardBox').style.display    = 'none';
  document.getElementById('adminPanel').style.display = 'none';
  const panel = document.getElementById('productsPanel');
  panel.style.display = 'block';
  panel.innerHTML     = _buildProductsHTML();
  _lazyLoadImages(panel);   // load images as they scroll into view
  _injectShareModal();      // ensure share modal DOM is ready
}

function _buildProductsHTML() {
  return `<div class="products-wrap">${PRODUCTS.map(_buildBrandCard).join('')}</div>`;
}

const _jsq = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

function _buildBrandCard(brand) {
  const certs    = brand.cert.map(c => `<span class="prod-cert">${c}</span>`).join('');
  const variants = brand.variants.map(v => _buildVariant(v, brand)).join('');
  return `
  <div class="prod-brand-card" id="prod-${brand.id}">
    <div class="prod-brand-header">
      <div class="prod-brand-img-wrap">
        <img src="${brand.img}" alt="${brand.name}" class="prod-brand-img"
             onerror="this.onerror=null;this.src='https://satijapaper.com/SP.jpg'">
      </div>
      <div class="prod-brand-meta">
        <h3 class="prod-brand-name">${brand.fullName || brand.name}</h3>
        <div class="prod-brand-origin"><i class="fas fa-location-dot"></i> ${brand.origin}</div>
        <p class="prod-brand-tagline">${brand.tagline}</p>
        <div class="prod-cert-row">${certs}</div>
      </div>
      <div class="prod-share-wrap">
        <button class="prod-share-btn" onclick="shareProductImage('prod-${brand.id}','${_jsq(brand.name)}')">
          <i class="fas fa-share-nodes"></i> Share
        </button>
      </div>
    </div>
    <div class="prod-variants-grid">${variants}</div>
  </div>`;
}

function _buildVariant(v, brand) {
  const sizes  = v.sizes.map(s => `<span class="prod-size-pill">${s}</span>`).join('');
  const hasSpecificImg = v.img && v.img.length > 10;
  const imgSrc   = hasSpecificImg ? v.img : (brand.id === 'ruchira' ? null : brand.img);
  const isBase64 = imgSrc ? imgSrc.startsWith('data:') : false;

  // Standard spec badges
  const extras = [
    v.cie       ? `<div class="prod-spec"><span>CIE</span><strong>${v.cie}</strong></div>`             : '',
    v.opacity   ? `<div class="prod-spec"><span>Opacity</span><strong>${v.opacity}</strong></div>`     : '',
    v.thickness ? `<div class="prod-spec"><span>Thickness</span><strong>${v.thickness}</strong></div>` : '',
    v.sheets    ? `<div class="prod-spec"><span>Sheets/Ream</span><strong>${v.sheets}</strong></div>`  : '',
    (v.color && v.colorName) ? `<div class="prod-spec prod-spec-color">
        <span>Colour</span>
        <strong><span class="prod-color-dot" style="background:${v.color};border:1px solid rgba(0,0,0,.12)"></span>${v.colorName}</strong>
      </div>` : '',
  ].filter(Boolean).join('');

  // Feature bullet list (used when spec sheet has text features, e.g. K Bold)
  const featureList = v.features && v.features.length
    ? `<ul class="prod-feature-list">${v.features.map(f => `<li><i class="fas fa-check"></i>${f}</li>`).join('')}</ul>`
    : '';

  const _slug = s => String(s).replace(/[^a-z0-9]/gi, '_').toLowerCase();
  const varId = `prod-var-${brand.id}-${v.gsm}-${_slug(v.colorName || v.name)}`;
  
  let imgHTML = '';
  if (v.colorOnly || !imgSrc) {
    const swatchColor = v.color || '#3b82f6';
    imgHTML = `<div class="prod-colour-swatch" style="background:${swatchColor}">
                 <span class="prod-colour-name-big">${v.colorName || v.name}</span>
               </div>`;
  } else if (isBase64) {
    imgHTML = `<img src="${imgSrc}" alt="${v.name}" class="prod-variant-img" onclick="event.stopPropagation();openImgLightbox('${imgSrc}')">`;
  } else {
    imgHTML = `<img data-src="${imgSrc}" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
                    alt="${v.name}" class="prod-variant-img prod-lazy"
                    onclick="event.stopPropagation();openImgLightbox(this.src)">`;
  }

  return `
  <div class="prod-variant-card" id="${varId}">
    <div class="prod-variant-img-wrap" style="${v.colorOnly ? 'background:'+v.color+';position:relative' : ''}"
         onclick="event.stopPropagation();var img=this.querySelector('img');if(img&&img.src&&!img.src.includes('R0lGODlh'))openImgLightbox(img.src);">
      ${imgHTML}
      <span class="prod-variant-gsm-badge">${v.gsm} GSM</span>
    </div>
    <div class="prod-variant-info">
      <div class="prod-variant-name">${v.name}</div>
      <div class="prod-spec-row">
        <div class="prod-spec"><span>Brightness</span><strong>${v.brightness}</strong></div>
        ${extras}
      </div>
      <div class="prod-sizes-row">${sizes}</div>
      ${featureList}
      <div class="prod-bestfor"><i class="fas fa-circle-check"></i> ${v.bestFor}</div>
      <div class="prod-variant-actions">
        <button class="prod-variant-share" onclick="event.stopPropagation();shareProductImage('${varId}','${_jsq(v.name)}')">
          <i class="fas fa-share-nodes"></i> Share
        </button>
      </div>
    </div>
  </div>`;
}

function _showCardGrid() {
  const ap = document.getElementById('adminPanel');
  if (ap) { ap.classList.remove('visible'); ap.style.removeProperty('display'); }
  document.getElementById('productsPanel').style.display = 'none';
  _hideSalesPanel();
  document.getElementById('searchWrap').style.display    = '';
  document.getElementById('cardBox').style.display       = '';
}

function showAdmin(btn) {
  _hidePersonalBankPanel();
  _hideSalesPanel();
  _hideCPBanner();
  const pp = document.getElementById('productsPanel');
  if (pp) pp.style.display = 'none';
  const ap = document.getElementById('adminPanel');
  if (ap) ap.style.removeProperty('display');
  state.curCat   = '__admin__';
  state.curGroup = null;
  state.daMode   = 'all';
  _origShowAdmin(btn);
  const sw = document.getElementById('searchWrap');
  if (sw) sw.style.display = window.innerWidth > 768 ? '' : 'none';
}

async function _showPersonalBanks() {
  const panel = document.getElementById('personalBankPanel');
  if (!panel) return;
  const hasAccess = state.curUser?.role === 'Admin'
    || state.curUser?.deptAccess?.includes('All')
    || state.curUser?.deptAccess?.includes('Bank Details');
  if (!hasAccess) return;

  panel.innerHTML = `<div class="bank-loading"><i class="fas fa-spinner fa-spin"></i> Loading...</div>`;
  panel.style.display = 'block';
  try {
    const banks = await fetchBankDetails();
    const personal = banks.filter(b => b.group === 'personal');
    if (!personal.length) { panel.style.display = 'none'; panel.innerHTML = ''; return; }
    panel.innerHTML = _buildBankSectionHTML(banks, 'personal', 'Personal Bank Accounts');
  } catch(e) {
    panel.innerHTML = `<div class="bank-loading" style="color:#e53e3e"><i class="fas fa-exclamation-circle"></i> Error: ${e.code || ''} ${e.message || e}</div>`;
  }
}

const _CAT_FULL_LABEL = {
  'All':      'All Processes',
  'Import':   'Import & Procurement',
  'Sales':    'Sales & Marketing',
  'Warehouse':'Warehouse & Logistics',
  'Purchase': 'Purchase & Inventory',
  'Accounts': 'Accounts, GST & Taxation',
  'AdminMIS': 'Admin & MIS',
  'Support':  'Team / Support System',
  'Family':   'SP Family',
};

function filterCatPatched(cat, btn) {
  state.curGroup = null;
  state.daMode   = 'all';
  _origFilterCat(cat, btn);
  _showCardGrid();
  const header = document.getElementById('pageHeader');
  if (header) header.textContent = _CAT_FULL_LABEL[cat] || cat;
  _hidePersonalBankPanel();
  if (cat === 'All') _showCPBanner(); else _hideCPBanner();
}

function runFilterPatched() {
  _origRunFilter();
  // Observer handles DA visibility automatically as cards land in DOM
}



const _imgCache = new Map();

/** Fetch an image URL and return a base64 dataURL (bypasses CORS for canvas). */
async function _toBase64(url) {
  if (!url) return url;
  // Already base64 (embedded Khanna images) — return as-is
  if (url.startsWith('data:')) return url;
  if (_imgCache.has(url)) return _imgCache.get(url);
  try {
    const res  = await fetch(url, { mode: 'cors', cache: 'force-cache' });
    const blob = await res.blob();
    const b64  = await new Promise(res => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.readAsDataURL(blob);
    });
    _imgCache.set(url, b64);
    return b64;
  } catch {
    return url;
  }
}

async function _replaceImgsWithBase64(clone) {
  const imgs = [...clone.querySelectorAll('img')];
  await Promise.all(imgs.map(async img => {
    if (img.dataset && img.dataset.src) {
      img.src = img.dataset.src;
    }
    if (!img.src || img.src.startsWith('data:')) return;
    const b64 = await _toBase64(img.src);
    img.src = b64;
  }));
}
/**
 * Give every image in the capture an explicit contain-scaled pixel size.
 * html2canvas ignores object-fit, so an image left at 100%x100% is drawn
 * stretched to its box; the stylesheet sets those dimensions with
 * !important, so the override has to carry it too.
 */
async function _sizeCapturedImages(liveRoot, cloneRoot) {
  const pairs = [
    ['.prod-variant-img-wrap', '.prod-variant-img'],
    ['.prod-brand-img-wrap',   '.prod-brand-img']
  ];
  for (const [wrapSel, imgSel] of pairs) {
    const liveWraps = liveRoot.querySelectorAll(wrapSel);
    const clWraps   = cloneRoot.querySelectorAll(wrapSel);
    for (let i = 0; i < liveWraps.length; i++) {
      const clWrap = clWraps[i];
      if (!clWrap) continue;
      const cW = liveWraps[i].offsetWidth;
      const cH = liveWraps[i].offsetHeight;
      if (!cW || !cH) continue;
      clWrap.style.setProperty('width',  `${cW}px`, 'important');
      clWrap.style.setProperty('height', `${cH}px`, 'important');

      const clImg = clWrap.querySelector(imgSel);
      if (!clImg) continue;
      if (!clImg.naturalWidth) {
        await new Promise(res => {
          clImg.onload = clImg.onerror = res;
          setTimeout(res, 8000);
        });
      }
      const nW = clImg.naturalWidth, nH = clImg.naturalHeight;
      if (!nW || !nH) continue;
      const scale = Math.min(cH / nH, cW / nW);
      clImg.style.setProperty('width',      `${Math.round(nW * scale)}px`, 'important');
      clImg.style.setProperty('height',     `${Math.round(nH * scale)}px`, 'important');
      clImg.style.setProperty('max-width',  'none', 'important');
      clImg.style.setProperty('max-height', 'none', 'important');
      clImg.style.setProperty('object-fit', 'fill', 'important');
    }
  }
}

async function shareProductImage(btnOrId, label) {
  let el, btn;
  if (typeof btnOrId === 'string') {
    // Called with element ID (brand-level share button)
    el  = document.getElementById(btnOrId);
    btn = el?.querySelector('.prod-share-btn') || el?.querySelector('.prod-variant-share');
  } else {
    // Called with the button element itself (variant share button)
    btn = btnOrId;
    el  = btn.closest('.prod-variant-card, .prod-brand-card, .bank-card');
  }
  if (!el) { showToast('Element not found.', 'err'); return; }

  const origHTML = btn ? btn.innerHTML : '';
  if (btn) { btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Preparing...'; btn.disabled = true; }

  try {
    await _loadHtml2Canvas();

    // Capture a detached copy pinned to the card's on-screen width. Rendering
    // the live node needed a grid -> block switch to dodge html2canvas placing
    // every grid child at (0,0), but that also let the card stretch to the
    // full content width, so the shared image grew with the window.
    const width = el.getBoundingClientRect().width;
    const host  = document.createElement('div');
    host.style.cssText = `position:fixed;top:0;left:-20000px;width:${width}px;background:#fff;`;
    const clone = el.cloneNode(true);
    clone.style.setProperty('width', `${width}px`, 'important');
    clone.style.setProperty('border-right', 'none', 'important');
    host.appendChild(clone);
    document.body.appendChild(host);

    let canvas;
    try {
      clone.querySelectorAll(
        '.prod-share-btn, .prod-variant-share, .prod-variant-actions, .bank-action-row'
      ).forEach(b => b.style.setProperty('display', 'none', 'important'));

      clone.querySelectorAll('img[data-src]').forEach(img => {
        img.src = img.dataset.src;
        img.removeAttribute('data-src');
        img.classList.remove('prod-lazy');
      });

      await _replaceImgsWithBase64(clone);
      await _sizeCapturedImages(el, clone);

      canvas = await html2canvas(clone, {
        useCORS:         true,
        allowTaint:      true,
        backgroundColor: '#ffffff',
        scale:           2,
        logging:         false,
        imageTimeout:    12000,
        width:           Math.ceil(width),
        windowWidth:     Math.ceil(width)
      });
    } finally {
      host.remove();
    }

    const blob     = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 0.95));
    const fileName = `${label.replace(/[^a-z0-9]/gi, '_')}_SatijaPaper.png`;
    _openShareSheet(blob, fileName, label);

  } catch (err) {
    console.error('Share error:', err);
    showToast('Could not capture. Try again.', 'err');
  } finally {
    if (btn) { btn.innerHTML = origHTML; btn.disabled = false; }
  }
}

/**
 * navigator.share() only runs inside a fresh user gesture, and the canvas
 * render above outlives the original click's activation window — so offer the
 * buttons here instead; pressing one re-arms the gesture and the OS share
 * sheet (WhatsApp, etc.) opens.
 */
function _openShareSheet(blob, fileName, label) {
  const file    = new File([blob], fileName, { type: 'image/png' });
  const shareLink = 'https://www.satijapaper.com';
  const shareMsg  = `${label} | Satija Paper — ${shareLink}`;
  const waText    = encodeURIComponent(shareMsg);
  const tgText    = encodeURIComponent(shareMsg);

  const download = () => {
    const url = URL.createObjectURL(blob);
    const a   = document.createElement('a');
    a.href = url; a.download = fileName; a.click();
    URL.revokeObjectURL(url);
  };

  const bg = document.createElement('div');
  bg.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.52);z-index:10001;display:flex;'
                   + 'align-items:center;justify-content:center;padding:16px;'
                   + 'opacity:0;transition:opacity .22s;';
  bg.innerHTML = `
    <div style="background:#fff;border-radius:22px;box-shadow:0 24px 64px rgba(0,0,0,.22);
                width:100%;max-width:400px;padding:28px 28px 24px;position:relative;
                transform:translateY(24px) scale(.97);transition:transform .25s cubic-bezier(.34,1.56,.64,1);">
      <button data-act="close" style="position:absolute;top:14px;right:16px;background:none;border:none;
              cursor:pointer;color:#718096;font-size:22px;padding:4px 8px;border-radius:8px;line-height:1;">&times;</button>
      <div style="font-size:15px;font-weight:800;color:#1a202c;margin-bottom:4px;padding-right:32px;">Share — ${label}</div>
      <div style="font-size:12px;color:#718096;margin-bottom:20px;font-weight:500;">Share via your favourite app</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:22px;">
        <button data-act="wa" style="display:flex;flex-direction:column;align-items:center;gap:7px;border:none;background:none;cursor:pointer;padding:0;">
          <div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#25d366,#128c7e);display:flex;align-items:center;justify-content:center;transition:transform .15s;"><i class="fab fa-whatsapp" style="font-size:22px;color:#fff;"></i></div>
          <span style="font-size:10.5px;font-weight:700;color:#718096;">WhatsApp</span>
        </button>
        <button data-act="tg" style="display:flex;flex-direction:column;align-items:center;gap:7px;border:none;background:none;cursor:pointer;padding:0;">
          <div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#2AABEE,#229ED9);display:flex;align-items:center;justify-content:center;"><i class="fab fa-telegram" style="font-size:22px;color:#fff;"></i></div>
          <span style="font-size:10.5px;font-weight:700;color:#718096;">Telegram</span>
        </button>
        <button data-act="sms" style="display:flex;flex-direction:column;align-items:center;gap:7px;border:none;background:none;cursor:pointer;padding:0;">
          <div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#3b82f6,#1d4ed8);display:flex;align-items:center;justify-content:center;"><i class="fas fa-comment-sms" style="font-size:20px;color:#fff;"></i></div>
          <span style="font-size:10.5px;font-weight:700;color:#718096;">SMS</span>
        </button>
        <button data-act="email" style="display:flex;flex-direction:column;align-items:center;gap:7px;border:none;background:none;cursor:pointer;padding:0;">
          <div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#f59e0b,#d97706);display:flex;align-items:center;justify-content:center;"><i class="fas fa-envelope" style="font-size:20px;color:#fff;"></i></div>
          <span style="font-size:10.5px;font-weight:700;color:#718096;">Email</span>
        </button>
        <button data-act="copy" style="display:flex;flex-direction:column;align-items:center;gap:7px;border:none;background:none;cursor:pointer;padding:0;">
          <div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#6366f1,#4338ca);display:flex;align-items:center;justify-content:center;"><i class="fas fa-link" style="font-size:20px;color:#fff;"></i></div>
          <span style="font-size:10.5px;font-weight:700;color:#718096;">Copy</span>
        </button>
        <button data-act="dl" style="display:flex;flex-direction:column;align-items:center;gap:7px;border:none;background:none;cursor:pointer;padding:0;">
          <div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#10b981,#059669);display:flex;align-items:center;justify-content:center;"><i class="fas fa-download" style="font-size:20px;color:#fff;"></i></div>
          <span style="font-size:10.5px;font-weight:700;color:#718096;">Download</span>
        </button>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <input id="_ss_link" readonly value="${shareLink}"
               style="flex:1;border:1.5px solid #e2e8f0;border-radius:10px;padding:9px 12px;font-size:11.5px;color:#1a202c;background:#f7fafc;font-family:inherit;font-weight:600;">
        <button data-act="copylink" style="padding:9px 16px;background:#4f46e5;color:#fff;border:none;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">Copy</button>
      </div>
      <div id="_ss_toast" style="font-size:11px;color:#16a34a;font-weight:700;text-align:center;margin-top:10px;height:16px;"></div>
    </div>`;

  const close = () => bg.remove();

  const showMsg = (msg) => {
    const t = bg.querySelector('#_ss_toast');
    if (t) { t.textContent = msg; setTimeout(() => { if(t) t.textContent=''; }, 2500); }
  };

  bg.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) { if (e.target === bg) close(); return; }
    const act = btn.dataset.act;
    if (!act) return;

    if (act === 'close') { close(); return; }

    if (act === 'wa' || act === 'tg' || act === 'sms' || act === 'email') {
      const appUrls = {
        wa:    'https://wa.me/?text=' + waText,
        tg:    'https://t.me/share/url?url=' + encodeURIComponent(shareLink) + '&text=' + tgText,
        sms:   'sms:?body=' + waText,
        email: 'mailto:?subject=' + encodeURIComponent('Satija Paper – ' + label) + '&body=' + waText
      };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: label + ' — Satija Paper', text: shareMsg })
          .catch(() => {
            navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
              .then(() => showMsg('✓ Image copied — paste in app'))
              .catch(() => {});
            window.open(appUrls[act], '_blank', 'noopener');
          });
      } else {
        navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          .then(() => showMsg('✓ Image copied — paste in app'))
          .catch(() => {});
        window.open(appUrls[act], '_blank', 'noopener');
      }
      return;
    }
    if (act === 'dl')    { download(); showMsg('✓ Image downloaded!'); return; }

    if (act === 'copy') {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showMsg('✓ Image copied to clipboard!');
      } catch {
        download();
        showMsg('✓ Image saved!');
      }
      return;
    }

    if (act === 'copylink') {
      navigator.clipboard.writeText(shareMsg + '\n' + shareLink).then(() => {
        const copyBtn = bg.querySelector('[data-act="copylink"]');
        if (copyBtn) { copyBtn.textContent = 'Copied!'; copyBtn.style.background = '#16a34a'; }
        showMsg('✓ Copied to clipboard');
        setTimeout(() => {
          if (copyBtn) { copyBtn.textContent = 'Copy'; copyBtn.style.background = '#4f46e5'; }
        }, 2500);
      });
    }
  });

  document.body.appendChild(bg);
  requestAnimationFrame(() => {
    bg.style.opacity = '1';
    const box = bg.querySelector('div');
    if (box) box.style.transform = 'translateY(0) scale(1)';
  });
}

/** Dynamically load html2canvas from CDN once, then cache on window. */
function _loadHtml2Canvas() {
  if (window.html2canvas) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s   = document.createElement('script');
    s.src     = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
    s.onload  = resolve;
    s.onerror = () => reject(new Error('html2canvas load failed'));
    document.head.appendChild(s);
  });
}


function _lazyLoadImages(container) {
  const imgs = [...container.querySelectorAll('img.prod-lazy[data-src]')];
  if (!imgs.length) return;

  imgs.forEach(img => {
    const src = img.dataset.src;
    // base64 images are already in memory — load immediately, no observer needed
    if (!src || src.startsWith('data:')) {
      img.src = src || '';
      img.removeAttribute('data-src');
      img.classList.remove('prod-lazy');
    }
  });

  // For remaining external URL images, use IntersectionObserver
  const remaining = [...container.querySelectorAll('img.prod-lazy[data-src]')];
  if (!remaining.length) return;

  if (!('IntersectionObserver' in window)) {
    remaining.forEach(img => { img.src = img.dataset.src; img.classList.remove('prod-lazy'); });
    return;
  }

  const obs = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const img = entry.target;
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
      img.classList.remove('prod-lazy');
      observer.unobserve(img);
    });
  }, { rootMargin: '300px 0px' });

  remaining.forEach(img => obs.observe(img));
}


async function showBankDetails(btn) {
  _hidePersonalBankPanel();
  _hideSalesPanel();
  if (!(state.curUser?.role === 'Admin' || state.curUser?.deptAccess?.includes('All') || state.curUser?.deptAccess?.includes('Bank Details'))) {
    showToast('Access Denied.', 'err');
    return;
  }
  document.querySelectorAll('.tab-btn,.menu-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  state.curCat   = 'BankDetails';
  state.curGroup = null;
  state.daMode   = 'all';
  document.getElementById('pageHeader').textContent   = 'Bank Details';
  document.getElementById('searchWrap').style.display = window.innerWidth > 768 ? '' : 'none';
  document.getElementById('cardBox').style.display    = 'none';
  document.getElementById('adminPanel').style.display = 'none';
  const panel = document.getElementById('productsPanel');
  panel.style.display = 'block';
  panel.innerHTML = `<div class="products-wrap"><div class="bank-loading"><i class="fas fa-spinner fa-spin"></i> Loading...</div></div>`;
  try {
    const banks = await fetchBankDetails();
    panel.innerHTML = `<div class="products-wrap">` + _buildBankSectionHTML(banks, 'satija_paper') + `</div>`;
  } catch(e) {
    const msg = (e.code || '') + ' ' + (e.message || e);
    panel.innerHTML = `<div class="products-wrap"><div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>${msg}</p></div></div>`;
  }
  _injectShareModal();
}

Object.assign(window, {
  handleLogin, handleLogout, forgotPass, togglePwd,
  filterCat:     filterCatPatched,
  runFilter:     runFilterPatched,
  showProducts,
  openAIQA,
  secureOpen,
  showAdmin,
  openModal, closeModal, editUser, saveUser, deleteUserAct,
  onRoleChange, selectAllProcs,
  toggleSidebar: _toggleSidebar,
  shareProductImage,
  openShareModal,
  spShareHide, spShareVia, spShareClose, spShareCopyLink,
  copyBankDetails,
  shareBankDetails,
  showBankDetails,
  copyGodownAddr,
  shareGodownAddr,
  showPersonalAccounts: _showPersonalBanks,
  showSalesDashboard,
  sdashSetView,
  showGallery,
  openImgLightbox,
  closeImgLightbox,
  cpCopyLink: () => {
    if (!_cpUrl) return;
    const absUrl = _cpUrl.startsWith('http') ? _cpUrl : `${location.origin}/${_cpUrl.replace(/^\//,'')}`;
    navigator.clipboard.writeText(absUrl)
      .then(() => showToast('Link copied!', 'ok'))
      .catch(() => showToast('Copy failed.', 'err'));
  },
  toggleDashboardTheme,
  openCmdPalette,
  closeCmdPalette,
  closeCmdPaletteOnBackdrop,
  handleSearchClick,
  onCmdInput,
  setCmdCategory,
  executeCmdEntry,
  executeCmdAction,
});


function _buildBankSectionHTML(banks, groupFilter, sectionTitle) {
  const list = groupFilter ? banks.filter(b => b.group === groupFilter) : banks;
  const groups = {};
  list.forEach(b => {
    if (!groups[b.group]) groups[b.group] = { label: b.groupLabel, items: [] };
    groups[b.group].items.push(b);
  });
  const HEADER_CLS = { hsbc:'hsbc', pnb:'pnb', pnb_veena:'pnb', pnb_silky:'pnb', yes_bank:'yes', pnb_pranav:'pnb', pnb_pranav_ppf:'pnb', pnb_joint_all:'pnb', kotak_joint:'kotak' };
  const groupsHtml = Object.entries(groups).map(([, g]) => {
    const cardsHtml = g.items.map(b => {
      const hcls  = HEADER_CLS[b.id] || 'pnb';
      const cardId = b.id + '-card';
      const nameLabel = b.holderName?.includes('SATIJA PAPER') ? 'Beneficiary' : 'Name';
      const nameRow = b.holderName ? `<tr><td>${nameLabel}</td><td>:</td><td><strong>${b.holderName}</strong></td></tr>` : '';
      const typeRow = b.accountType ? `<tr><td>Type</td><td>:</td><td>${b.accountType}</td></tr>` : '';
      const addrRow = b.address ? `<tr><td>Address</td><td>:</td><td>${b.address}</td></tr>` : '';
      const qrHtml  = b.hasQR && BANK_QR[b.id]
        ? `<div class="bank-qr-wrap"><img src="${BANK_QR[b.id]}" alt="${b.bankName} UPI QR"><div class="bank-qr-label">Scan &amp; Pay · ${b.bankName}</div></div>`
        : '';
      return `<div class="bank-card" id="${cardId}">
        <div class="bank-card-header ${hcls}">
          <i class="fas fa-university"></i> ${b.bankName}
        </div>
        <div class="bank-card-body">
          <div class="bank-details-table">
            <table>
              ${nameRow}
              ${typeRow}
              <tr><td>A/C No.</td><td>:</td><td class="bank-acc">${b.accountNo}</td></tr>
              <tr><td>Bank</td><td>:</td><td>${b.bank}</td></tr>
              <tr><td>Branch</td><td>:</td><td>${b.branch}</td></tr>
              <tr><td>IFSC</td><td>:</td><td class="bank-ifsc">${b.ifsc}</td></tr>
              ${addrRow}
            </table>
            <div class="bank-action-row">
              <button class="bank-copy-btn" onclick="copyBankDetails('${b.id}')">
                <i class="fas fa-copy"></i> Copy Details
              </button>
              <button class="bank-share-btn" onclick="shareProductImage('${cardId}','Bank Details ${b.bankName}')">
                <i class="fas fa-share-nodes"></i> Share
              </button>
            </div>
          </div>
          ${qrHtml}
        </div>
      </div>`;
    }).join('');
    return `<div class="bank-group-header"><i class="fas fa-landmark"></i> ${g.label}</div>
<div class="bank-cards-grid">${cardsHtml}</div>`;
  }).join('');
  const title = sectionTitle || 'Bank Details';
  return `<div class="bank-section" id="bankDetailsSection">
    <div class="bank-section-title"><i class="fas fa-landmark"></i> ${title}</div>
    ${groupsHtml}
  </div>`;
}
function shareBankDetails(id) {
  const b = getBankById(id);
  if (!b) return;
  const nameLabel = b.holderName.includes('SATIJA PAPER') ? 'Beneficiary' : 'Name';
  const addrLine  = b.address ? '\nAddress: ' + b.address : '';
  const msg = 'Bank Details — ' + b.bankName + '\n' + nameLabel + ': ' + b.holderName + '\nA/C No.: ' + b.accountNo + '\nBank: ' + b.bank + '\nBranch: ' + b.branch + '\nIFSC: ' + b.ifsc + addrLine + '\nwww.satijapaper.com';
  openShareModal(b.bankName + ' — ' + b.holderName, msg);
}

function copyBankDetails(id) {
  const b = getBankById(id);
  if (!b) return;
  const nameLabel = b.holderName.includes('SATIJA PAPER') ? 'Beneficiary' : 'Name';
  const addrLine  = b.address ? '\nAddress: ' + b.address : '';
  const text = nameLabel + ': ' + b.holderName + '\nA/C No.: ' + b.accountNo + '\nBank: ' + b.bank + '\nBranch: ' + b.branch + '\nIFSC: ' + b.ifsc + addrLine;
  navigator.clipboard.writeText(text).then(() => {
    if (typeof showToast === 'function') showToast('Bank details copied!');
  });
}

/* ── Godown Address ───────────────────────────────────────────── */
function _godownText() {
  const g = getGodownList()[0];
  if (!g) return '';
  const parts = [];
  if (g.firm)     parts.push(g.firm);
  if (g.godownNo && g.location) parts.push(`Godown No. ${g.godownNo}, ${g.location}`);
  else if (g.godownNo) parts.push(`Godown No. ${g.godownNo}`);
  else if (g.location) parts.push(g.location);
  if (g.near && g.city) parts.push(`Near ${g.near}, ${g.city}`);
  else if (g.near)      parts.push(g.near);
  else if (g.city)      parts.push(g.city);
  if (g.keeper) parts.push(`Godown Keeper: ${g.keeper}`);
  if (g.mobile) parts.push(`Mobile: ${g.mobile}`);
  return parts.join('\n');
}

function copyGodownAddr() {
  const text = _godownText();
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    if (typeof showToast === 'function') showToast('Godown address copied!');
  });
}
function shareGodownAddr() {
  const g = getGodownList()[0];
  openShareModal((g?.name || 'Godown Address') + ' — Satija Paper', _godownText() + '\nwww.satijapaper.com');
}

/* ── Share Modal ──────────────────────────────────────────────── */
(function _injectShareModal() {
  if (document.getElementById('spShareOverlay')) return;

  const CSS = `
  .sp-share-overlay{position:fixed;inset:0;background:rgba(0,0,0,.52);z-index:9999;
    display:flex;align-items:center;justify-content:center;padding:16px;
    opacity:0;transition:opacity .22s;pointer-events:none;}
  .sp-share-overlay.active{opacity:1;pointer-events:all;}
  .sp-share-box{background:var(--card-bg,#fff);border-radius:22px;
    box-shadow:0 24px 64px rgba(0,0,0,.22);width:100%;max-width:400px;
    padding:28px 28px 24px;position:relative;
    transform:translateY(24px) scale(.97);transition:transform .25s cubic-bezier(.34,1.56,.64,1);}
  .sp-share-overlay.active .sp-share-box{transform:translateY(0) scale(1);}
  .sp-share-close{position:absolute;top:14px;right:16px;background:none;border:none;
    cursor:pointer;color:var(--text-muted,#718096);font-size:18px;padding:4px 8px;
    border-radius:8px;transition:background .15s;}
  .sp-share-close:hover{background:rgba(0,0,0,.06);}
  .sp-share-title{font-size:15px;font-weight:800;color:var(--text,#1a202c);
    margin-bottom:4px;padding-right:32px;line-height:1.3;}
  .sp-share-sub{font-size:12px;color:var(--text-muted,#718096);margin-bottom:20px;font-weight:500;}
  .sp-share-apps{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:22px;}
  .sp-share-app{display:flex;flex-direction:column;align-items:center;gap:7px;
    cursor:pointer;border:none;background:none;padding:0;}
  .sp-share-app-icon{width:52px;height:52px;border-radius:14px;display:flex;
    align-items:center;justify-content:center;font-size:22px;color:#fff;
    transition:transform .15s,box-shadow .15s;}
  .sp-share-app:hover .sp-share-app-icon{transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,0,0,.18);}
  .sp-share-app-label{font-size:10.5px;font-weight:700;color:var(--text-muted,#718096);letter-spacing:.2px;}
  .sp-share-app-icon.wa{background:linear-gradient(135deg,#25d366,#128c7e);}
  .sp-share-app-icon.sms{background:linear-gradient(135deg,#3b82f6,#1d4ed8);}
  .sp-share-app-icon.tg{background:linear-gradient(135deg,#2AABEE,#229ED9);}
  .sp-share-app-icon.copy{background:linear-gradient(135deg,#6366f1,#4338ca);}
  .sp-share-app-icon.mail{background:linear-gradient(135deg,#f59e0b,#d97706);}
  .sp-share-app-icon.more{background:linear-gradient(135deg,#94a3b8,#64748b);}
  .sp-share-link-row{display:flex;gap:8px;align-items:center;}
  .sp-share-link-input{flex:1;border:1.5px solid var(--border,#e2e8f0);border-radius:10px;
    padding:9px 12px;font-size:11.5px;color:var(--text,#1a202c);background:var(--input-bg,#f7fafc);
    font-family:inherit;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}
  .sp-share-copy-btn{padding:9px 16px;background:var(--accent,#4f46e5);color:#fff;
    border:none;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;
    white-space:nowrap;transition:background .15s;}
  .sp-share-copy-btn:hover{background:#4338ca;}
  .sp-share-copy-btn.copied{background:#16a34a;}
  .sp-share-toast{font-size:11px;color:#16a34a;font-weight:700;text-align:center;margin-top:10px;height:16px;}
  `;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  document.body.insertAdjacentHTML('beforeend', `
  <div class="sp-share-overlay" id="spShareOverlay" onclick="spShareClose(event)">
    <div class="sp-share-box">
      <button class="sp-share-close" onclick="spShareHide()"><i class="fas fa-xmark"></i></button>
      <div class="sp-share-title" id="spShareTitle">Share Product</div>
      <div class="sp-share-sub">Share via your favourite app</div>
      <div class="sp-share-apps">
        <button class="sp-share-app" onclick="spShareVia('whatsapp')">
          <div class="sp-share-app-icon wa"><i class="fab fa-whatsapp"></i></div>
          <span class="sp-share-app-label">WhatsApp</span>
        </button>
        <button class="sp-share-app" onclick="spShareVia('sms')">
          <div class="sp-share-app-icon sms"><i class="fas fa-comment-sms"></i></div>
          <span class="sp-share-app-label">SMS</span>
        </button>
        <button class="sp-share-app" onclick="spShareVia('telegram')">
          <div class="sp-share-app-icon tg"><i class="fab fa-telegram"></i></div>
          <span class="sp-share-app-label">Telegram</span>
        </button>
        <button class="sp-share-app" onclick="spShareVia('email')">
          <div class="sp-share-app-icon mail"><i class="fas fa-envelope"></i></div>
          <span class="sp-share-app-label">Email</span>
        </button>
        <button class="sp-share-app" onclick="spShareVia('copy')">
          <div class="sp-share-app-icon copy"><i class="fas fa-link"></i></div>
          <span class="sp-share-app-label">Copy Link</span>
        </button>
        <button class="sp-share-app" onclick="spShareVia('native')">
          <div class="sp-share-app-icon more"><i class="fas fa-share-nodes"></i></div>
          <span class="sp-share-app-label">More</span>
        </button>
      </div>
      <div class="sp-share-link-row">
        <input class="sp-share-link-input" id="spShareLinkInput" readonly>
        <button class="sp-share-copy-btn" id="spShareCopyBtn" onclick="spShareCopyLink()">Copy</button>
      </div>
      <div class="sp-share-toast" id="spShareToast"></div>
    </div>
  </div>`);

  document.addEventListener('keydown', e => { if (e.key === 'Escape') spShareHide(); });
})();

let _spMsg = '', _spLink = '';

function openShareModal(title, shareMsg) {
  _spMsg  = shareMsg || title;
  _spLink = 'https://www.satijapaper.com';
  document.getElementById('spShareTitle').textContent = 'Share — ' + title;
  document.getElementById('spShareLinkInput').value   = _spLink;
  document.getElementById('spShareToast').textContent = '';
  const btn = document.getElementById('spShareCopyBtn');
  btn.textContent = 'Copy'; btn.classList.remove('copied');
  const ov = document.getElementById('spShareOverlay');
  ov.style.display = 'flex';
  requestAnimationFrame(() => ov.classList.add('active'));
}
function spShareHide() {
  const ov = document.getElementById('spShareOverlay');
  ov.classList.remove('active');
  setTimeout(() => { ov.style.display = 'none'; }, 240);
}
function spShareClose(e) {
  if (e.target === document.getElementById('spShareOverlay')) spShareHide();
}
function spShareVia(app) {
  const text = encodeURIComponent(_spMsg);
  const url  = encodeURIComponent(_spLink);
  const map  = {
    whatsapp: `https://wa.me/?text=${text}`,
    sms:      `sms:?body=${text}`,
    telegram: `https://t.me/share/url?url=${url}&text=${text}`,
    email:    `mailto:?subject=${encodeURIComponent('Satija Paper – Product Info')}&body=${text}`
  };
  if (app === 'copy')   { spShareCopyLink(); return; }
  if (app === 'native') {
    if (navigator.share) navigator.share({ title: 'Satija Paper', text: _spMsg, url: _spLink }).catch(()=>{});
    else spShareCopyLink();
    return;
  }
  window.open(map[app], '_blank');
}
function spShareCopyLink() {
  navigator.clipboard.writeText(_spMsg + '\n' + _spLink).then(() => {
    const btn = document.getElementById('spShareCopyBtn');
    const toast = document.getElementById('spShareToast');
    btn.textContent = 'Copied!'; btn.classList.add('copied');
    toast.textContent = '✓ Copied to clipboard';
    setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied'); toast.textContent = ''; }, 2500);
  });
}
