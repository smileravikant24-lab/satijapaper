/**
 * Shared Satija Paper WMS Google Apps Script Bridge + Local Cache + Dedup.
 * Eliminates duplicated bridge code across index.html and operator.html
 * and provides instant 0ms hydration + in-flight GET deduplication.
 */
(function () {
    const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzlacDY0a57_q_bnch1hLZRVIMX3l6-mcjwykdjes0dxLpmuWUcCOlZa-xGKwHm-mij/exec";
    const CACHE_PREFIX = "sp_wms_cache_v3:";
    const DATA_CACHE_KEYS = ["getDashboardData", "getProductMasterList", "getPartyList", "salesReportData"];

    window.APPS_SCRIPT_URL = APPS_SCRIPT_URL;

    // Lightweight UI shortcut guard (no CPU-heavy debugger polling intervals)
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
            } catch (_) {
                // Ignore quota/private-mode storage errors
            }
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

    const inFlightGets = new Map();
    const CACHEABLE_READS = new Set(["getDashboardData", "getProductMasterList", "getPartyList"]);

    async function postGas(payload) {
        const response = await fetch(APPS_SCRIPT_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" }, // avoids CORS preflight
            body: JSON.stringify(payload)
        });
        const json = await response.json();
        window.__wmsCache.invalidateAll();
        return json;
    }

    async function executeGasCall(funcName, args) {
        if (funcName === "processData") {
            const rawPayload = args[0];
            const payload = typeof rawPayload === "string" ? JSON.parse(rawPayload) : rawPayload;
            return postGas(payload);
        }

        if (funcName === "updateRecord") {
            const [sheetName, rowNumber, updatedValues] = args;
            return postGas({
                action: "updateRecord",
                sheetName: sheetName,
                rowNumber: rowNumber,
                updatedValues: typeof updatedValues === "string" ? JSON.parse(updatedValues) : updatedValues
            });
        }

        if (funcName === "deleteRecord") {
            const [sheetName, rowNumber] = args;
            return postGas({
                action: "deleteRecord",
                sheetName: sheetName,
                rowNumber: rowNumber
            });
        }

        if (funcName === "saveProductMasterItem") {
            return postGas({
                action: "saveProductMasterItem",
                item: args[0]
            });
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

        const url = APPS_SCRIPT_URL + (APPS_SCRIPT_URL.includes("?") ? "&" : "?") + params.toString();

        if (inFlightGets.has(url)) {
            return inFlightGets.get(url);
        }

        const reqPromise = (async function () {
            try {
                const response = await fetch(url, { cache: "no-store" });
                const text = await response.text();
                if (funcName === "initUnifiedProductMaster") {
                    window.__wmsCache.invalidateAll();
                } else if (CACHEABLE_READS.has(funcName)) {
                    try {
                        const parsed = JSON.parse(text);
                        window.__wmsCache.set(funcName, parsed);
                    } catch (_) {}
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
                            if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL === "YOUR_APPS_SCRIPT_WEB_APP_URL_HERE") {
                                const errMsg = "Apps Script URL configure nahi hai! gas-bridge.js me APPS_SCRIPT_URL replace karein.";
                                console.warn(errMsg);
                                if (typeof Swal !== "undefined") {
                                    Swal.fire({
                                        icon: "warning",
                                        title: "Web App URL Missing",
                                        text: "gas-bridge.js me APPS_SCRIPT_URL update karein.",
                                        background: "#0f172a",
                                        color: "#fff"
                                    });
                                }
                                failureHandler(new Error(errMsg));
                                return;
                            }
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
})();
