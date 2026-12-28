/**
 * Satija Paper WMS — Party Master UI Module (Cloudflare D1)
 * Injects a clean "Party Master" button in the admin sidebar + full CRUD modal.
 * Only parties with GST IN automatically flow to Order Form (`getOFPartyMaster`).
 */
(function () {
    const STYLE_ID = 'sp-pm-styles';
    if (!document.getElementById(STYLE_ID)) {
        const st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = `
            .sp-pm-nav-btn {
                display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box;
                padding: 12px 16px; border-radius: 12px; border: 1px solid rgba(59,130,246,0.35);
                background: rgba(37,99,235,0.14); color: #e2e8f0; font-weight: 800;
                font-size: 13px; cursor: pointer; margin-top: 8px; transition: all .2s;
                text-align: left; white-space: nowrap; overflow: hidden;
            }
            .sp-pm-nav-btn:hover { background: #2563eb; color: #fff; border-color: #2563eb; }
            .sidebar-desktop.w-20 .sp-pm-nav-btn {
                justify-content: center; padding: 12px 0; gap: 0; font-size: 18px;
                border-color: transparent; background: transparent;
            }
            .sidebar-desktop.w-20 .sp-pm-nav-btn:hover {
                background: rgba(37,99,235,0.28); border-color: rgba(59,130,246,0.4);
            }
            .sidebar-desktop.w-20 .sp-pm-nav-label { display: none; }
            .sp-pm-mob-btn {
                position: fixed; right: 14px; bottom: 72px; z-index: 250;
                background: #1d4ed8; color: #fff; border: none; border-radius: 999px;
                padding: 10px 14px; font-weight: 800; font-size: 12px;
                box-shadow: 0 8px 20px rgba(29,78,216,.4); cursor: pointer; display: none;
            }
            @media (max-width: 768px) { .sp-pm-mob-btn { display: inline-flex; align-items: center; gap: 6px; } }
            .sp-pm-backdrop {
                position: fixed; inset: 0; background: rgba(15,23,42,0.72);
                backdrop-filter: blur(4px); z-index: 9990; display: flex;
                align-items: center; justify-content: center; padding: 16px;
            }
            .sp-pm-modal {
                width: 100%; max-width: 1080px; max-height: 92vh; background: #fff;
                border-radius: 18px; overflow: hidden; display: flex; flex-direction: column;
                box-shadow: 0 25px 60px rgba(0,0,0,.35); font-family: 'Inter', sans-serif;
            }
            .sp-pm-hdr {
                background: linear-gradient(90deg, #0f172a, #1e3a8a); color: #fff;
                padding: 16px 22px; display: flex; align-items: center; justify-content: space-between; gap: 12px;
            }
            .sp-pm-hdr h2 { margin: 0; font-size: 18px; font-weight: 900; letter-spacing: .3px; }
            .sp-pm-hdr p { margin: 2px 0 0; font-size: 11px; color: #cbd5e1; font-weight: 600; }
            .sp-pm-close {
                background: rgba(255,255,255,.14); border: none; color: #fff;
                width: 34px; height: 34px; border-radius: 10px; font-size: 18px;
                font-weight: 900; cursor: pointer;
            }
            .sp-pm-close:hover { background: #ef4444; }
            .sp-pm-body { padding: 16px 22px; overflow-y: auto; flex: 1; background: #f8fafc; }
            .sp-pm-form {
                background: #fff; border: 1.5px solid #cbd5e1; border-radius: 14px;
                padding: 14px; margin-bottom: 14px; display: grid;
                grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; align-items: end;
            }
            @media (max-width: 820px) { .sp-pm-form { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
            .sp-pm-fld label {
                display: block; font-size: 10px; font-weight: 800; color: #475569;
                text-transform: uppercase; letter-spacing: .6px; margin-bottom: 4px;
            }
            .sp-pm-fld input {
                width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 8px;
                border: 1.5px solid #cbd5e1; font-size: 12px; font-weight: 700; color: #0f172a;
                text-transform: uppercase; outline: none;
            }
            .sp-pm-fld input:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,.15); }
            .sp-pm-btn {
                padding: 9px 14px; border-radius: 8px; border: none; font-size: 12px;
                font-weight: 800; cursor: pointer; white-space: nowrap;
            }
            .sp-pm-btn-save { background: #2563eb; color: #fff; }
            .sp-pm-btn-save:disabled { opacity: .6; cursor: not-allowed; }
            .sp-pm-btn-clear { background: #e2e8f0; color: #334155; }
            .sp-pm-toolbar {
                display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
                gap: 10px; margin-bottom: 12px;
            }
            .sp-pm-pills { display: flex; gap: 6px; flex-wrap: wrap; }
            .sp-pm-pill {
                padding: 6px 12px; border-radius: 999px; border: 1.5px solid #cbd5e1;
                background: #fff; color: #334155; font-size: 11px; font-weight: 800; cursor: pointer;
            }
            .sp-pm-pill.active { background: #0f172a; color: #fff; border-color: #0f172a; }
            .sp-pm-search {
                padding: 8px 12px; border-radius: 10px; border: 1.5px solid #cbd5e1;
                min-width: 240px; font-size: 12px; font-weight: 700; outline: none;
            }
            .sp-pm-search:focus { border-color: #2563eb; }
            .sp-pm-table-wrap {
                background: #fff; border: 1px solid #cbd5e1; border-radius: 12px;
                overflow: auto; max-height: 46vh;
            }
            .sp-pm-table { width: 100%; border-collapse: collapse; font-size: 12px; }
            .sp-pm-table th {
                position: sticky; top: 0; background: #0f172a; color: #fff;
                padding: 9px 10px; text-align: left; font-size: 10px; letter-spacing: .7px;
                text-transform: uppercase; border: 1px solid #1e293b; z-index: 2;
            }
            .sp-pm-table td {
                padding: 7px 10px; border: 1px solid #e2e8f0; color: #0f172a;
                font-weight: 600; vertical-align: middle;
            }
            .sp-pm-table tr:nth-child(even) td { background: #f8fafc; }
            .sp-pm-table tr:hover td { background: #eff6ff; }
            .sp-pm-badge-ok {
                display: inline-block; padding: 2px 7px; border-radius: 999px;
                background: #dcfce7; color: #166534; font-size: 10px; font-weight: 900;
            }
            .sp-pm-badge-no {
                display: inline-block; padding: 2px 7px; border-radius: 999px;
                background: #fef3c7; color: #92400e; font-size: 10px; font-weight: 900;
            }
            .sp-pm-edit-btn {
                padding: 4px 10px; border-radius: 6px; border: 1px solid #2563eb;
                background: #eff6ff; color: #1d4ed8; font-size: 11px; font-weight: 800; cursor: pointer;
            }
            .sp-pm-edit-btn:hover { background: #2563eb; color: #fff; }
        `;
        document.head.appendChild(st);
    }

    let state = {
        parties: [],
        loading: false,
        saving: false,
        filter: 'all', // 'all' | 'gst' | 'nogst'
        search: '',
        form: { name: '', gst: '', creditDays: '', areaName: '', mobileNo: '', customerName: '' }
    };

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function openModal() {
        if (document.getElementById('sp-pm-backdrop')) return;
        const wrap = document.createElement('div');
        wrap.id = 'sp-pm-backdrop';
        wrap.className = 'sp-pm-backdrop';
        wrap.innerHTML = '<div class="sp-pm-modal" id="sp-pm-modal"></div>';
        wrap.addEventListener('click', function (e) {
            if (e.target === wrap) closeModal();
        });
        document.body.appendChild(wrap);
        renderModal();
        loadParties();
    }

    function closeModal() {
        const el = document.getElementById('sp-pm-backdrop');
        if (el) el.remove();
    }

    function loadParties() {
        state.loading = true;
        renderModal();
        window.google.script.run
            .withSuccessHandler(function (res) {
                const parsed = typeof res === 'string' ? JSON.parse(res) : res;
                state.parties = Array.isArray(parsed && parsed.parties) ? parsed.parties : [];
                state.loading = false;
                renderModal();
            })
            .withFailureHandler(function (err) {
                state.loading = false;
                renderModal();
                if (window.Swal) Swal.fire('Error', String((err && err.message) || err), 'error');
            })
            .getPartyMasterFull();
    }

    function saveParty() {
        const name = (state.form.name || '').trim().toUpperCase();
        if (!name) {
            if (window.Swal) Swal.fire('Required', 'Party Name zaroori hai!', 'warning');
            return;
        }
        state.saving = true;
        renderModal();
        window.google.script.run
            .withSuccessHandler(function (res) {
                const parsed = typeof res === 'string' ? JSON.parse(res) : res;
                state.saving = false;
                if (parsed && parsed.status === 'success') {
                    const gstMsg = parsed.inOrderForm ? 'Order Form me dikhegi ✅' : 'No GST — Order Form se hidden';
                    if (window.Swal) {
                        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: parsed.message + ' · ' + gstMsg, showConfirmButton: false, timer: 2800 });
                    }
                    state.form = { name: '', gst: '', creditDays: '', areaName: '', mobileNo: '', customerName: '' };
                    loadParties();
                } else {
                    renderModal();
                    if (window.Swal) Swal.fire('Error', (parsed && parsed.message) || 'Save failed', 'error');
                }
            })
            .withFailureHandler(function (err) {
                state.saving = false;
                renderModal();
                if (window.Swal) Swal.fire('Error', String((err && err.message) || err), 'error');
            })
            .savePartyMasterItem(state.form);
    }

    function getFiltered() {
        const q = state.search.trim().toLowerCase();
        return state.parties.filter(function (p) {
            if (state.filter === 'gst' && !p.inOrderForm) return false;
            if (state.filter === 'nogst' && p.inOrderForm) return false;
            if (!q) return true;
            return (
                p.name.toLowerCase().includes(q) ||
                p.gst.toLowerCase().includes(q) ||
                p.areaName.toLowerCase().includes(q) ||
                p.mobileNo.toLowerCase().includes(q) ||
                p.customerName.toLowerCase().includes(q)
            );
        });
    }

    function renderModal() {
        const modal = document.getElementById('sp-pm-modal');
        if (!modal) return;
        const total = state.parties.length;
        const gstCount = state.parties.filter(function (p) { return p.inOrderForm; }).length;
        const noGstCount = total - gstCount;
        const rows = getFiltered();
        const showRows = rows.slice(0, 250);
        const f = state.form;
        const hasGst = Boolean((f.gst || '').trim());

        modal.innerHTML =
            '<div class="sp-pm-hdr">' +
                '<div>' +
                    '<h2>👥 Party Master</h2>' +
                '</div>' +
                '<button class="sp-pm-close" id="sp-pm-close" title="Close">×</button>' +
            '</div>' +
            '<div class="sp-pm-body">' +
                '<div class="sp-pm-form">' +
                    '<div class="sp-pm-fld" style="grid-column: span 2;">' +
                        '<label>Party Name *</label>' +
                        '<input id="sp-pm-name" placeholder="e.g. ABC PAPERS PVT LTD" value="' + esc(f.name) + '">' +
                    '</div>' +
                    '<div class="sp-pm-fld">' +
                        '<label>GST IN ' + (hasGst ? '<span class="sp-pm-badge-ok">Order Form ✓</span>' : '<span class="sp-pm-badge-no">No GST</span>') + '</label>' +
                        '<input id="sp-pm-gst" placeholder="07XXXXX..." value="' + esc(f.gst) + '">' +
                    '</div>' +
                    '<div class="sp-pm-fld">' +
                        '<label>Credit Days</label>' +
                        '<input id="sp-pm-cd" type="number" min="0" placeholder="0 / 15 / 30" value="' + esc(f.creditDays) + '" style="text-transform:none;">' +
                    '</div>' +
                    '<div class="sp-pm-fld">' +
                        '<label>Area Name</label>' +
                        '<input id="sp-pm-area" placeholder="CHAWRI BAZAR" value="' + esc(f.areaName) + '">' +
                    '</div>' +
                    '<div class="sp-pm-fld">' +
                        '<label>Mobile No.</label>' +
                        '<input id="sp-pm-mob" placeholder="98XXXXXXXX" value="' + esc(f.mobileNo) + '" style="text-transform:none;">' +
                    '</div>' +
                    '<div class="sp-pm-fld" style="grid-column: span 2;">' +
                        '<label>Customer Name</label>' +
                        '<input id="sp-pm-cust" placeholder="MR. NAME" value="' + esc(f.customerName) + '">' +
                    '</div>' +
                    '<div style="display:flex;gap:8px;grid-column: span 2;">' +
                        '<button class="sp-pm-btn sp-pm-btn-save" id="sp-pm-save" ' + (state.saving ? 'disabled' : '') + '>' + (state.saving ? 'Saving...' : '💾 Save Party') + '</button>' +
                        '<button class="sp-pm-btn sp-pm-btn-clear" id="sp-pm-clear">Clear</button>' +
                    '</div>' +
                '</div>' +
                '<div class="sp-pm-toolbar">' +
                    '<div class="sp-pm-pills">' +
                        '<button class="sp-pm-pill ' + (state.filter === 'all' ? 'active' : '') + '" data-f="all">All (' + total + ')</button>' +
                        '<button class="sp-pm-pill ' + (state.filter === 'gst' ? 'active' : '') + '" data-f="gst">GST / Order Form (' + gstCount + ')</button>' +
                        '<button class="sp-pm-pill ' + (state.filter === 'nogst' ? 'active' : '') + '" data-f="nogst">No GST (' + noGstCount + ')</button>' +
                    '</div>' +
                    '<input class="sp-pm-search" id="sp-pm-search" placeholder="Search party, GST, area, mobile..." value="' + esc(state.search) + '">' +
                '</div>' +
                '<div class="sp-pm-table-wrap">' +
                    '<table class="sp-pm-table">' +
                        '<thead><tr>' +
                            '<th>Party Name</th><th>GST IN</th><th>Order Form</th><th>Credit Days</th><th>Area</th><th>Mobile</th><th>Customer</th><th>Action</th>' +
                        '</tr></thead>' +
                        '<tbody>' +
                        (state.loading
                            ? '<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">Loading parties from Cloudflare D1...</td></tr>'
                            : (showRows.length === 0
                                ? '<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">No matching parties found.</td></tr>'
                                : showRows.map(function (p, idx) {
                                    return '<tr>' +
                                        '<td>' + esc(p.name) + '</td>' +
                                        '<td style="font-family:monospace;">' + esc(p.gst || '—') + '</td>' +
                                        '<td>' + (p.inOrderForm ? '<span class="sp-pm-badge-ok">YES</span>' : '<span class="sp-pm-badge-no">NO</span>') + '</td>' +
                                        '<td style="text-align:center;">' + esc(p.creditDays !== '' ? p.creditDays : '—') + '</td>' +
                                        '<td>' + esc(p.areaName || '—') + '</td>' +
                                        '<td>' + esc(p.mobileNo || '—') + '</td>' +
                                        '<td>' + esc(p.customerName || '—') + '</td>' +
                                        '<td><button class="sp-pm-edit-btn" data-name="' + esc(p.name) + '">Edit</button></td>' +
                                    '</tr>';
                                }).join(''))) +
                        '</tbody>' +
                    '</table>' +
                '</div>' +
                (rows.length > 250 ? '<p style="font-size:11px;color:#64748b;margin:8px 2px 0;">Showing first 250 of ' + rows.length + ' — use search to filter.</p>' : '') +
            '</div>';

        document.getElementById('sp-pm-close').onclick = closeModal;
        document.getElementById('sp-pm-save').onclick = saveParty;
        document.getElementById('sp-pm-clear').onclick = function () {
            state.form = { name: '', gst: '', creditDays: '', areaName: '', mobileNo: '', customerName: '' };
            renderModal();
        };

        [['sp-pm-name', 'name'], ['sp-pm-gst', 'gst'], ['sp-pm-cd', 'creditDays'], ['sp-pm-area', 'areaName'], ['sp-pm-mob', 'mobileNo'], ['sp-pm-cust', 'customerName']].forEach(function (pair) {
            const el = document.getElementById(pair[0]);
            if (el) {
                el.oninput = function () { state.form[pair[1]] = el.value; };
            }
        });

        const searchEl = document.getElementById('sp-pm-search');
        if (searchEl) {
            searchEl.oninput = function () {
                const pos = searchEl.selectionStart;
                state.search = searchEl.value;
                renderModal();
                const next = document.getElementById('sp-pm-search');
                if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
            };
        }

        modal.querySelectorAll('.sp-pm-pill').forEach(function (btn) {
            btn.onclick = function () {
                state.filter = btn.getAttribute('data-f');
                renderModal();
            };
        });

        modal.querySelectorAll('.sp-pm-edit-btn').forEach(function (btn) {
            btn.onclick = function () {
                const target = btn.getAttribute('data-name');
                const found = state.parties.find(function (p) { return p.name === target; });
                if (found) {
                    state.form = {
                        name: found.name,
                        gst: found.gst,
                        creditDays: found.creditDays,
                        areaName: found.areaName,
                        mobileNo: found.mobileNo,
                        customerName: found.customerName
                    };
                    renderModal();
                    const gstEl = document.getElementById('sp-pm-gst');
                    if (gstEl) gstEl.focus();
                }
            };
        });
    }

    function injectButtons() {
        // Desktop sidebar injection (right below Product Master)
        const sidebar = document.querySelector('.sidebar-desktop');
        if (sidebar && !document.getElementById('sp-pm-nav-btn')) {
            const nav = sidebar.querySelector('nav') || sidebar;
            const btn = document.createElement('button');
            btn.id = 'sp-pm-nav-btn';
            btn.type = 'button';
            btn.className = 'sp-pm-nav-btn';
            btn.title = 'Party Master';
            btn.innerHTML = '<span>👥</span><span class="sp-pm-nav-label">Party Master</span>';
            btn.onclick = openModal;
            nav.appendChild(btn);
        }
        // Mobile floating button
        if (!document.getElementById('sp-pm-mob-btn')) {
            const mBtn = document.createElement('button');
            mBtn.id = 'sp-pm-mob-btn';
            mBtn.type = 'button';
            mBtn.className = 'sp-pm-mob-btn';
            mBtn.textContent = '👥 Parties';
            mBtn.onclick = openModal;
            document.body.appendChild(mBtn);
        }
    }

    // Wait for React sidebar mount & keep button present across re-renders
    const obs = new MutationObserver(injectButtons);
    if (document.body) {
        injectButtons();
        obs.observe(document.body, { childList: true, subtree: true });
    } else {
        document.addEventListener('DOMContentLoaded', function () {
            injectButtons();
            obs.observe(document.body, { childList: true, subtree: true });
        });
    }
})();
