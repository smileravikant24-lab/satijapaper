/**
 * Shared Satija Paper WMS API Bridge — Cloudflare D1 (Primary) + Apps Script Fallback.
 *
 * Security:
 *   - Every request to `https://wms-api.satijapaper.com` attaches the signed-in user's
 *     cryptographic Firebase ID Token (`Authorization: Bearer <idToken>`).
 *   - Same-origin (`satijapaper.com`) reads the existing Firebase Auth session from
 *     `satijapaper.com/dashboard/` silently — ZERO extra login screen.
 *   - Instant rollback: set `USE_CLOUDFLARE_D1 = false` to revert to Google Apps Script.
 */
(function () {
    const USE_CLOUDFLARE_D1 = true;
    const D1_API_URL = "https://wms-api.satijapaper.com";
    const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzlacDY0a57_q_bnch1hLZRVIMX3l6-mcjwykdjes0dxLpmuWUcCOlZa-xGKwHm-mij/exec";
    const FIREBASE_CONFIG = {
        apiKey: "AIzaSyBxt4HtZm03WQzQD7mMNOyIQr-KxAHBaO8",
        authDomain: "sp-dashboard-1e9c8.firebaseapp.com",
        projectId: "sp-dashboard-1e9c8",
        storageBucket: "sp-dashboard-1e9c8.firebasestorage.app",
        messagingSenderId: "347959572660",
        appId: "1:347959572660:web:72c16e7289d63bcaff3fe1"
    };

    const CACHE_PREFIX = USE_CLOUDFLARE_D1 ? "sp_wms_cache_d1_v1:" : "sp_wms_cache_v4:";
    const DATA_CACHE_KEYS = ["getDashboardData", "getProductMasterList", "getPartyList", "salesReportData"];

    const D1_GET_ACTIONS = new Set([
        "getDashboardData",
        "getProductMasterList",
        "getPartyList",
        "getPartyMasterFull",
        "getTodayLog",
        "getLogsByDateRange",
        "searchRecords",
        "getProductsFromSheet",
        "getPartiesFromSheet",
        "getTallyStockReport",
        "getDailyStockLedger",
        "getPurchaseOrders",
        "initUnifiedProductMaster"
    ]);
    const D1_POST_ACTIONS = new Set([
        "processData",
        "updateRecord",
        "deleteRecord",
        "saveProductMasterItem",
        "savePartyMasterItem",
        "rebuildAllMaster"
    ]);

    window.APPS_SCRIPT_URL = USE_CLOUDFLARE_D1 ? D1_API_URL : APPS_SCRIPT_URL;
    window.WMS_BACKEND = USE_CLOUDFLARE_D1 ? "cloudflare-d1" : "google-apps-script";

    // Lightweight UI shortcut guard
    document.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        return false;
    }, { capture: true });

    document.addEventListener("keydown", function (e) {
        if (e.key === "F12" || e.keyCode === 123) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey &&
            ["I", "i", "J", "j", "C", "c", "K", "k", "E", "e"].includes(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }
        if ((e.ctrlKey || e.metaKey) && ["u", "U", "s", "S", "p", "P"].includes(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }
    }, { capture: true });

    // Stale-while-revalidate localStorage cache helper
    window.__wmsCache = {
        get(key) {
            try {
                const raw = localStorage.getItem(CACHE_PREFIX + key);
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                return parsed && "v" in parsed ? parsed.v : null;
            } catch (_) {
                return null;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ t: Date.now(), v: value }));
            } catch (_) {}
        },
        isFresh(key, maxAgeMs) {
            try {
                const raw = localStorage.getItem(CACHE_PREFIX + key);
                if (!raw) return false;
                const parsed = JSON.parse(raw);
                return Boolean(parsed && parsed.t && (Date.now() - parsed.t) < maxAgeMs);
            } catch (_) {
                return false;
            }
        },
        invalidateAll() {
            DATA_CACHE_KEYS.forEach(function (k) {
                try { localStorage.removeItem(CACHE_PREFIX + k); } catch (_) {}
            });
        }
    };

    // Silent Firebase Auth token loader (reuses `satijapaper.com/dashboard/` session)
    let _fbAuthPromise = null;
    async function getFirebaseIdToken() {
        if (!_fbAuthPromise) {
            _fbAuthPromise = (async function () {
                const appMod = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
                const authMod = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
                const existing = appMod.getApps && appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
                const auth = authMod.getAuth(existing);
                if (typeof auth.authStateReady === "function") {
                    await auth.authStateReady();
                } else {
                    await new Promise(function (resolve) {
                        const unsub = authMod.onAuthStateChanged(auth, function () {
                            try { unsub(); } catch (_) {}
                            resolve();
                        });
                        setTimeout(resolve, 4000);
                    });
                }
                return auth;
            })().catch(function (err) {
                _fbAuthPromise = null;
                throw err;
            });
        }
        const auth = await _fbAuthPromise;
        const user = auth.currentUser;
        if (!user) {
            throw new Error("Please sign in from satijapaper.com/dashboard/ first.");
        }
        return user.getIdToken();
    }

    const inFlightGets = new Map();
    const CACHEABLE_READS = new Set(["getDashboardData", "getProductMasterList", "getPartyList"]);

    async function postApi(baseUrl, payload, useAuth) {
        const headers = { "Content-Type": useAuth ? "application/json" : "text/plain;charset=utf-8" };
        if (useAuth) {
            const token = await getFirebaseIdToken();
            headers["Authorization"] = "Bearer " + token;
        }
        const response = await fetch(baseUrl, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(payload)
        });
        if (useAuth && response.status === 401) {
            throw new Error("Session expired. Please reopen WMS from satijapaper.com/dashboard/.");
        }
        const json = await response.json();
        window.__wmsCache.invalidateAll();
        return json;
    }

    async function executeGasCall(funcName, args) {
        const isD1Post = USE_CLOUDFLARE_D1 && D1_POST_ACTIONS.has(funcName);
        const isD1Get = USE_CLOUDFLARE_D1 && D1_GET_ACTIONS.has(funcName);

        if (funcName === "processData") {
            const rawPayload = args[0];
            const payload = typeof rawPayload === "string" ? JSON.parse(rawPayload) : rawPayload;
            return postApi(isD1Post ? D1_API_URL : APPS_SCRIPT_URL, payload, isD1Post);
        }

        if (funcName === "updateRecord") {
            const [sheetName, rowNumber, updatedValues] = args;
            return postApi(isD1Post ? D1_API_URL : APPS_SCRIPT_URL, {
                action: "updateRecord",
                sheetName: sheetName,
                rowNumber: rowNumber,
                updatedValues: typeof updatedValues === "string" ? JSON.parse(updatedValues) : updatedValues
            }, isD1Post);
        }

        if (funcName === "deleteRecord") {
            const [sheetName, rowNumber] = args;
            return postApi(isD1Post ? D1_API_URL : APPS_SCRIPT_URL, {
                action: "deleteRecord",
                sheetName: sheetName,
                rowNumber: rowNumber
            }, isD1Post);
        }

        if (funcName === "saveProductMasterItem") {
            return postApi(isD1Post ? D1_API_URL : APPS_SCRIPT_URL, {
                action: "saveProductMasterItem",
                item: args[0]
            }, isD1Post);
        }

        if (funcName === "savePartyMasterItem") {
            return postApi(isD1Post ? D1_API_URL : APPS_SCRIPT_URL, {
                action: "savePartyMasterItem",
                item: args[0]
            }, isD1Post);
        }

        if (funcName === "rebuildAllMaster" && isD1Post) {
            return postApi(D1_API_URL, { action: "rebuildAllMaster" }, true);
        }

        // Read actions: GET requests with in-flight deduplication
        const params = new URLSearchParams();
        params.append("action", funcName);

        if (funcName === "getTodayLog") {
            params.append("sheet", args[0] || "SalesLog");
            if (args[1]) params.append("warehouse", args[1]);
        } else if (funcName === "getLogsByDateRange") {
            params.append("sheet", args[0] || "");
            params.append("fromDate", args[1] || "");
            params.append("toDate", args[2] || "");
            if (args[3]) params.append("warehouse", args[3]);
        } else if (funcName === "searchRecords") {
            params.append("sheet", args[0] || "");
            params.append("party", args[1] || "");
            params.append("product", args[2] || "");
            params.append("fromDate", args[3] || "");
            params.append("toDate", args[4] || "");
            if (args[5]) params.append("warehouse", args[5]);
        } else if (funcName === "getProductsFromSheet" || funcName === "getPartiesFromSheet") {
            params.append("sheet", args[0] || "");
            if (args[1]) params.append("warehouse", args[1]);
        } else if (funcName === "getTallyStockReport" || funcName === "getDailyStockLedger") {
            params.append("fromDate", args[0] || "");
            params.append("toDate", args[1] || "");
            params.append("warehouse", args[2] || "All");
            params.append("mill", args[3] || "");
            params.append("product", args[4] || "");
        }

        const baseUrl = isD1Get ? D1_API_URL : APPS_SCRIPT_URL;
        const url = baseUrl + (baseUrl.includes("?") ? "&" : "?") + params.toString();

        if (inFlightGets.has(url)) {
            return inFlightGets.get(url);
        }

        const reqPromise = (async function () {
            try {
                const headers = {};
                if (isD1Get) {
                    const token = await getFirebaseIdToken();
                    headers["Authorization"] = "Bearer " + token;
                }
                const response = await fetch(url, { cache: "no-store", headers: headers });
                if (isD1Get && response.status === 401) {
                    throw new Error("Session expired. Please reopen WMS from satijapaper.com/dashboard/.");
                }
                const text = await response.text();
                if (funcName === "initUnifiedProductMaster") {
                    window.__wmsCache.invalidateAll();
                } else if (CACHEABLE_READS.has(funcName)) {
                    try {
                        const parsed = JSON.parse(text);
                        window.__wmsCache.set(funcName, parsed);
                    } catch (_) {}
                } else if (funcName === "getTodayLog" || funcName === "getLogsByDateRange") {
                    // Auto-scroll to the Today's Activity / Log table rendered below the Dashboard table
                    setTimeout(function () {
                        try {
                            const headings = document.querySelectorAll("h3");
                            for (let i = headings.length - 1; i >= 0; i--) {
                                const txt = (headings[i].textContent || "").trim();
                                if (/^Today's\s+(Purchases|Sales|Transfers)/i.test(txt) || /records\)/i.test(txt)) {
                                    const card = headings[i].closest("div.rounded-\\[2\\.5rem\\]") || headings[i].parentElement;
                                    if (card) {
                                        card.scrollIntoView({ behavior: "smooth", block: "start" });
                                        break;
                                    }
                                }
                            }
                        } catch (_) {}
                    }, 180);
                }
                return text;
            } finally {
                inFlightGets.delete(url);
            }
        })();

        inFlightGets.set(url, reqPromise);
        return reqPromise;
    }

    // Drop-in google.script.run proxy bridge
    window.google = {
        script: {
            get run() {
                let successHandler = () => {};
                let failureHandler = (err) => console.error(err);

                const handler = {
                    get(target, prop) {
                        if (prop === "withSuccessHandler") {
                            return function (fn) {
                                successHandler = fn;
                                return new Proxy({}, handler);
                            };
                        }
                        if (prop === "withFailureHandler") {
                            return function (fn) {
                                failureHandler = fn;
                                return new Proxy({}, handler);
                            };
                        }
                        return function (...args) {
                            executeGasCall(prop, args)
                                .then((data) => successHandler(data))
                                .catch((err) => {
                                    console.error("API Call Error (" + prop + "):", err);
                                    failureHandler(err);
                                });
                        };
                    }
                };

                return new Proxy({}, handler);
            }
        }
    };

    // Floating "Scroll to Top" button (scrolls WMS <main> container cleanly on desktop & mobile)
    function initScrollTopButton() {
        if (document.getElementById("sp-scroll-top-btn")) return;
        const style = document.createElement("style");
        style.textContent =
            "#sp-scroll-top-btn{position:fixed;right:22px;bottom:22px;z-index:9000;" +
            "display:inline-flex;align-items:center;gap:5px;padding:10px 14px;border-radius:999px;" +
            "border:1.5px solid rgba(255,255,255,0.25);background:#0f172a;color:#fff;" +
            "font:800 12px/1 'Inter',sans-serif;letter-spacing:.4px;cursor:pointer;" +
            "box-shadow:0 10px 24px rgba(15,23,42,0.35);opacity:0;pointer-events:none;" +
            "transform:translateY(10px);transition:opacity .2s,transform .2s,background .2s;}" +
            "#sp-scroll-top-btn.show{opacity:1;pointer-events:auto;transform:translateY(0);}" +
            "#sp-scroll-top-btn:hover{background:#2563eb;}" +
            "@media(max-width:768px){#sp-scroll-top-btn{right:14px;bottom:120px;padding:9px 12px;font-size:11px;}}";
        document.head.appendChild(style);

        const btn = document.createElement("button");
        btn.id = "sp-scroll-top-btn";
        btn.type = "button";
        btn.title = "Scroll to Top";
        btn.innerHTML = "<span>↑</span><span>Top</span>";
        btn.addEventListener("click", function () {
            const main = document.querySelector("main");
            if (main) main.scrollTo({ top: 0, behavior: "smooth" });
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
        document.body.appendChild(btn);

        let boundMain = null;
        function syncVisibility() {
            const mTop = boundMain ? boundMain.scrollTop : 0;
            const wTop = window.scrollY || document.documentElement.scrollTop || 0;
            btn.classList.toggle("show", mTop > 250 || wTop > 250);
        }
        function attachMain() {
            const m = document.querySelector("main");
            if (m && m !== boundMain) {
                boundMain = m;
                m.addEventListener("scroll", syncVisibility, { passive: true });
                syncVisibility();
            }
        }
        window.addEventListener("scroll", syncVisibility, { passive: true });
        attachMain();
        const obs = new MutationObserver(attachMain);
        obs.observe(document.body, { childList: true, subtree: true });
    }

    if (document.body) {
        initScrollTopButton();
    } else {
        document.addEventListener("DOMContentLoaded", initScrollTopButton);
    }
})();
