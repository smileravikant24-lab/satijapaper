const { useState, useEffect, useMemo, useRef } = React;
const WAREHOUSES = ["Khera Kalan", "Mukherjee Nagar", "By Truck"];
const SALES_PERSONS = ["Chandresh Sale", "Dilip Sale", "Mr. Mukesh Shukla", "Mr. Pawan Negi", "Mr. Pranav Satija", "Mr. Rishabh Jain", "Mr. Sonu Chauhan", "DA DD"];
const LOGO_URL = "https://lh3.googleusercontent.com/d/1yncNH52_uB8UKEaz6ut1eoqqMwN0gnEl";
const PURCHASE_ORDERS_API_URL = "https://script.google.com/macros/s/AKfycbxERIcFjijQaky9Ra-P14IoBjF6qEiCzjFdnB6RDg1l37WRV1Pl-QSVHKecR3I3np7a/exec";

// ── System-wide number formatting ────────────────────────────────────
function n2(value, forceMoney) {
    const num = Number(value);
    if (!isFinite(num)) return value;
    const rounded = Math.round((num + Number.EPSILON) * 100) / 100;
    return forceMoney ? rounded.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : rounded;
}

function fmtCell(v) { return typeof v === 'number' ? n2(v) : v; }

const reportHeaderKey = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const reportField = (row, aliases) => {
    const keys = new Set(aliases.map(reportHeaderKey));
    const header = Object.keys(row).find(key => keys.has(reportHeaderKey(key)));
    return header ? row[header] : '';
};
const reportNumber = value => {
    const text = String(value === undefined || value === null ? '' : value).trim();
    const direct = Number(text);
    if (Number.isFinite(direct)) return direct;
    const parsed = Number(text.replace(/[^0-9.+-]/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
};
const parseReportDate = value => {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'number') {
        const d = new Date(value);
        return Number.isFinite(d.getTime()) ? d : null;
    }
    const text = String(value).trim();
    if (!text) return null;
    if (/^\d{10,13}$/.test(text)) {
        const d = new Date(Number(text));
        return Number.isFinite(d.getTime()) ? d : null;
    }
    const isoDate = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoDate) {
        const d = new Date(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3]));
        if (d.getFullYear() === Number(isoDate[1]) && d.getMonth() === Number(isoDate[2]) - 1 && d.getDate() === Number(isoDate[3])) {
            return d;
        }
        return null;
    }
    const dayFirst = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    const d = dayFirst
        ? new Date(Number(dayFirst[3]), Number(dayFirst[2]) - 1, Number(dayFirst[1]))
        : new Date(text);
    return Number.isFinite(d.getTime()) ? d : null;
};
const reportMonth = value => {
    const date = parseReportDate(value);
    if (!date) return { key: 'undated', label: 'Undated' };
    const year = date.getFullYear(), month = date.getMonth() + 1;
    return {
        key: `${year}-${String(month).padStart(2, '0')}`,
        label: date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    };
};
const reportDateKey = value => {
    const date = parseReportDate(value);
    if (!date) return 'undated';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const reportDateDisplay = dateKey => {
    if (!dateKey || dateKey === 'undated') return 'Undated';
    const parts = String(dateKey).split('-');
    return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : dateKey;
};
const normLookupKey = value => String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();

const buildPurchaseEnrichmentMaps = (purchaseRows, purchaseOrders) => {
    const orderDateByPo = new Map();
    if (Array.isArray(purchaseOrders)) {
        purchaseOrders.forEach(order => {
            const poKey = normLookupKey(order && order.id);
            if (!poKey) return;
            const rawOrderDate = (order && (order.poDate || order.orderDate || order.createdAt)) || '';
            const dKey = reportDateKey(rawOrderDate);
            const mInfo = reportMonth(rawOrderDate);
            if (dKey !== 'undated') {
                orderDateByPo.set(poKey, { dateKey: dKey, monthKey: mInfo.key, monthLabel: mInfo.label });
            }
        });
    }

    const byPoProduct = new Map();
    const byPoDate = new Map();
    if (Array.isArray(purchaseRows)) {
        purchaseRows.forEach(pRow => {
            const poRaw = String(reportField(pRow, ['PO No.', 'PO No', 'PO Number', 'Purchase Order No']) || '').trim();
            const poKey = normLookupKey(poRaw);
            const prodKey = normLookupKey(reportField(pRow, ['Product']));
            const pDateRaw = reportField(pRow, ['Date']);
            const pDateKey = reportDateKey(pDateRaw);
            const pMonth = reportMonth(pDateRaw);
            const qty = reportNumber(reportField(pRow, ['Qty', 'Quantity']));
            const rawPrice = reportNumber(reportField(pRow, ['Price', 'Raw Price']));
            const insurance = reportNumber(reportField(pRow, ['Insurance']));
            const cartage = reportNumber(reportField(pRow, ['Cartage']));
            const loading = reportNumber(reportField(pRow, ['Loading']));

            if (poKey && pDateKey !== 'undated' && !byPoDate.has(poKey)) {
                byPoDate.set(poKey, { dateKey: pDateKey, monthKey: pMonth.key, monthLabel: pMonth.label });
            }
            if (!poKey || !prodKey) return;
            const mapKey = `${poKey}||${prodKey}`;
            if (!byPoProduct.has(mapKey)) {
                byPoProduct.set(mapKey, {
                    dateKey: pDateKey,
                    monthKey: pMonth.key,
                    monthLabel: pMonth.label,
                    qty: 0,
                    rawAmount: 0,
                    insurance: 0,
                    purchaseFreight: 0
                });
            }
            const bucket = byPoProduct.get(mapKey);
            if (bucket.dateKey === 'undated' && pDateKey !== 'undated') {
                bucket.dateKey = pDateKey;
                bucket.monthKey = pMonth.key;
                bucket.monthLabel = pMonth.label;
            }
            bucket.qty += qty;
            bucket.rawAmount += rawPrice * qty;
            bucket.insurance += insurance;
            bucket.purchaseFreight += cartage + loading;
        });
    }
    return { orderDateByPo, byPoProduct, byPoDate };
};

const prepareSalesReportRow = (row, enrichment) => {
    const saleDateRaw = reportField(row, ['Date']);
    const saleMonth = reportMonth(saleDateRaw);
    const saleDateKey = reportDateKey(saleDateRaw);
    const warehouse = reportField(row, ['Warehouse']) || String(row._sheetName || '').replace(/^SalesLog_/i, '');
    const amount = reportNumber(reportField(row, ['Amount', 'Revenue']));
    const profit = reportNumber(reportField(row, ['Profit', 'Gross Profit', 'Total GP']));
    const qty = reportNumber(reportField(row, ['Qty', 'Quantity']));
    const rateValue = reportField(row, ['Rate']);
    const buyPriceValue = reportField(row, ['Buy Price', 'Cost Price']);
    const poNo = String(reportField(row, ['PO No', 'PO Number', 'Purchase Order No']) || '').trim();
    const poKey = normLookupKey(poNo);
    const prodKey = normLookupKey(reportField(row, ['Product']));

    const pOrderDate = enrichment && poKey && enrichment.orderDateByPo ? enrichment.orderDateByPo.get(poKey) : null;
    const pMatch = enrichment && poKey && prodKey ? enrichment.byPoProduct.get(`${poKey}||${prodKey}`) : null;
    const pPoDate = enrichment && poKey ? enrichment.byPoDate.get(poKey) : null;
    const directPurchaseDate = reportField(row, ['Purchase Date']);
    const directPurchaseDateKey = directPurchaseDate ? reportDateKey(directPurchaseDate) : 'undated';
    const directPurchaseMonth = directPurchaseDate ? reportMonth(directPurchaseDate) : { key: 'undated', label: 'Undated' };

    const purchaseDateSource = pOrderDate
        || (directPurchaseDateKey !== 'undated' ? { dateKey: directPurchaseDateKey, monthKey: directPurchaseMonth.key, monthLabel: directPurchaseMonth.label } : null)
        || (pMatch && pMatch.dateKey !== 'undated' ? pMatch : null)
        || (pPoDate && pPoDate.dateKey !== 'undated' ? pPoDate : null);
    const purchaseDateKey = purchaseDateSource ? purchaseDateSource.dateKey : saleDateKey;
    const purchaseMonthKey = purchaseDateSource ? purchaseDateSource.monthKey : saleMonth.key;
    const purchaseMonth = purchaseDateSource ? purchaseDateSource.monthLabel : saleMonth.label;

    const rawPriceFromSale = reportField(row, ['Raw Price']);
    const rawPrice = rawPriceFromSale !== '' && rawPriceFromSale !== null && rawPriceFromSale !== undefined
        ? reportNumber(rawPriceFromSale)
        : (pMatch && pMatch.qty > 0 ? (pMatch.rawAmount / pMatch.qty) : (buyPriceValue === '' || buyPriceValue === null || buyPriceValue === undefined ? null : reportNumber(buyPriceValue)));

    const insuranceFromSale = reportField(row, ['Insurance']);
    const insurance = insuranceFromSale !== '' && insuranceFromSale !== null && insuranceFromSale !== undefined
        ? reportNumber(insuranceFromSale)
        : (pMatch && pMatch.qty > 0 ? (pMatch.insurance * (qty / pMatch.qty)) : 0);

    const salesFreightRaw = reportNumber(reportField(row, ['Freight']));
    const freightRecovered = String(reportField(row, ['Recovered?']) || '').trim().toLowerCase() === 'yes';
    const salesFreight = freightRecovered ? 0 : salesFreightRaw;
    const purchaseFreight = pMatch && pMatch.qty > 0 ? (pMatch.purchaseFreight * (qty / pMatch.qty)) : 0;
    const freight = salesFreight + purchaseFreight;
    const cogs = amount - profit;

    return {
        ...row,
        _reportDateKey: saleDateKey,
        _reportMonthKey: saleMonth.key,
        _reportMonth: saleMonth.label,
        _saleDateKey: saleDateKey,
        _saleDateDisplay: reportDateDisplay(saleDateKey),
        _saleMonthKey: saleMonth.key,
        _saleMonth: saleMonth.label,
        _purchaseDateKey: purchaseDateKey,
        _purchaseDateDisplay: reportDateDisplay(purchaseDateKey),
        _purchaseMonthKey: purchaseMonthKey,
        _purchaseMonth: purchaseMonth,
        _reportWarehouse: String(warehouse || 'Unknown'),
        _reportParty: String(reportField(row, ['Party Name', 'Party']) || 'Unknown'),
        _reportSalesPerson: String(reportField(row, ['Sales Person']) || 'Unknown'),
        _reportMill: String(reportField(row, ['Mills', 'Mill']) || 'Unknown'),
        _reportProduct: String(reportField(row, ['Product']) || 'Unknown'),
        _reportPO: poNo,
        _reportBill: String(reportField(row, ['Bill No', 'Bill No.']) || ''),
        _reportQty: qty,
        _reportRate: rateValue === '' || rateValue === null || rateValue === undefined ? null : reportNumber(rateValue),
        _reportBuyPrice: buyPriceValue === '' || buyPriceValue === null || buyPriceValue === undefined ? null : reportNumber(buyPriceValue),
        _reportRawPrice: rawPrice,
        _reportInsurance: insurance,
        _reportFreight: freight,
        _reportRevenue: amount,
        _reportProfit: profit,
        _reportCOGS: cogs,
        _reportVariableCost: cogs
    };
};

const Toast = Swal.mixin({
    toast: true, position: 'bottom', showConfirmButton: false, timer: 2500, timerProgressBar: true,
    background: '#0f172a', color: '#ffffff',
    didOpen: (toast) => { toast.addEventListener('mouseenter', Swal.stopTimer); toast.addEventListener('mouseleave', Swal.resumeTimer); }
});

function App() {
    const [ledgerData, setLedgerData] = useState([]);
    const [activeTab, setActiveTab] = useState('dashboard');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [dashData, setDashData] = useState(() => (window.__wmsCache && window.__wmsCache.get('getDashboardData')) || { items: [], totalValue: 0 });
    const [selectedWH, setSelectedWH] = useState(WAREHOUSES[0]);
    const [masterItems, setMasterItems] = useState(() => (window.__wmsCache && window.__wmsCache.get('getProductMasterList')) || []);
    const [parties, setParties] = useState(() => (window.__wmsCache && window.__wmsCache.get('getPartyList')) || []);
    const [orderItems, setOrderItems] = useState([]);
    const [logModal, setLogModal] = useState({ show: false, title: '', data: [], refreshQuery: null });
    const [searchQuery, setSearchQuery] = useState('');
    const [partySearch, setPartySearch] = useState('');
    const [showResults, setShowResults] = useState(false);
    const [showParties, setShowParties] = useState(false);

    const [btnLoad, setBtnLoad] = useState({
        todayPurchase: false, todaySales: false, todayTransfer: false,
        histPurchase: false, histSales: false, histTransfer: false,
        summary: false, ledger: false, modifySearch: false,
        saveTxn: false, saveEdit: false, dlCsv: false, dlPdf: false,
        dlLedger: false, dlSummary: false
    });
    const setBtn = (k, v) => setBtnLoad(prev => ({ ...prev, [k]: v }));
    const transactionSubmitInFlight = useRef(false);

    const [historyFromDate, setHistoryFromDate] = useState(new Date().toISOString().split('T')[0]);
    const [historyToDate, setHistoryToDate] = useState(new Date().toISOString().split('T')[0]);
    const [historyWarehouse, setHistoryWarehouse] = useState('');
    const [modifySheet, setModifySheet] = useState('SalesLog');
    const [modifyWarehouse, setModifyWarehouse] = useState('');
    const [modifyParty, setModifyParty] = useState('');
    const [modifyProduct, setModifyProduct] = useState('');
    const [modifyFromDate, setModifyFromDate] = useState('');
    const [modifyToDate, setModifyToDate] = useState('');
    const [modifyDatePreset, setModifyDatePreset] = useState('');
    const modifySheetInputRef = useRef(null);
    const modifyWarehouseInputRef = useRef(null);
    const modifyPartyInputRef = useRef(null);
    const modifyProductInputRef = useRef(null);
    const modifyFromDateInputRef = useRef(null);
    const modifyToDateInputRef = useRef(null);
    const [modifyResults, setModifyResults] = useState([]);
    const [modifySearchMessage, setModifySearchMessage] = useState('');
    const [editingRow, setEditingRow] = useState(null);
    const [editValues, setEditValues] = useState({});
    const [sheetParties, setSheetParties] = useState([]);
    const [sheetProducts, setSheetProducts] = useState([]);
    const [showModifyPartyDD, setShowModifyPartyDD] = useState(false);
    const [showModifyProductDD, setShowModifyProductDD] = useState(false);
    const [showEditProductDD, setShowEditProductDD] = useState(false);
    const [showEditPartyDD, setShowEditPartyDD] = useState(false);
    const [showEditMillDD, setShowEditMillDD] = useState(false);
    const modifyResultsRef = useRef(null);
    const [reportData, setReportData] = useState([]);
    const [repFilters, setRepFilters] = useState({ from: new Date().toISOString().split('T')[0], to: new Date().toISOString().split('T')[0], wh: 'All' });

    const [globalSearch, setGlobalSearch] = useState('');
    const [showGlobalDD, setShowGlobalDD] = useState(false);
    const [showPartyRepDD, setShowPartyRepDD] = useState(false);
    const [globalResults, setGlobalResults] = useState([]);
    const [globalLoading, setGlobalLoading] = useState(false);
    const [partyReport, setPartyReport] = useState([]);
    const [partyRepFilters, setPartyRepFilters] = useState({ from: new Date().toISOString().split('T')[0], to: new Date().toISOString().split('T')[0], party: '' });
    const [partyRepLoading, setPartyRepLoading] = useState(false);
    const [salesReportData, setSalesReportData] = useState(() => {
                const cached = window.__wmsCache && window.__wmsCache.get('salesReportData');
                return Array.isArray(cached) ? cached : [];
            });
    const [salesReportSource, setSalesReportSource] = useState('All');
    const [salesReportView, setSalesReportView] = useState('party');
    const [salesReportMonth, setSalesReportMonth] = useState('all');
    const [salesReportDate, setSalesReportDate] = useState('');
    const [salesReportSearch, setSalesReportSearch] = useState('');
    const [salesReportSort, setSalesReportSort] = useState({ key: 'totalGP', direction: -1 });
    const [salesReportStatus, setSalesReportStatus] = useState(() => {
                const cached = window.__wmsCache && window.__wmsCache.get('salesReportData');
                return Array.isArray(cached) && cached.length ? 'loaded' : 'idle';
            });
    const [salesReportError, setSalesReportError] = useState('');
    const [pendingTruckPOs, setPendingTruckPOs] = useState(() => {
        const cached = window.__wmsCache && window.__wmsCache.get('pendingTruckPOs');
        return Array.isArray(cached) ? cached : [];
    });
    const [expandedSalesReportRows, setExpandedSalesReportRows] = useState({});
    const [expandedCogsRows, setExpandedCogsRows] = useState({});
    const [expandedRevenueRows, setExpandedRevenueRows] = useState({});
    const [verifiedReportRows, setVerifiedReportRows] = useState(() => {
        try { return JSON.parse(localStorage.getItem('sp_wms_gp_verified_v1') || '{}') || {}; } catch (_) { return {}; }
    });
    const toggleVerifiedReportRow = (verifyKey) => {
        setVerifiedReportRows(prev => {
            const next = { ...prev };
            if (next[verifyKey]) delete next[verifyKey];
            else next[verifyKey] = true;
            try { localStorage.setItem('sp_wms_gp_verified_v1', JSON.stringify(next)); } catch (_) {}
            return next;
        });
    };
    const salesReportLoadInFlight = useRef(false);
    const dataRefreshInFlight = useRef(false);
    const modifyOptionsInFlight = useRef(false);
    const logModalRefreshInFlight = useRef(false);
    const reportLoadInFlight = useRef(false);
    const ledgerLoadInFlight = useRef(false);
    const modifySearchInFlight = useRef(false);
    const globalSearchInFlight = useRef(false);
    const partyReportInFlight = useRef(false);
    const partyReportQuery = useRef(null);
    const tallyReportQuery = useRef(null);
    const ledgerQuery = useRef(null);
    const modifySearchQuery = useRef(null);
    const tallyReportRequested = useRef(false);
    const ledgerRequested = useRef(false);
    const modifySearchRequested = useRef(false);
    const globalSearchRequested = useRef('');
    const partyReportRequested = useRef(false);
    const autoRefreshCallback = useRef(null);

    // ── Product Master Catalog States ──
    const [pmSearch, setPmSearch] = useState('');
    const [pmFilterMill, setPmFilterMill] = useState('All');
    const [pmEditingItem, setPmEditingItem] = useState(null);
    const [pmForm, setPmForm] = useState({
        mill: '',
        name: '',
        baseUnit: 'Ream',
        supplier: '',
        reamPerBox: '5',
        kgPerReam: '0',
        status: 'Active'
    });
    const [pmLoading, setPmLoading] = useState(false);

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0], warehouse: '', toWarehouse: '',
        mill: '', product: '', qty: '', price: '', billType: 'B',
        salesPerson: '', partyName: '', padNo: '', billNo: '', netBillNo: '',
        discount: '0', freight: '0', freightRecovered: 'No',
        insurance: '0', cartage: '0', loading: '0'
    });

    const isNetMode = formData.billType === 'N';
    const isConfigured = window.APPS_SCRIPT_URL && window.APPS_SCRIPT_URL !== "YOUR_APPS_SCRIPT_WEB_APP_URL_HERE";

    const loadSalesReport = (isAutomatic = false) => {
        const autoRun = isAutomatic === true;
        if (salesReportLoadInFlight.current) return;
        salesReportLoadInFlight.current = true;
        if (!autoRun) {
            setSalesReportStatus('loading');
            setSalesReportError('');
        }
        if (!isConfigured || typeof google === 'undefined') {
            salesReportLoadInFlight.current = false;
            setSalesReportError('Apps Script URL is not configured.');
            if (!autoRun) setSalesReportStatus('error');
            return;
        }

        const fetchGasLogs = sheetName => new Promise((resolve, reject) => {
            google.script.run
                .withSuccessHandler(res => {
                    try {
                        const rows = JSON.parse(res);
                        resolve(Array.isArray(rows) ? rows : []);
                    } catch (err) { reject(err); }
                })
                .withFailureHandler(reject)
                .getLogsByDateRange(sheetName, '1900-01-01', '2099-12-31');
        });

        const fetchPurchaseOrders = () => {
            const cache = window.__wmsCache;
            if (autoRun && cache) {
                const cachedOrders = cache.get('purchaseOrdersTruck');
                if (Array.isArray(cachedOrders) && cache.isFresh('purchaseOrdersTruck', 5 * 60 * 1000)) {
                    return Promise.resolve(cachedOrders);
                }
            }
            return new Promise(resolve => {
                google.script.run
                    .withSuccessHandler(res => {
                        try {
                            const data = typeof res === 'string' ? JSON.parse(res) : res;
                            const orders = Array.isArray(data && data.orders) ? data.orders : [];
                            if (cache && orders.length) cache.set('purchaseOrdersTruck', orders);
                            resolve(orders);
                        } catch (_) {
                            resolve((cache && cache.get('purchaseOrdersTruck')) || []);
                        }
                    })
                    .withFailureHandler(() => resolve((cache && cache.get('purchaseOrdersTruck')) || []))
                    .getPurchaseOrders();
            });
        };

        Promise.all([
            fetchGasLogs('SalesLog'),
            fetchGasLogs('PurchaseLog').catch(() => []),
            fetchPurchaseOrders()
        ]).then(([salesRows, purchaseRows, purchaseOrders]) => {
            const enrichment = buildPurchaseEnrichmentMaps(purchaseRows, purchaseOrders);
            const prepared = salesRows.map(r => prepareSalesReportRow(r, enrichment));
            const soldTruckPoKeys = new Set(
                prepared
                    .filter(r => r._reportWarehouse.toLowerCase() === 'by truck' && r._reportPO)
                    .map(r => normLookupKey(r._reportPO))
            );
            const pendingMap = new Map();
            (Array.isArray(purchaseRows) ? purchaseRows : []).forEach(pRow => {
                const wh = String(reportField(pRow, ['Warehouse']) || String(pRow._sheetName || '').replace(/^PurchaseLog_/i, '')).trim();
                if (wh.toLowerCase() !== 'by truck') return;
                const poNo = String(reportField(pRow, ['PO No.', 'PO No', 'PO Number', 'Purchase Order No']) || '').trim();
                const poKey = normLookupKey(poNo);
                if (!poKey || soldTruckPoKeys.has(poKey)) return;
                if (!pendingMap.has(poKey)) {
                    const ordInfo = enrichment.orderDateByPo && enrichment.orderDateByPo.get(poKey);
                    const pDate = ordInfo ? reportDateDisplay(ordInfo.dateKey) : reportDateDisplay(reportDateKey(reportField(pRow, ['Date'])));
                    pendingMap.set(poKey, { poNo, date: pDate, qty: 0, items: 0 });
                }
                const entry = pendingMap.get(poKey);
                entry.qty += reportNumber(reportField(pRow, ['Qty', 'Quantity']));
                entry.items += 1;
            });
            const pendingList = [...pendingMap.values()].sort((a, b) => a.poNo.localeCompare(b.poNo, undefined, { numeric: true, sensitivity: 'base' }));
            setPendingTruckPOs(pendingList);
            if (window.__wmsCache) window.__wmsCache.set('pendingTruckPOs', pendingList);
            setSalesReportData(prepared);
            if (window.__wmsCache) window.__wmsCache.set('salesReportData', prepared);
            setSalesReportError('');
            const months = [...new Set(prepared.map(row => row._saleMonthKey).filter(month => month !== 'undated'))].sort();
            if (months.length && !autoRun) setSalesReportMonth(months[months.length - 1]);
            setSalesReportStatus('loaded');
        }).catch(err => {
            console.error('Sales report data error:', err);
            setSalesReportError((err && err.message) || 'Could not load sales report data.');
            if (!autoRun) setSalesReportStatus('error');
        }).finally(() => {
            salesReportLoadInFlight.current = false;
        });
    };

    // ── Reports ─────────────────────────────────────────────────────────
    const fetchTallyReport = (isAutomatic = false) => {
        if (!isAutomatic) {
            tallyReportRequested.current = true;
            tallyReportQuery.current = { ...repFilters };
        }
        if (!tallyReportRequested.current || !tallyReportQuery.current || reportLoadInFlight.current) return;
        reportLoadInFlight.current = true;
        if (!isAutomatic) setBtn('summary', true);
        if (typeof google !== 'undefined') {
            google.script.run
                .withSuccessHandler(res => {
                    try {
                        const data = JSON.parse(res);
                        setReportData(data);
                        if (!isAutomatic) {
                            if (data.length === 0) Toast.fire({ icon: 'info', title: 'No transactions found!' });
                            else Toast.fire({ icon: 'success', title: data.length + ' products loaded' });
                        }
                    } catch (err) {
                        console.error('Stock summary refresh failed:', err);
                        if (!isAutomatic) Toast.fire({ icon: 'error', title: err.message || 'Could not load stock summary.' });
                    } finally {
                        reportLoadInFlight.current = false;
                        if (!isAutomatic) setBtn('summary', false);
                    }
                })
                .withFailureHandler(err => {
                    reportLoadInFlight.current = false;
                    if (!isAutomatic) { setBtn('summary', false); Toast.fire({ icon: 'error', title: err.message }); }
                    else console.error('Stock summary refresh failed:', err);
                })
                .getTallyStockReport(tallyReportQuery.current.from, tallyReportQuery.current.to, tallyReportQuery.current.wh);
        } else {
            reportLoadInFlight.current = false;
            if (!isAutomatic) setBtn('summary', false);
        }
    };

    const fetchLedger = (isAutomatic = false) => {
        if (!isAutomatic) {
            if (!formData.product) return Toast.fire({ icon: 'warning', title: 'Select Product!' });
            ledgerRequested.current = true;
            ledgerQuery.current = { filters: { ...repFilters }, mill: formData.mill, product: formData.product };
        }
        if (!ledgerRequested.current || !ledgerQuery.current || ledgerLoadInFlight.current) return;
        ledgerLoadInFlight.current = true;
        if (!isAutomatic) setBtn('ledger', true);
        if (typeof google !== 'undefined') {
            google.script.run
                .withSuccessHandler(res => {
                    try {
                        const data = JSON.parse(res);
                        setLedgerData(data);
                        if (!isAutomatic) {
                            if (data.length === 0) Toast.fire({ icon: 'info', title: 'No transactions found!' });
                            else Toast.fire({ icon: 'success', title: data.length + ' rows loaded' });
                        }
                    } catch (err) {
                        console.error('Stock ledger refresh failed:', err);
                        if (!isAutomatic) Toast.fire({ icon: 'error', title: err.message || 'Could not load stock ledger.' });
                    } finally {
                        ledgerLoadInFlight.current = false;
                        if (!isAutomatic) setBtn('ledger', false);
                    }
                })
                .withFailureHandler(err => {
                    ledgerLoadInFlight.current = false;
                    if (!isAutomatic) { setBtn('ledger', false); Toast.fire({ icon: 'error', title: err.message }); }
                    else console.error('Stock ledger refresh failed:', err);
                })
                .getDailyStockLedger(
                    ledgerQuery.current.filters.from, ledgerQuery.current.filters.to,
                    ledgerQuery.current.filters.wh, ledgerQuery.current.mill, ledgerQuery.current.product
                );
        } else {
            ledgerLoadInFlight.current = false;
            if (!isAutomatic) setBtn('ledger', false);
        }
    };

    const downloadStockReportExcel = () => {
        if (reportData.length === 0) return Toast.fire({ icon: 'warning', title: 'Load report first!' });
        setBtn('dlSummary', true);
        let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><style>table{border-collapse:collapse;} th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:center;font-weight:bold;} th{background-color:#1e293b;color:white;text-transform:uppercase;} .text-left{text-align:left;}</style></head><body>`;
        html += `<table><tr><td colspan="6" style="border:none;text-align:left;font-size:14px;">SATIJA PAPER - STOCK SUMMARY (${repFilters.from} to ${repFilters.to})</td></tr><tr><td colspan="6" style="border:none;text-align:left;">Warehouse: ${repFilters.wh}</td></tr><tr><td colspan="6" style="border:none;"></td></tr>`;
        html += '<tr><th>Mill</th><th>Product</th><th>Opening Qty</th><th>Inwards Qty</th><th>Outwards Qty</th><th>Closing Qty</th></tr>';
        reportData.forEach(r => { html += `<tr><td class="text-left">${r.mill}</td><td class="text-left">${r.product}</td><td>${n2(r.opQty)}</td><td>${n2(r.inQty)}</td><td>${n2(r.outQty)}</td><td>${n2(r.clQty)}</td></tr>`; });
        html += '</table></body></html>';
        const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Stock_Summary_${repFilters.from}_to_${repFilters.to}.xls`; a.click();
        Toast.fire({ icon: 'success', title: 'Excel Downloaded!' });
        setBtn('dlSummary', false);
    };

    const downloadLedgerPDF = () => {
        if (ledgerData.length === 0) return Toast.fire({ icon: 'warning', title: 'Load Ledger first!' });
        setBtn('dlLedger', true);
        const grouped = {};
        ledgerData.forEach(row => {
            const dKey = row.dateSort || row.date;
            if (!grouped[dKey]) grouped[dKey] = { date: row.date, warehouses: {} };
            if (!grouped[dKey].warehouses[row.warehouse]) grouped[dKey].warehouses[row.warehouse] = [];
            grouped[dKey].warehouses[row.warehouse].push(row);
        });
        let html = '<html><head><meta charset="UTF-8"><style>body{font-family:Arial,sans-serif;font-size:10px;padding:20px;color:#000;}.header{text-align:center;margin-bottom:15px;border-bottom:3px solid #2563eb;padding-bottom:10px;}.header h1{font-size:22px;margin:0;font-weight:900;text-transform:uppercase;letter-spacing:3px;color:#1e40af;}.info{text-align:center;font-size:11px;color:#666;margin-bottom:20px;}.date-block{margin-bottom:25px;page-break-inside:avoid;}.date-title{background:#0f172a;color:#fff;padding:10px 15px;font-size:13px;font-weight:900;text-transform:uppercase;border-radius:6px 6px 0 0;}.wh-title{background:#e0e7ff;color:#1e3a8a;padding:7px 15px;font-size:11px;font-weight:900;text-transform:uppercase;border-left:4px solid #2563eb;}table{width:100%;border-collapse:collapse;margin-bottom:10px;}th,td{border:1px solid #333;padding:6px 10px;text-align:center;}th{background:#f1f5f9;font-weight:900;text-transform:uppercase;font-size:9px;}@media print{@page{size:A4;margin:10mm;}}</style></head><body>';
        html += '<div class="header"><h1>Satija Paper</h1><h2>Daily Stock Ledger</h2></div>';
        html += `<div class="info"><b>Product:</b> ${formData.mill} — ${formData.product}   |   <b>Period:</b> ${repFilters.from} to ${repFilters.to}</div>`;
        Object.keys(grouped).sort().forEach(dKey => {
            const block = grouped[dKey]; html += '<div class="date-block"><div class="date-title">📅 Date: ' + block.date + '</div>';
            Object.keys(block.warehouses).forEach(wh => {
                html += '<div class="wh-title">🏬 Warehouse: ' + wh + '</div><table><thead><tr><th>Opening Qty</th><th>Inward (+)</th><th>Outward (-)</th><th>Closing Qty</th></tr></thead><tbody>';
                block.warehouses[wh].forEach(r => { html += `<tr><td>${n2(r.opQty)}</td><td>+${n2(r.inQty)}</td><td>-${n2(r.outQty)}</td><td><b>${n2(r.clQty)}</b></td></tr>`; });
                html += '</tbody></table>';
            });
            html += '</div>';
        });
        html += '</body></html>';
        const win = window.open('', '_blank', 'width=1100,height=700'); win.document.write(html); win.document.close();
        setTimeout(() => { win.print(); win.close(); setBtn('dlLedger', false); }, 600);
    };

    const downloadLedgerCSV = () => {
        if (ledgerData.length === 0) return Toast.fire({ icon: 'warning', title: 'Pehle Ledger load karein!' });
        const uniqueDates = [...new Set(ledgerData.map(r => r.date))].sort();
        let htmlWorkbook = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><style>table { border-collapse: collapse; } th,td { border: 1px solid #cbd5e1; text-align: center; font-weight: bold; } th { background-color: #1e293b; color: white; }</style></head><body>`;
        uniqueDates.forEach(date => {
            htmlWorkbook += `<table id="sheet_${date.replace(/[^a-zA-Z0-9]/g, '_')}" style="margin-bottom:40px;"><tr><td colspan="5" style="border:none; text-align:left; font-size:14px; font-weight:bold;">SATIJA PAPER - STOCK LEDGER: ${date}</td></tr><tr><td colspan="5" style="border:none;">Product: ${formData.mill} - ${formData.product}</td></tr><tr><td colspan="5" style="border:none;"></td></tr><thead><tr><th>Warehouse</th><th>Opening Qty</th><th>Inward (+)</th><th>Outward (-)</th><th>Closing Qty</th></tr></thead><tbody>`;
            ledgerData.filter(r => r.date === date).forEach(r => { htmlWorkbook += `<tr><td style="text-align:left;">${r.warehouse}</td><td>${n2(r.opQty)}</td><td>+${n2(r.inQty)}</td><td>-${n2(r.outQty)}</td><td>${n2(r.clQty)}</td></tr>`; });
            htmlWorkbook += `</tbody></table>`;
        });
        htmlWorkbook += `</body></html>`;
        const blob = new Blob([htmlWorkbook], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Ledger_' + formData.product.replace(/[^a-zA-Z0-9]/g, '_') + '_Datewise.xls'; a.click(); Toast.fire({ icon: 'success', title: 'Workbook Downloaded!' });
    };

    const downloadExcelCSV = () => {
        if (!logModal.data || logModal.data.length === 0) return; setBtn('dlCsv', true);
        const headers = logModalColumns;
        let csv = headers.join(',') + '\n';
        logModal.data.forEach(row => { csv += headers.map(h => { const v = fmtCell(row[h]); return '"' + (v !== undefined && v !== null ? v.toString().replace(/"/g, '""') : '') + '"'; }).join(',') + '\n'; });
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (logModal.title || 'history').replace(/[^a-zA-Z0-9]/g, '_') + '.csv'; a.click(); setBtn('dlCsv', false);
    };

    const downloadPDF = () => {
        if (!logModal.data || logModal.data.length === 0) return; setBtn('dlPdf', true);
        const headers = logModalColumns;
        let tableHtml = '<html><head><meta charset="UTF-8"><style>body{font-family:Arial,sans-serif;font-size:10px;padding:20px;} table{width:100%;border-collapse:collapse;margin-top:10px;} th,td{border:1px solid #333;padding:6px 8px;text-align:left;white-space:nowrap;} th{background:#1e293b;color:white;font-weight:bold;text-transform:uppercase;} @media print{@page{size:landscape;margin:8mm;}}</style></head><body>';
        tableHtml += `<div style="text-align:center"><h1>Satija Paper</h1><h2>${logModal.title || 'Report'}</h2></div><table><thead><tr>` + headers.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>';
        logModal.data.forEach(row => { tableHtml += '<tr>' + headers.map(h => { const v = fmtCell(row[h]); return '<td>' + (v !== undefined && v !== null ? v : '-') + '</td>'; }).join('') + '</tr>'; });
        tableHtml += '</tbody></table></body></html>';
        const win = window.open('', '_blank'); win.document.write(tableHtml); win.document.close();
        setTimeout(() => { win.print(); win.close(); setBtn('dlPdf', false); }, 600);
    };

    // ── Party Report Excel download ──────────────────────────────────────
    const downloadPartyReportExcel = () => {
        if (partyReport.length === 0) return Toast.fire({ icon: 'warning', title: 'Load report first!' });
        let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><style>table{border-collapse:collapse;} th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:center;font-weight:bold;} th{background-color:#1e293b;color:white;text-transform:uppercase;} .text-left{text-align:left;}</style></head><body>`;
        html += `<table><tr><td colspan="6" style="border:none;text-align:left;font-size:14px;">SATIJA PAPER - PARTY-WISE SALES (${partyRepFilters.from} to ${partyRepFilters.to})</td></tr><tr><td colspan="6" style="border:none;"></td></tr>`;
        html += '<tr><th>#</th><th>Party Name</th><th>Bills</th><th>Total Qty</th><th>Total Amount</th><th>Total Profit</th></tr>';
        partyReport.forEach((p, i) => { html += `<tr><td>${i + 1}</td><td class="text-left">${p.party}</td><td>${p.bills}</td><td>${n2(p.totalQty)}</td><td>${p.totalAmt.toFixed(2)}</td><td>${p.totalProfit.toFixed(2)}</td></tr>`; });
        html += '</table></body></html>';
        const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Party_Report_${partyRepFilters.from}_to_${partyRepFilters.to}.xls`; a.click();
        Toast.fire({ icon: 'success', title: 'Excel Downloaded!' });
    };

    // ── Data loading ─────────────────────────────────────────────────────
    useEffect(() => { refreshData(); }, []);
    const loadModifyOptions = () => {
        if (activeTab !== 'modify' || typeof google === 'undefined' || modifyOptionsInFlight.current) return;
        modifyOptionsInFlight.current = true;
        let pending = 2;
        const finish = err => {
            if (err) console.error('Modify options refresh failed:', err);
            pending--;
            if (pending === 0) modifyOptionsInFlight.current = false;
        };
        google.script.run
            .withSuccessHandler(res => {
                try { setSheetParties(JSON.parse(res)); finish(); }
                catch (err) { finish(err); }
            })
            .withFailureHandler(finish)
            .getPartiesFromSheet(modifySheet, modifyWarehouse);
        google.script.run
            .withSuccessHandler(res => {
                try { setSheetProducts(JSON.parse(res)); finish(); }
                catch (err) { finish(err); }
            })
            .withFailureHandler(finish)
            .getProductsFromSheet(modifySheet, modifyWarehouse);
    };
    useEffect(() => { loadModifyOptions(); }, [activeTab, modifySheet, modifyWarehouse]);
    useEffect(() => {
        if (activeTab === 'salesreport' && salesReportStatus === 'idle') loadSalesReport();
    }, [activeTab, salesReportStatus]);
    useEffect(() => { if (modifyResults.length > 0 && modifyResultsRef.current) modifyResultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [modifyResults]);

    const [refreshing, setRefreshing] = useState(false);
    const refreshData = (showStatus = false) => {
                if (typeof google === 'undefined' || !isConfigured || dataRefreshInFlight.current) return;
                dataRefreshInFlight.current = true;
                if (showStatus) { setRefreshing(true); Toast.fire({ icon: 'info', title: '↻ Refreshing data...' }); }
                const CACHE_TTL_MS = 5 * 60 * 1000;
                const cache = window.__wmsCache;
                const needMaster = showStatus || !masterItems.length || !cache || !cache.isFresh('getProductMasterList', CACHE_TTL_MS);
                const needParties = showStatus || !parties.length || !cache || !cache.isFresh('getPartyList', CACHE_TTL_MS);
                const tasks = [
                    ['getDashboardData', setDashData],
                    ...(needMaster ? [['getProductMasterList', setMasterItems]] : []),
                    ...(needParties ? [['getPartyList', setParties]] : []),
                ];
                let done = 0;
                let hasError = false;
                const finish = err => {
                    if (err) hasError = true;
                    done++;
                    if (done === tasks.length) {
                        dataRefreshInFlight.current = false;
                        setRefreshing(false);
                        if (showStatus) Toast.fire(hasError ? { icon: 'error', title: 'Refresh failed. Please try again.' } : { icon: 'success', title: '✅ Data Refreshed!' });
                    }
                };
                tasks.forEach(([method, update]) => {
                    google.script.run
                        .withSuccessHandler(res => {
                            try { update(JSON.parse(res)); finish(); }
                            catch (err) { console.error('WMS data refresh failed:', err); finish(err); }
                        })
                        .withFailureHandler(err => { console.error('WMS data refresh failed:', err); finish(err); })[method]();
                });
            };

    const showTodayEntries = (type, baseSheetName, btnKey) => {
        setBtn(btnKey, true);
        if (typeof google !== 'undefined') {
            google.script.run
                .withSuccessHandler(res => {
                    let parsedData = []; try { parsedData = JSON.parse(res); } catch(e) {}
                    if (!parsedData || parsedData.length === 0) Toast.fire({ icon: 'info', title: 'No entries for today!' });
                    setLogModal({
                        show: true, title: "Today's " + type, data: parsedData || [],
                        refreshQuery: { kind: 'today', sheet: baseSheetName }
                    }); setBtn(btnKey, false);
                })
                .withFailureHandler(err => { setBtn(btnKey, false); Toast.fire({ icon: 'error', title: err.message }); })
                .getTodayLog(baseSheetName);
        }
    };

    const fetchHistoryRange = (type, baseSheetName, btnKey) => {
        if (historyFromDate > historyToDate) return Toast.fire({ icon: 'warning', title: 'From Date should be before To Date!' });
        setBtn(btnKey, true);
        const whLabel = historyWarehouse ? ' — ' + historyWarehouse : ' — All Warehouses';
        google.script.run.withSuccessHandler(res => {
            let data = []; try { data = JSON.parse(res); } catch(e) {}
            if (data.length === 0) Toast.fire({ icon: 'info', title: 'No Record Found' });
            setLogModal({
                show: true, title: type + whLabel + ' (' + historyFromDate + ' to ' + historyToDate + ')', data,
                refreshQuery: { kind: 'range', sheet: baseSheetName, from: historyFromDate, to: historyToDate, warehouse: historyWarehouse }
            }); setBtn(btnKey, false);
        }).withFailureHandler(err => { setBtn(btnKey, false); Toast.fire({ icon: 'error', title: err.message }); }).getLogsByDateRange(baseSheetName, historyFromDate, historyToDate, historyWarehouse);
    };

    const refreshLogModal = () => {
        const query = logModal.refreshQuery;
        if (!logModal.show || !query || logModalRefreshInFlight.current || typeof google === 'undefined') return;
        logModalRefreshInFlight.current = true;
        const success = res => {
            try {
                const data = JSON.parse(res);
                setLogModal(current => current.show ? { ...current, data } : current);
            } catch (err) {
                console.error('Log refresh failed:', err);
            } finally {
                logModalRefreshInFlight.current = false;
            }
        };
        const failure = err => {
            logModalRefreshInFlight.current = false;
            console.error('Log refresh failed:', err);
        };
        const request = google.script.run.withSuccessHandler(success).withFailureHandler(failure);
        if (query.kind === 'today') request.getTodayLog(query.sheet);
        else request.getLogsByDateRange(query.sheet, query.from, query.to, query.warehouse || '');
    };

    const searchAllLogs = (query, isAutomatic = false) => {
        const searchTerm = String(query || '').trim();
        if (!searchTerm || globalSearchInFlight.current) return;
        if (!isAutomatic) {
            globalSearchRequested.current = searchTerm;
            setGlobalResults([]);
            setGlobalLoading(true);
        }
        globalSearchInFlight.current = true;
        const sheets = ['SalesLog', 'PurchaseLog', 'TransferLog'];
        let done = 0, allResults = [];
        const finish = err => {
            if (err) console.error('Global search refresh failed:', err);
            done++;
            if (done === sheets.length) {
                setGlobalResults(allResults);
                setGlobalLoading(false);
                globalSearchInFlight.current = false;
                if (!isAutomatic && allResults.length === 0) Toast.fire({ icon: 'info', title: 'No record found!' });
            }
        };
        sheets.forEach(sheet => {
            google.script.run
                .withSuccessHandler(res => {
                    try {
                        const data = JSON.parse(res);
                        data.forEach(row => { row._sheet = sheet; });
                        allResults = [...allResults, ...data];
                        finish();
                    } catch (err) { finish(err); }
                })
                .withFailureHandler(err => finish(err))
                .searchRecords(sheet, searchTerm, searchTerm, '', '');
        });
    };

    const loadPartyReport = (isAutomatic = false) => {
        if (!isAutomatic) {
            partyReportRequested.current = true;
            partyReportQuery.current = { ...partyRepFilters };
        }
        if (!partyReportRequested.current || !partyReportQuery.current || partyReportInFlight.current) return;
        partyReportInFlight.current = true;
        if (!isAutomatic) { setPartyRepLoading(true); setPartyReport([]); }
        google.script.run
            .withSuccessHandler(res => {
                try {
                    const data = JSON.parse(res);
                    const partyKey = data.length > 0 ? Object.keys(data[0]).find(k => k.toLowerCase().replace(/\s/g, '').includes('partyname') || k.toLowerCase() === 'party') : null;
                    const qtyKey = data.length > 0 ? Object.keys(data[0]).find(k => k.toLowerCase() === 'qty' || k.toLowerCase() === 'quantity') : 'Qty';
                    const amtKey = data.length > 0 ? Object.keys(data[0]).find(k => k.toLowerCase() === 'amount') : 'Amount';
                    const profitKey = data.length > 0 ? Object.keys(data[0]).find(k => k.toLowerCase() === 'profit') : 'Profit';
                    const grouped = {};
                    data.forEach(row => {
                        const party = (partyKey ? row[partyKey] : null) || 'Unknown';
                        if (!grouped[party]) grouped[party] = { party, totalQty: 0, totalAmt: 0, totalProfit: 0, bills: 0 };
                        grouped[party].totalQty += Number(qtyKey ? row[qtyKey] : 0) || 0;
                        grouped[party].totalAmt += Number(amtKey ? row[amtKey] : 0) || 0;
                        grouped[party].totalProfit += Number(profitKey ? row[profitKey] : 0) || 0;
                        grouped[party].bills++;
                    });
                    setPartyReport(Object.values(grouped).sort((a, b) => b.totalAmt - a.totalAmt));
                } catch (err) {
                    console.error('Party report refresh failed:', err);
                    if (!isAutomatic) Toast.fire({ icon: 'error', title: err.message || 'Could not load party report.' });
                } finally {
                    partyReportInFlight.current = false;
                    if (!isAutomatic) setPartyRepLoading(false);
                }
            })
            .withFailureHandler(err => {
                partyReportInFlight.current = false;
                if (!isAutomatic) { setPartyRepLoading(false); Toast.fire({ icon: 'error', title: err.message }); }
                else console.error('Party report refresh failed:', err);
            })
            .searchRecords('SalesLog', partyReportQuery.current.party, '', partyReportQuery.current.from, partyReportQuery.current.to);
    };

    // ── Memos ────────────────────────────────────────────────────────────
    const [dashSearch, setDashSearch] = useState('');

    // Helper for case-insensitive and normalized whitespace comparison
    const norm = (s) => (s || '').toString().toLowerCase().replace(/\s+/g, ' ').trim();
    const ciEquals = (a, b) => norm(a) === norm(b);
    const millMatches = (m1, m2) => {
        const s1 = norm(m1), s2 = norm(m2);
        if (!s1 || !s2) return false;
        return s1 === s2 || s1.includes(s2) || s2.includes(s1);
    };

    const filteredItems = useMemo(() => {
        if (!searchQuery) return [];
        const q = norm(searchQuery);
        return masterItems.filter(item => norm(item.label).includes(q) || norm(item.name).includes(q) || norm(item.mill).includes(q)).slice(0, 10);
    }, [searchQuery, masterItems]);

    const tableData = useMemo(() => {
        let list = dashData.items.filter(item => ciEquals(item.warehouse, selectedWH));
        if (dashSearch.trim()) {
            const q = norm(dashSearch);
            list = list.filter(item => norm(item.product).includes(q) || norm(item.mill).includes(q));
        }
        return list;
    }, [selectedWH, dashData.items, dashSearch]);

    const itemStats = useMemo(() => {
        if (!formData.product || !formData.warehouse) return { qty: 0, avgB: 0, avgNetRate: 0 };
        const withDerivedNet = (item) => {
            const bRate = Number(item.avgB) || 0;
            const net = Number(item.avgNetRate) || 0;
            return { ...item, avgNetRate: net > 0 ? net : (bRate > 0 ? Number((bRate * 1.09).toFixed(2)) : 0) };
        };
        // 1) Match warehouse + product + mill
        const match1 = dashData.items.find(i => 
            ciEquals(i.warehouse, formData.warehouse) &&
            ciEquals(i.product, formData.product) &&
            millMatches(i.mill, formData.mill)
        );
        if (match1) return withDerivedNet(match1);

        // 2) Match warehouse + product (in case mill name in MasterStock differs slightly e.g. Satia vs Satia Industries)
        const match2 = dashData.items.find(i => 
            ciEquals(i.warehouse, formData.warehouse) &&
            ciEquals(i.product, formData.product)
        );
        if (match2) return withDerivedNet(match2);

        return { qty: 0, avgB: 0, avgNetRate: 0 };
    }, [formData.product, formData.warehouse, formData.mill, dashData.items]);

    // Track stock in other warehouses for this product
    const otherWhStocks = useMemo(() => {
        if (!formData.product) return [];
        return dashData.items
            .filter(i => !ciEquals(i.warehouse, formData.warehouse) && ciEquals(i.product, formData.product) && (Number(i.qty) || 0) > 0)
            .map(i => `${i.warehouse}: ${n2(i.qty)}`);
    }, [formData.product, formData.warehouse, dashData.items]);

    // Price Freeze indicator: stock 0 hai lekin last rate saved hai (frozen)
    const isFrozenRate = useMemo(() => (Number(itemStats.qty) || 0) === 0 && ((Number(itemStats.avgB) || 0) > 0 || (Number(itemStats.avgNetRate) || 0) > 0), [itemStats]);

    const currentTotal = useMemo(() => {
        const subTotal = (Number(formData.qty) || 0) * (Number(formData.price) || 0);
        return subTotal - (Number(formData.discount) || 0);
    }, [formData.qty, formData.price, formData.discount]);

    const grandTotals = useMemo(() => orderItems.reduce((acc, curr) => ({ qty: acc.qty + (Number(curr.qty) || 0), amount: acc.amount + (Number(curr.total) || 0) }), { qty: 0, amount: 0 }), [orderItems]);

    const KHERA_MN_TRANSFER_DIFF = 1.5;
    const transferPricingPreview = useMemo(() => {
        if (activeTab !== 'transfer' || !formData.product || !formData.warehouse || !formData.toWarehouse) return null;
        const avgB = Number(itemStats.avgB) || 0;
        const avgNet = Number(itemStats.avgNetRate) || 0;
        const baseRate = avgB > 0 ? avgB : (avgNet > 0 ? Number((avgNet / 1.09).toFixed(2)) : 0);
        if (baseRate <= 0) return null;
        if (ciEquals(formData.warehouse, 'Khera Kalan') && ciEquals(formData.toWarehouse, 'Mukherjee Nagar')) {
            const finalRate = Number((baseRate + KHERA_MN_TRANSFER_DIFF).toFixed(2));
            return { baseRate, finalRate, diff: +KHERA_MN_TRANSFER_DIFF, label: `Khera ₹${n2(baseRate, true)} + ₹1.50 = ₹${n2(finalRate, true)}` };
        }
        if (ciEquals(formData.warehouse, 'Mukherjee Nagar') && ciEquals(formData.toWarehouse, 'Khera Kalan')) {
            const finalRate = Number(Math.max(0.01, baseRate - KHERA_MN_TRANSFER_DIFF).toFixed(2));
            return { baseRate, finalRate, diff: -KHERA_MN_TRANSFER_DIFF, label: `MN ₹${n2(baseRate, true)} − ₹1.50 = ₹${n2(finalRate, true)}` };
        }
        return { baseRate, finalRate: Number(baseRate.toFixed(2)), diff: 0, label: `Source Avg ₹${n2(baseRate, true)}` };
    }, [activeTab, formData.product, formData.warehouse, formData.toWarehouse, itemStats]);

    // Auto-fill price for Stock Out & Transfer (±₹1.50 Khera ↔ MN)
    useEffect(() => {
        if (!formData.product || !formData.warehouse) return;
        if (activeTab === 'out') {
            if (isNetMode) { const avgNetRate = Number(itemStats.avgNetRate) || 0; setFormData(prev => ({ ...prev, price: avgNetRate > 0 ? avgNetRate.toString() : '' })); }
            else { const avgB = Number(itemStats.avgB) || 0; setFormData(prev => ({ ...prev, price: avgB > 0 ? avgB.toString() : '' })); }
        } else if (activeTab === 'transfer') {
            setFormData(prev => ({ ...prev, price: transferPricingPreview && transferPricingPreview.finalRate > 0 ? String(transferPricingPreview.finalRate) : '' }));
        }
    }, [formData.product, formData.billType, formData.warehouse, formData.toWarehouse, activeTab, transferPricingPreview]);

    const saveNetRateToMaster = (mill, product, warehouse, netRate) => {
        if (typeof google === 'undefined') return;
        const payload = { action: 'STOCK_IN', date: formData.date, warehouse: warehouse, billType: 'N', items: [{ mill, product, qty: 0, price: netRate, billType: 'N', unit: 'Ream' }] };
        google.script.run
            .withSuccessHandler(() => {
                Toast.fire({ icon: 'success', title: '✅ Net Rate Master me save ho gaya!' });
                setDashData(prev => ({
                    ...prev,
                    items: prev.items.map(i => {
                        if (ciEquals(i.warehouse, warehouse) && ciEquals(i.product, product) && millMatches(i.mill, mill)) {
                            return { ...i, avgNetRate: netRate };
                        }
                        return i;
                    })
                }));
            })
            .withFailureHandler(err => Toast.fire({ icon: 'error', title: err.message }))
            .processData(JSON.stringify(payload));
    };

    // ── Add item to order list ───────────────────────────────────────────
    const addItemToList = () => {
        if (!formData.product) return Toast.fire({ icon: 'warning', title: 'Select product!' });
        if (!formData.qty || Number(formData.qty) <= 0) return Toast.fire({ icon: 'error', title: 'Sahi Quantity bhariye!' });

        // Transfer: validate rate only
        if (activeTab === 'transfer') {
            if (!formData.price || Number(formData.price) <= 0) return Toast.fire({ icon: 'error', title: 'Transfer Rate zaroori hai!' });
            const newItem = { ...formData, id: Date.now(), total: 0, billType: 'B', rate: formData.price };
            setOrderItems([...orderItems, newItem]);
            setFormData({ ...formData, product: '', mill: '', price: '', qty: '' });
            setSearchQuery('');
            Toast.fire({ icon: 'success', title: '🔄 Item Added' });
            return;
        }

        // RATE VALIDATION: Price cannot be empty or 0
        const enteredPrice = Number(formData.price) || 0;
        if (enteredPrice <= 0) {
            return Swal.fire({
                icon: 'error',
                title: isNetMode ? 'Net Rate Missing!' : 'Price/Rate Missing!',
                text: `⚠️ ${formData.product} ka ${isNetMode ? 'Net Rate' : 'Rate'} bharna zaroori hai! Bina price ke item add nahi ho sakta.`
            });
        }

        // NET mode (Stock Out N) - Check Net Cost Price
        if (isNetMode && activeTab === 'out') {
            const salePrice = enteredPrice;
            const existingCostPrice = Number(itemStats.avgNetRate) || 0;
            if (existingCostPrice === 0) {
                Swal.fire({
                    title: '💰 Net Cost Price Missing in Master!',
                    html: `<div style="text-align:left;font-size:13px;margin-bottom:12px;color:#444">
                        <b style="color:#1a5c2a;font-size:15px">${formData.mill} — ${formData.product}</b><br><br>
                        <div style="background:#fef3c7;border:1px solid #f59e0b;padding:10px;border-radius:10px;margin-bottom:10px;color:#92400e;font-size:12px">
                            ⚠️ <b>Is product ka Net Cost Price Master me saved nahi hai!</b><br>
                            Bina Net Price save kiye entry save nahi hogi. Pehle is item ka Net Cost Price daal kar save karein:
                        </div>
                        <div style="display:flex;justify-content:space-between;background:#f0fdf4;padding:8px 12px;border-radius:8px;margin-bottom:8px">
                            <span style="color:#666">Sale Price:</span><b style="color:#16a34a;font-size:15px">₹${salePrice}</b>
                        </div>
                    </div>
                    <input id="swal-cost-price" class="swal2-input" type="number" step="0.01" placeholder="Net Cost Price (₹)" min="1" style="font-size:18px;font-weight:800;text-align:center;border:2px solid #d97706">`,
                    confirmButtonText: '💾 Save Cost & Add Item',
                    confirmButtonColor: '#16a34a',
                    showCancelButton: true,
                    cancelButtonText: '✕ Cancel',
                    cancelButtonColor: '#dc2626',
                    allowOutsideClick: false,
                    allowEscapeKey: false,
                    focusConfirm: false,
                    background: '#fffbeb',
                    preConfirm: () => {
                        const val = Number(document.getElementById('swal-cost-price').value);
                        if (!val || val <= 0) {
                            Swal.showValidationMessage('Cost Price daalna compulsory hai!');
                            return false;
                        }
                        return val;
                    }
                }).then(result => {
                    if (!result.isConfirmed || !result.value) {
                        return Swal.fire({
                            icon: 'warning',
                            title: 'Entry Cancelled',
                            text: '⚠️ Bina Net Cost Price save kiye yeh item add nahi kiya ja sakta!'
                        });
                    }
                    const costVal = Number(result.value);
                    saveNetRateToMaster(formData.mill, formData.product, formData.warehouse, costVal);
                    const total = (Number(formData.qty) || 0) * salePrice;
                    const newItem = { ...formData, id: Date.now(), total, billType: 'N', rate: formData.price, costPrice: costVal };
                    setOrderItems(prev => [...prev, newItem]);
                    setFormData({ ...formData, product: '', mill: '', price: '', qty: '', discount: '0', insurance: '0', cartage: '0', loading: '0' });
                    setSearchQuery('');
                    Toast.fire({ icon: 'success', title: '🟡 Added + Net Cost Saved!' });
                });
                return;
            }
        }

        // Normal Stock In / Stock Out
        const newItem = { ...formData, id: Date.now(), total: currentTotal, rate: formData.price };
        setOrderItems([...orderItems, newItem]);
        setFormData({ ...formData, product: '', mill: '', price: '', qty: '', discount: '0', insurance: '0', cartage: '0', loading: '0' });
        setSearchQuery('');
        Toast.fire({ icon: 'success', title: newItem.billType === 'N' ? '🟡 Item Added' : '✅ Item Added' });
    };

    const removeItem = (id) => { setOrderItems(orderItems.filter(item => item.id !== id)); Toast.fire({ icon: 'info', title: 'Removed' }); };

    // ── Submit transaction ───────────────────────────────────────────────
    const handleSubmit = (action) => {
        if (transactionSubmitInFlight.current) return;
        if (action === 'STOCK_OUT' && (!formData.padNo || !formData.partyName || !formData.salesPerson)) return Toast.fire({ icon: 'warning', title: 'Party, Pad No & Sales Person Must!' });
        if (action === 'TRANSFER' && (!formData.toWarehouse || formData.warehouse === formData.toWarehouse)) return Toast.fire({ icon: 'warning', title: 'Invalid Destination!' });
        if (orderItems.length === 0) return Toast.fire({ icon: 'error', title: 'Add atleast 1 item!' });

        // ── STRICT PRICE VALIDATION ──────────────────────────────────────────
        for (const itm of orderItems) {
            const itmPrice = Number(itm.price) || Number(itm.rate) || 0;
            if (itmPrice <= 0) {
                return Swal.fire({
                    icon: 'error',
                    title: 'Rate/Price Missing!',
                    text: `❌ "${itm.product}" ka price/rate missing ya 0 hai! Bina price ke entry save nahi ho sakti.`
                });
            }

            // Net Mode (N Stock Out) - Verify Cost Price
            if (action === 'STOCK_OUT' && itm.billType === 'N') {
                const directCP = Number(itm.costPrice) || 0;
                const masterProduct = dashData.items.find(i => ciEquals(i.warehouse, formData.warehouse) && ciEquals(i.product, itm.product) && millMatches(i.mill, itm.mill));
                const masterCP = masterProduct ? (Number(masterProduct.avgNetRate) || 0) : 0;
                if (directCP <= 0 && masterCP <= 0) {
                    return Swal.fire({
                        icon: 'error',
                        title: 'Net Cost Price Missing!',
                        text: `❌ "${itm.product}" ka Net Cost Price MasterStock me nahi hai! Is item ka Net Price save karein tabhi entry hogi.`
                    });
                }
            }
        }

        transactionSubmitInFlight.current = true;
        setBtn('saveTxn', true);
        const effectiveBillNo = isNetMode ? (formData.netBillNo || '') : formData.billNo;
        const payload = {
            ...formData, action,
            billNo: effectiveBillNo,
            partyName: (formData.partyName || '').toUpperCase().trim(),
            items: orderItems.map(item => ({ ...item, rate: item.price }))
        };
        google.script.run
            .withSuccessHandler(res => {
                if (res.status === 'success') {
                    Toast.fire({ icon: 'success', title: res.message });
                    setOrderItems([]);
                    setFormData({ ...formData, product: '', qty: '', price: '', padNo: '', billNo: '', netBillNo: '', freight: '0', discount: '0', billType: 'B', insurance: '0', cartage: '0', loading: '0', toWarehouse: '' });
                    setPartySearch(''); refreshData();
                } else Toast.fire({ icon: 'error', title: res.message });
                setBtn('saveTxn', false);
                transactionSubmitInFlight.current = false;
            })
            .withFailureHandler(err => {
                setBtn('saveTxn', false);
                transactionSubmitInFlight.current = false;
                Toast.fire({ icon: 'error', title: err.message });
            })
            .processData(JSON.stringify(payload));
    };

    // ── Modify ───────────────────────────────────────────────────────────
    const getModifyFilters = () => ({
        sheet: modifySheetInputRef.current ? modifySheetInputRef.current.value : modifySheet,
        warehouse: modifyWarehouseInputRef.current ? modifyWarehouseInputRef.current.value : modifyWarehouse,
        party: modifyPartyInputRef.current ? modifyPartyInputRef.current.value : modifyParty,
        product: modifyProductInputRef.current ? modifyProductInputRef.current.value : modifyProduct,
        from: modifyFromDateInputRef.current ? modifyFromDateInputRef.current.value : modifyFromDate,
        to: modifyToDateInputRef.current ? modifyToDateInputRef.current.value : modifyToDate
    });

    const handleModifySearch = (isAutomatic = false) => {
        if (!isAutomatic) {
            const filters = getModifyFilters();
            if (!filters.warehouse && !filters.party && !filters.product && !filters.from && !filters.to) return Toast.fire({ icon: 'warning', title: 'Enter search filters!' });
            modifySearchRequested.current = true;
            modifySearchQuery.current = filters;
            setModifySearchMessage('Searching records...');
            setEditingRow(null);
        }
        if (!modifySearchRequested.current || !modifySearchQuery.current || modifySearchInFlight.current || (isAutomatic && editingRow)) return;
        modifySearchInFlight.current = true;
        if (!isAutomatic) setBtn('modifySearch', true);
        const searchSuccess = res => {
            try {
                const data = JSON.parse(res);
                setModifyResults(data);
                if (!isAutomatic) {
                    setModifySearchMessage(data.length === 0 ? 'No records found for these filters.' : `${data.length} records found.`);
                    if (data.length === 0) Toast.fire({ icon: 'info', title: 'No records found!' });
                    else Toast.fire({ icon: 'success', title: data.length + ' records found' });
                }
            } catch (err) {
                console.error('Modify search refresh failed:', err);
                if (!isAutomatic) {
                    setModifySearchMessage('Search failed. Please try again.');
                    Toast.fire({ icon: 'error', title: err.message || 'Could not refresh search results.' });
                }
            } finally {
                modifySearchInFlight.current = false;
                if (!isAutomatic) setBtn('modifySearch', false);
            }
        };
        const searchFailure = err => {
            modifySearchInFlight.current = false;
            if (!isAutomatic) {
                setBtn('modifySearch', false);
                setModifySearchMessage('Search failed. Please try again.');
                Toast.fire({ icon: 'error', title: err.message || 'Could not refresh search results.' });
            }
            else console.error('Modify search refresh failed:', err);
        };
        const query = modifySearchQuery.current;
        const request = google.script.run.withSuccessHandler(searchSuccess).withFailureHandler(searchFailure);
        if (!query.party && !query.product) {
            request.getLogsByDateRange(query.sheet, query.from || '2000-01-01', query.to || '2099-12-31', query.warehouse || '');
        } else {
            request.searchRecords(query.sheet, query.party, query.product, query.from, query.to, query.warehouse || '');
        }
    };

    const toLocalDateInput = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const setModifyDateRange = (days, preset) => {
        const today = new Date();
        const from = new Date(today);
        if (days !== 0) from.setDate(today.getDate() - days);
        setModifyFromDate(toLocalDateInput(from));
        setModifyToDate(toLocalDateInput(today));
        setModifyDatePreset(preset);
        setModifySearchMessage('');
    };

    const startEditing = (row) => {
        setEditingRow(row);
        const vals = {}; Object.keys(row).forEach(k => { if (k !== '_sheetRow' && k !== '_sheetName' && k !== 'Date') vals[k] = row[k]; });
        setEditValues(vals);
    };

    const handleEditValueChange = (key, value) => {
        setEditValues(prev => {
            const newVals = { ...prev, [key]: value };
            if (modifySheet === 'SalesLog' && ['Qty', 'Rate', 'Discount', 'Freight', 'Recovered?', 'Cost Price'].includes(key)) {
                const qty = Number(newVals['Qty']) || 0, rate = Number(newVals['Rate']) || 0, disc = Number(newVals['Discount']) || 0;
                const amt = (qty * rate) - disc; newVals['Amount'] = amt;
                const freight = Number(newVals['Freight']) || 0, isRec = String(newVals['Recovered?']).toLowerCase().trim() === 'yes', cp = Number(newVals['Cost Price']) || 0;
                newVals['Profit'] = Number((amt - (qty * cp) - (isRec ? 0 : freight)).toFixed(2));
            }
            if (modifySheet === 'PurchaseLog' && ['Qty', 'Price'].includes(key)) {
                newVals['Amount'] = (Number(newVals['Qty']) || 0) * (Number(newVals['Price']) || 0);
            }
            return newVals;
        });
    };

    const saveEdit = () => {
        if (!editingRow || !editingRow._sheetRow) return;
        setBtn('saveEdit', true);
        const actualSheet = editingRow._sheetName || modifySheet;
        const numericFields = new Set(['Qty', 'Rate', 'Discount', 'Amount', 'Freight', 'Cost Price', 'Profit', 'Qty (KG)', 'Price']);
        const valuesToSave = Object.fromEntries(Object.entries(editValues).map(([key, value]) => {
            if (!numericFields.has(key) || value === '') return [key, value];
            const number = Number(value);
            return [key, Number.isFinite(number) ? number : value];
        }));
        google.script.run.withSuccessHandler(res => {
            if (res && res.status === 'success') { Toast.fire({ icon: 'success', title: res.message }); setEditingRow(null); handleModifySearch(); refreshData(); }
            else Toast.fire({ icon: 'error', title: res && res.message ? res.message : 'Could not save this record.' });
            setBtn('saveEdit', false);
        }).withFailureHandler(err => { setBtn('saveEdit', false); Toast.fire({ icon: 'error', title: err.message || 'Could not save this record.' }); }).updateRecord(actualSheet, editingRow._sheetRow, JSON.stringify(valuesToSave));
    };

    const deleteEntry = (row) => {
        Swal.fire({ title: 'Are you sure?', text: "Permanent delete!", icon: 'warning', showCancelButton: true, confirmButtonColor: '#ef4444', cancelButtonColor: '#64748b', confirmButtonText: 'Yes, Delete!', background: '#0f172a', color: '#fff' }).then(result => {
            if (result.isConfirmed) {
                const actualSheet = row._sheetName || modifySheet;
                google.script.run.withSuccessHandler(res => {
                    if (res.status === 'success') { Toast.fire({ icon: 'success', title: res.message }); handleModifySearch(); refreshData(); }
                    else Toast.fire({ icon: 'error', title: res.message });
                }).withFailureHandler(err => Toast.fire({ icon: 'error', title: err.message })).deleteRecord(actualSheet, row._sheetRow);
            }
        });
    };

    const isAutoCalcField = (key) => (modifySheet === 'SalesLog' && (key === 'Amount' || key === 'Profit')) || (modifySheet === 'PurchaseLog' && key === 'Amount');

    // ── Split-group detection for Modify > SalesLog ─────────────────────
    const modifyGroupInfo = useMemo(() => {
        if (modifySheet !== 'SalesLog' || modifyResults.length === 0) return {};
        const keyOf = (row) => ['Date','Pad No.','Bill No.','Party Name','Mills','Product','Warehouse','Seller Category']
            .map(k => (row[k] !== undefined ? row[k] : (k === 'Seller Category' && row['Bill Type'] !== undefined ? row['Bill Type'] : ''))).join('||');
        const groups = {};
        modifyResults.forEach((row, idx) => {
            const k = keyOf(row);
            if (!groups[k]) groups[k] = [];
            groups[k].push(idx);
        });
        const info = {};
        Object.values(groups).forEach((indices, gIdx) => {
            if (indices.length > 1) {
                indices.forEach((idx, partIdx) => {
                    info[idx] = { groupIdx: gIdx, part: partIdx + 1, total: indices.length };
                });
            }
        });
        return info;
    }, [modifyResults, modifySheet]);

    const modifyResultColumns = useMemo(() => {
        if (modifyResults.length === 0) return [];
        const seen = new Set(); const ordered = [];
        modifyResults.forEach(row => {
            Object.keys(row).forEach(k => {
                if (k.startsWith('_') || k === 'Seller Category' || k === 'Bill Type' || k === 'BillType') return;
                if (!seen.has(k)) { seen.add(k); ordered.push(k); }
            });
        });
        return ordered;
    }, [modifyResults]);

    const logModalColumns = useMemo(() => {
        if (!logModal.data || logModal.data.length === 0) return [];
        const seen = new Set(); const ordered = [];
        logModal.data.forEach(row => {
            Object.keys(row).forEach(k => {
                if (k.startsWith('_') || k === 'Seller Category' || k === 'Bill Type' || k === 'BillType') return;
                if (!seen.has(k)) { seen.add(k); ordered.push(k); }
            });
        });
        return ordered;
    }, [logModal.data]);

    const freightDistribution = useMemo(() => {
        const totalFreight = Number(formData.freight) || 0, totalQty = orderItems.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
        if (totalFreight <= 0 || totalQty <= 0) return {};
        const dist = {}; let runningSum = 0;
        orderItems.forEach((item, idx) => {
            if (idx === orderItems.length - 1) dist[item.id] = Math.round((totalFreight - runningSum) * 100) / 100;
            else { const share = Math.round((Number(item.qty) / totalQty) * totalFreight * 100) / 100; dist[item.id] = share; runningSum += share; }
        });
        return dist;
    }, [orderItems, formData.freight]);

    const groupedLedger = useMemo(() => {
        const grouped = {};
        ledgerData.forEach(row => {
            const dKey = row.dateSort || row.date;
            if (!grouped[dKey]) grouped[dKey] = { date: row.date, warehouses: {} };
            if (!grouped[dKey].warehouses[row.warehouse]) grouped[dKey].warehouses[row.warehouse] = [];
            grouped[dKey].warehouses[row.warehouse].push(row);
        });
        return grouped;
    }, [ledgerData]);

    const salesReportSourceRows = useMemo(() => salesReportData.filter(row =>
        salesReportSource === 'All' || row._reportWarehouse.toLowerCase() === salesReportSource.toLowerCase()
    ), [salesReportData, salesReportSource]);
    const isPurchaseDateView = salesReportView === 'mills' || salesReportView === 'product' || salesReportView === 'po';
    const getReportRowDateInfo = (row) => isPurchaseDateView
        ? {
            dateKey: row._purchaseDateKey || row._saleDateKey || row._reportDateKey || 'undated',
            dateDisplay: row._purchaseDateDisplay || reportDateDisplay(row._purchaseDateKey || row._saleDateKey || row._reportDateKey),
            monthKey: row._purchaseMonthKey || row._saleMonthKey || row._reportMonthKey || 'undated',
            monthLabel: row._purchaseMonth || row._saleMonth || row._reportMonth || 'Undated'
        }
        : {
            dateKey: row._saleDateKey || row._reportDateKey || 'undated',
            dateDisplay: row._saleDateDisplay || reportDateDisplay(row._saleDateKey || row._reportDateKey),
            monthKey: row._saleMonthKey || row._reportMonthKey || 'undated',
            monthLabel: row._saleMonth || row._reportMonth || 'Undated'
        };
    const truckSerialMap = useMemo(() => {
        const byMonth = new Map();
        salesReportSourceRows.forEach(row => {
            const po = String(row._reportPO || '').trim();
            if (!po) return;
            const mKey = row._purchaseMonthKey || row._saleMonthKey || 'undated';
            const dKey = row._purchaseDateKey || row._saleDateKey || 'undated';
            const poKey = normLookupKey(po);
            if (!byMonth.has(mKey)) byMonth.set(mKey, new Map());
            const poMap = byMonth.get(mKey);
            if (!poMap.has(poKey) || (dKey !== 'undated' && (poMap.get(poKey).dateKey === 'undated' || dKey < poMap.get(poKey).dateKey))) {
                poMap.set(poKey, { poKey, po, dateKey: dKey });
            }
        });
        const out = new Map();
        byMonth.forEach((poMap, mKey) => {
            const sorted = [...poMap.values()].sort((a, b) =>
                String(a.dateKey).localeCompare(String(b.dateKey)) || a.po.localeCompare(b.po, undefined, { numeric: true, sensitivity: 'base' })
            );
            const total = sorted.length;
            sorted.forEach((entry, idx) => {
                out.set(`${mKey}||${entry.poKey}`, { serial: idx + 1, total });
            });
        });
        return out;
    }, [salesReportSourceRows]);
    const salesReportMonths = useMemo(() => {
        const months = new Map();
        salesReportSourceRows.forEach(row => {
            const d = getReportRowDateInfo(row);
            if (d.monthKey !== 'undated') months.set(d.monthKey, d.monthLabel);
        });
        return [...months.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    }, [salesReportSourceRows, isPurchaseDateView]);
    useEffect(() => {
        if (salesReportStatus !== 'loaded' || salesReportMonth === 'all') return;
        if (!salesReportMonths.some(([key]) => key === salesReportMonth)) {
            setSalesReportMonth(salesReportMonths.length ? salesReportMonths[salesReportMonths.length - 1][0] : 'all');
        }
    }, [salesReportStatus, salesReportMonth, salesReportMonths]);
    const salesReportDimension = salesReportView === 'sales' ? '_reportSalesPerson'
        : salesReportView === 'mills' ? '_reportMill'
        : salesReportView === 'product' ? '_reportProduct'
        : salesReportView === 'warehouse' ? '_reportWarehouse'
        : salesReportView === 'po' ? '_reportPO'
        : '_reportParty';
    const salesReportMonthRows = useMemo(() => salesReportSourceRows.filter(row =>
        salesReportMonth === 'all' || getReportRowDateInfo(row).monthKey === salesReportMonth
    ), [salesReportSourceRows, salesReportMonth, isPurchaseDateView]);
    const salesReportDateRows = useMemo(() => salesReportMonthRows.filter(row =>
        !salesReportDate || getReportRowDateInfo(row).dateKey === salesReportDate
    ), [salesReportMonthRows, salesReportDate, isPurchaseDateView]);
    const salesReportSuggestions = useMemo(() => {
        const vals = [];
        salesReportDateRows.forEach(row => {
            if (salesReportView === 'po') {
                vals.push(row._reportPO || 'PO not recorded');
                if (row._reportBill) vals.push(row._reportBill);
            } else if (row[salesReportDimension]) {
                vals.push(row[salesReportDimension]);
            }
        });
        return [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    }, [salesReportDateRows, salesReportView, salesReportDimension]);
    const salesReportFilteredRows = useMemo(() => {
        const query = salesReportSearch.trim().toLowerCase();
        return salesReportDateRows.filter(row => {
            const name = salesReportView === 'po' ? row._reportPO || 'PO not recorded' : row[salesReportDimension];
            if (!query) return true;
            if (String(name).toLowerCase().includes(query)) return true;
            if (salesReportView === 'po') {
                if (row._reportBill && String(row._reportBill).toLowerCase().includes(query)) return true;
                if (row._reportPO) {
                    const mKey = row._purchaseMonthKey || row._saleMonthKey || 'undated';
                    const info = truckSerialMap.get(`${mKey}||${normLookupKey(row._reportPO)}`);
                    if (info && (`#${info.serial}`.includes(query) || String(info.serial) === query)) return true;
                }
            }
            return false;
        });
    }, [salesReportDateRows, salesReportSearch, salesReportView, salesReportDimension, truckSerialMap]);
    const salesReportSummary = useMemo(() => {
        const grouped = new Map();
        const isGroupBySalesPersonNested = salesReportView === 'mills' || salesReportView === 'product' || salesReportView === 'warehouse';
        salesReportFilteredRows.forEach(row => {
            const d = getReportRowDateInfo(row);
            const name = salesReportView === 'po' ? row._reportPO || 'PO not recorded' : row[salesReportDimension];
            const key = salesReportView === 'po'
                ? `${d.dateKey}||${String(name).toLowerCase()}`
                : String(name).toLowerCase();
            if (!grouped.has(key)) {
                const poLookupKey = salesReportView === 'po' && row._reportPO
                    ? `${row._purchaseMonthKey || row._saleMonthKey || 'undated'}||${normLookupKey(row._reportPO)}`
                    : '';
                const truckInfo = poLookupKey ? truckSerialMap.get(poLookupKey) : null;
                grouped.set(key, {
                    rowKey: key,
                    dateKey: d.dateKey, minDateKey: d.dateKey, maxDateKey: d.dateKey,
                    dateDisplay: d.dateDisplay,
                    month: d.monthLabel, monthKey: d.monthKey, name,
                    billSet: new Set(),
                    truckSerial: truckInfo ? truckInfo.serial : null,
                    truckMonthTotal: truckInfo ? truckInfo.total : null,
                    revenue: 0, cogs: 0, rawCost: 0, insurance: 0, freight: 0, totalGP: 0, totalQty: 0,
                    rawPriceTotal: 0, rawPriceQty: 0,
                    saleRateTotal: 0, saleRateQty: 0, buyPriceTotal: 0, buyPriceQty: 0,
                    partyItemsMap: new Map(),
                    transactions: []
                });
            }
            const group = grouped.get(key);
            if (d.dateKey !== 'undated') {
                if (group.minDateKey === 'undated' || d.dateKey < group.minDateKey) group.minDateKey = d.dateKey;
                if (group.maxDateKey === 'undated' || d.dateKey > group.maxDateKey) group.maxDateKey = d.dateKey;
            }
            if (row._reportBill) group.billSet.add(row._reportBill);
            const rowCogs = (row._reportCOGS !== undefined ? row._reportCOGS : row._reportVariableCost) || 0;
            group.revenue += row._reportRevenue;
            group.cogs += rowCogs;
            group.rawCost += row._reportRawPrice !== null && row._reportRawPrice !== undefined ? (row._reportRawPrice * row._reportQty) : 0;
            group.insurance += row._reportInsurance || 0;
            group.freight += row._reportFreight || 0;
            group.totalGP += row._reportProfit;
            group.totalQty += row._reportQty;
            if (row._reportRawPrice !== null && row._reportRawPrice !== undefined) {
                group.rawPriceTotal += row._reportRawPrice * row._reportQty;
                group.rawPriceQty += row._reportQty;
            }
            if (row._reportRate !== null) {
                group.saleRateTotal += row._reportRate * row._reportQty;
                group.saleRateQty += row._reportQty;
            }
            if (row._reportBuyPrice !== null) {
                group.buyPriceTotal += row._reportBuyPrice * row._reportQty;
                group.buyPriceQty += row._reportQty;
            }
            group.transactions.push({
                dateKey: d.dateKey,
                dateDisplay: d.dateDisplay,
                billNo: row._reportBill || '',
                poNo: row._reportPO || '',
                salesPerson: row._reportSalesPerson || 'Unknown',
                party: row._reportParty || 'Unknown',
                mill: row._reportMill || 'Unknown',
                item: row._reportProduct || 'Unknown',
                warehouse: row._reportWarehouse || 'Unknown',
                qty: row._reportQty,
                rate: row._reportRate,
                buyPrice: row._reportBuyPrice,
                revenue: row._reportRevenue,
                cogs: rowCogs,
                profit: row._reportProfit
            });
            const detailParty = salesReportView === 'party' ? '' : row._reportParty;
            const detailItem = salesReportView === 'product' ? '' : row._reportProduct;
            const rawKey = row._reportRawPrice === null || row._reportRawPrice === undefined ? 'null' : Number(row._reportRawPrice).toFixed(2);
            const rateKey = row._reportRate === null ? 'null' : Number(row._reportRate).toFixed(2);
            const buyKey = row._reportBuyPrice === null ? 'null' : Number(row._reportBuyPrice).toFixed(2);
            const detailKey = `${String(detailParty).toLowerCase()}||${String(detailItem).toLowerCase()}||${rawKey}||${rateKey}||${buyKey}`;
            if (!group.partyItemsMap.has(detailKey)) {
                group.partyItemsMap.set(detailKey, {
                    party: detailParty,
                    item: detailItem,
                    qty: 0,
                    revenue: 0,
                    rawPrice: row._reportRawPrice ?? null,
                    rate: row._reportRate,
                    buyPrice: row._reportBuyPrice
                });
            }
            const detailObj = group.partyItemsMap.get(detailKey);
            detailObj.qty += row._reportQty;
            detailObj.revenue += row._reportRevenue;
        });
        const rows = [...grouped.values()];
        const totals = salesReportFilteredRows.reduce((result, row) => ({
            revenue: result.revenue + row._reportRevenue,
            cogs: result.cogs + ((row._reportCOGS !== undefined ? row._reportCOGS : row._reportVariableCost) || 0),
            totalGP: result.totalGP + row._reportProfit
        }), { revenue: 0, cogs: 0, totalGP: 0 });
        return {
            totals,
            uniquePOs: new Set(salesReportFilteredRows.map(row => row._reportPO.trim()).filter(Boolean)).size,
            rows: rows.map(row => {
                const partyItems = [...row.partyItemsMap.values()].sort((a, b) =>
                    a.party.localeCompare(b.party) || a.item.localeCompare(b.item) || ((Number(a.rate) || 0) - (Number(b.rate) || 0))
                );
                const transactions = [...row.transactions].sort((a, b) => {
                    if (isGroupBySalesPersonNested) {
                        const spCmp = String(a.salesPerson).localeCompare(String(b.salesPerson), undefined, { sensitivity: 'base' });
                        if (spCmp !== 0) return spCmp;
                    }
                    return String(b.dateKey).localeCompare(String(a.dateKey))
                        || String(a.billNo).localeCompare(String(b.billNo), undefined, { numeric: true })
                        || String(a.party).localeCompare(String(b.party))
                        || String(a.item).localeCompare(String(b.item));
                });
                const dateKey = row.minDateKey || row.dateKey;
                const dateDisplay = salesReportView === 'po'
                    ? row.dateDisplay
                    : (row.minDateKey === 'undated'
                        ? 'Undated'
                        : (row.minDateKey === row.maxDateKey
                            ? reportDateDisplay(row.minDateKey)
                            : `${reportDateDisplay(row.minDateKey)} → ${reportDateDisplay(row.maxDateKey)}`));
                const billNos = [...row.billSet].join(', ');
                return {
                    ...row,
                    dateKey,
                    dateDisplay,
                    billNos,
                    partyItems,
                    transactions,
                    uniquePartiesCount: new Set(partyItems.map(item => item.party).filter(Boolean)).size,
                    pctRevenue: totals.revenue ? row.revenue / totals.revenue * 100 : 0,
                    pctGP: row.revenue ? row.totalGP / row.revenue * 100 : 0,
                    partyNames: partyItems.map(item => item.party).join('\n'),
                    items: partyItems.map(item => item.item).join('\n'),
                    itemQtys: partyItems.map(item => n2(item.qty)).join('\n'),
                    itemRates: partyItems.map(item => item.rate === null ? '-' : `₹${n2(item.rate, true)}`).join('\n'),
                    itemBuyPrices: partyItems.map(item => item.buyPrice === null ? '-' : `₹${n2(item.buyPrice, true)}`).join('\n'),
                    itemRevenues: partyItems.map(item => `₹${n2(item.revenue, true)}`).join('\n'),
                    rawPrice: row.rawPriceQty ? row.rawPriceTotal / row.rawPriceQty : null,
                    salePrice: row.saleRateQty ? row.saleRateTotal / row.saleRateQty : null,
                    buyPrice: row.buyPriceQty ? row.buyPriceTotal / row.buyPriceQty : null
                };
            })
        };
    }, [salesReportFilteredRows, salesReportView, salesReportDimension, isPurchaseDateView, truckSerialMap]);
    const salesReportTableRows = useMemo(() => {
        const rowsWithVerified = salesReportSummary.rows.map(row => {
            const verifyKey = `${salesReportView}||${row.rowKey}`;
            return { ...row, verifyKey, verified: !!verifiedReportRows[verifyKey] };
        });
        return rowsWithVerified.sort((a, b) => {
            if (salesReportSort.key === 'verified') {
                return salesReportSort.direction * ((a.verified ? 1 : 0) - (b.verified ? 1 : 0));
            }
            const left = a[salesReportSort.key], right = b[salesReportSort.key];
            if (typeof left === 'string' || typeof right === 'string') {
                return salesReportSort.direction * String(left || '').localeCompare(String(right || ''), undefined, { numeric: true, sensitivity: 'base' });
            }
            return salesReportSort.direction * ((Number(left) || 0) - (Number(right) || 0));
        });
    }, [salesReportSummary.rows, salesReportView, verifiedReportRows, salesReportSort]);
    const downloadSalesReportExcel = () => {
        if (!salesReportTableRows.length) return Toast.fire({ icon: 'warning', title: 'No GP rows to export.' });
        const dimLabel = salesReportView === 'po' ? 'PO No' : salesReportView === 'party' ? 'Party' : salesReportView === 'sales' ? 'Sales Person' : salesReportView === 'mills' ? 'Mill' : salesReportView === 'product' ? 'Product' : 'Warehouse';
        const headers = salesReportView === 'po'
            ? ['Date', 'Date Basis', 'PO No', 'Invoice No.', 'Truck No.', 'Party Name', 'Item', 'Qty', 'Sale Price', 'Buy Price', 'COGS', 'Raw Cost', 'Insurance', 'Freight', 'Revenue', '% Revenue', 'Total GP', '% GP', 'Verified']
            : salesReportView === 'product'
                ? ['Date / Period', 'Date Basis', 'Product', 'Qty', 'Avg Sale Price', 'Avg Buy Price', 'COGS', 'Raw Cost', 'Insurance', 'Freight', 'Revenue', '% Revenue', 'Total GP', '% GP', 'Verified']
                : ['Date / Period', 'Date Basis', dimLabel, 'Transactions', 'COGS', 'Raw Cost', 'Insurance', 'Freight', 'Revenue', '% Revenue', 'Total GP', '% GP', 'Verified'];
        const dateBasis = isPurchaseDateView ? 'Purchase Date' : 'Sale Date';
        const escCsv = (val) => '"' + (val !== undefined && val !== null ? String(val).replace(/"/g, '""') : '') + '"';
        const lines = [headers.map(escCsv).join(',')];
        const totalRev = salesReportSummary.totals.revenue;
        salesReportTableRows.forEach(row => {
            const verLabel = row.verified ? 'Yes' : 'No';
            if (salesReportView === 'po') {
                const detailList = row.partyItems.length ? row.partyItems : [{}];
                detailList.forEach((item, idx) => {
                    const first = idx === 0;
                    const itemRev = item.revenue || 0;
                    const itemPctRev = totalRev ? (itemRev / totalRev * 100) : 0;
                    lines.push([
                        first ? row.dateDisplay : '', first ? dateBasis : '', first ? row.name : '', first ? (row.billNos || '-') : '',
                        first ? (row.truckSerial ? `#${row.truckSerial}/${row.truckMonthTotal}` : '-') : '',
                        item.party || '-',
                        item.item || '-',
                        item.qty !== undefined ? n2(item.qty) : '-',
                        item.rate !== null && item.rate !== undefined ? n2(item.rate, true) : '-',
                        item.buyPrice !== null && item.buyPrice !== undefined ? n2(item.buyPrice, true) : '-',
                        first ? n2(row.cogs, true) : '',
                        first ? n2(row.rawCost, true) : '',
                        first ? n2(row.insurance, true) : '',
                        first ? n2(row.freight, true) : '',
                        n2(itemRev, true),
                        `${itemPctRev.toFixed(2)}%`,
                        first ? n2(row.totalGP, true) : '',
                        first ? `${row.pctGP.toFixed(2)}%` : '',
                        first ? verLabel : ''
                    ].map(escCsv).join(','));
                });
            } else if (salesReportView === 'product') {
                lines.push([
                    row.dateDisplay, dateBasis, row.name, n2(row.totalQty),
                    row.salePrice !== null ? n2(row.salePrice, true) : '-',
                    row.buyPrice !== null ? n2(row.buyPrice, true) : '-',
                    n2(row.cogs, true), n2(row.rawCost, true), n2(row.insurance, true), n2(row.freight, true),
                    n2(row.revenue, true), `${row.pctRevenue.toFixed(2)}%`,
                    n2(row.totalGP, true), `${row.pctGP.toFixed(2)}%`, verLabel
                ].map(escCsv).join(','));
            } else {
                lines.push([
                    row.dateDisplay, dateBasis, row.name, row.transactions.length,
                    n2(row.cogs, true), n2(row.rawCost, true), n2(row.insurance, true), n2(row.freight, true),
                    n2(row.revenue, true), `${row.pctRevenue.toFixed(2)}%`,
                    n2(row.totalGP, true), `${row.pctGP.toFixed(2)}%`, verLabel
                ].map(escCsv).join(','));
            }
        });
        const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `GP_Report_${salesReportSource}_${salesReportView}.csv`.replace(/[^a-zA-Z0-9_.-]/g, '_');
        a.click();
        Toast.fire({ icon: 'success', title: 'GP Report Downloaded!' });
    };
    const renderRevenueCell = (row) => {
        const isRevOpen = !!expandedRevenueRows[row.rowKey];
        const canBifurcate = row.partyItems && row.partyItems.length > 0;
        return (
            <td
                onClick={canBifurcate ? e => {
                    e.stopPropagation();
                    setExpandedRevenueRows(prev => ({ ...prev, [row.rowKey]: !prev[row.rowKey] }));
                } : undefined}
                title={canBifurcate ? 'Click to view item-wise Revenue bifurcation' : undefined}
                className={`p-2.5 text-right whitespace-nowrap align-top ${canBifurcate ? 'cursor-pointer select-none hover:bg-blue-50/80 transition' : ''}`}
            >
                <div className="inline-flex items-center justify-end gap-1 font-bold text-slate-800">
                    {canBifurcate && <span className="text-[10px] text-blue-600">{isRevOpen ? '▼' : '▶'}</span>}
                    <span>₹{n2(row.revenue, true)}</span>
                </div>
                {isRevOpen && canBifurcate && (
                    <div className="mt-2 p-2 rounded-xl bg-blue-50/95 border border-blue-200 text-left text-[11px] space-y-1 min-w-[200px] shadow-sm">
                        {row.partyItems.map((item, idx) => {
                            const label = [item.party, item.item].filter(Boolean).join(' • ') || 'Line';
                            return (
                                <div key={idx} className="flex justify-between gap-3">
                                    <span className="text-slate-600 font-semibold truncate max-w-[140px]" title={label}>{label}</span>
                                    <span className="font-bold text-blue-800 whitespace-nowrap">₹{n2(item.revenue || 0, true)}</span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </td>
        );
    };
    const renderCogsCell = (row, rowSpan) => {
        const isCogsOpen = !!expandedCogsRows[row.rowKey];
        return (
            <td
                rowSpan={rowSpan}
                onClick={e => {
                    e.stopPropagation();
                    setExpandedCogsRows(prev => ({ ...prev, [row.rowKey]: !prev[row.rowKey] }));
                }}
                title="Click to view Raw Cost, Insurance & Freight"
                className="p-3 text-right whitespace-nowrap cursor-pointer select-none hover:bg-amber-50/80 transition align-top"
            >
                <div className="inline-flex items-center justify-end gap-1.5 font-bold text-slate-800">
                    <span className="text-[10px] text-amber-600">{isCogsOpen ? '▼' : '▶'}</span>
                    <span>₹{n2(row.cogs, true)}</span>
                </div>
                {isCogsOpen && (
                    <div className="mt-2 p-2.5 rounded-xl bg-amber-50/95 border border-amber-200 text-left text-[11px] space-y-1 min-w-[180px] shadow-sm">
                        <div className="flex justify-between gap-3">
                            <span className="text-slate-500 font-semibold">Raw Cost:</span>
                            <span className="font-bold text-slate-800">₹{n2(row.rawCost, true)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                            <span className="text-cyan-700 font-semibold">Insurance:</span>
                            <span className="font-bold text-cyan-800">₹{n2(row.insurance, true)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                            <span className="text-indigo-700 font-semibold">Freight:</span>
                            <span className="font-bold text-indigo-800">₹{n2(row.freight, true)}</span>
                        </div>
                    </div>
                )}
            </td>
        );
    };
    const renderVerifyCell = (row, rowSpan) => (
        <td
            rowSpan={rowSpan}
            onClick={e => {
                e.stopPropagation();
                toggleVerifiedReportRow(row.verifyKey);
            }}
            className="p-3 text-center whitespace-nowrap cursor-pointer select-none"
        >
            <input
                type="checkbox"
                checked={!!row.verified}
                onChange={() => {}}
                aria-label={`Verify ${row.name} (${row.dateDisplay})`}
                className="w-4 h-4 accent-emerald-600 rounded cursor-pointer align-middle"
            />
        </td>
    );

    // ── Product Master Catalog Handlers ──
    const handlePmEdit = (item) => {
        setPmEditingItem(item);
        setPmForm({
            mill: item.mill || '',
            name: item.name || '',
            baseUnit: item.baseUnit || 'Ream',
            supplier: item.supplier || '',
            reamPerBox: item.reamPerBox !== undefined && item.reamPerBox !== null ? String(item.reamPerBox) : '5',
            kgPerReam: item.kgPerReam !== undefined && item.kgPerReam !== null ? String(item.kgPerReam) : '0',
            status: item.status || 'Active'
        });
    };

    const handlePmNew = () => {
        setPmEditingItem({});
        setPmForm({
            mill: '',
            name: '',
            baseUnit: 'Ream',
            supplier: '',
            reamPerBox: '5',
            kgPerReam: '0',
            status: 'Active'
        });
    };

    const handlePmCancel = () => {
        setPmEditingItem(null);
    };

    const handlePmSave = () => {
        if (!pmForm.mill.trim() || !pmForm.name.trim()) {
            return Toast.fire({ icon: 'warning', title: 'Mill & Product Name required!' });
        }
        setPmLoading(true);
        google.script.run
            .withSuccessHandler(res => {
                setPmLoading(false);
                let parsed = res;
                if (typeof res === 'string') {
                    try { parsed = JSON.parse(res); } catch (e) {}
                }
                if (parsed && (parsed.status === 'success' || parsed.success)) {
                    Toast.fire({ icon: 'success', title: 'Product Master Saved!' });
                    setPmEditingItem(null);
                    refreshData();
                } else {
                    Toast.fire({ icon: 'error', title: (parsed && parsed.message) || 'Failed to save product' });
                }
            })
            .withFailureHandler(err => {
                setPmLoading(false);
                Toast.fire({ icon: 'error', title: err.message || 'Error saving product' });
            })
            .saveProductMasterItem(pmForm);
    };

    const handleInitPm = () => {
        Swal.fire({
            title: 'Sync / Upgrade Product Master?',
            text: 'Yeh ProductMaster sheet ke headers aur weights ko unify karega bina kisi live data ko chhede.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Yes, Upgrade!',
            confirmButtonColor: '#2563eb'
        }).then(confirm => {
            if (!confirm.isConfirmed) return;
            setPmLoading(true);
            google.script.run
                .withSuccessHandler(res => {
                    setPmLoading(false);
                    Toast.fire({ icon: 'success', title: 'ProductMaster Synced!' });
                    refreshData();
                })
                .withFailureHandler(err => {
                    setPmLoading(false);
                    Toast.fire({ icon: 'error', title: err.message || 'Sync failed' });
                })
                .initUnifiedProductMaster();
        });
    };

    const pmFilteredItems = useMemo(() => {
        return masterItems.filter(item => {
            const matchSearch = !pmSearch ||
                (item.name && item.name.toLowerCase().includes(pmSearch.toLowerCase())) ||
                (item.mill && item.mill.toLowerCase().includes(pmSearch.toLowerCase())) ||
                (item.supplier && item.supplier.toLowerCase().includes(pmSearch.toLowerCase()));
            const matchMill = pmFilterMill === 'All' || item.mill === pmFilterMill;
            return matchSearch && matchMill;
        });
    }, [masterItems, pmSearch, pmFilterMill]);

    const pmUniqueMills = useMemo(() => {
        return [...new Set(masterItems.map(m => m.mill).filter(Boolean))].sort();
    }, [masterItems]);

    const tabs = [
        { id: 'dashboard', icon: '📊', label: 'Dashboard', short: 'Dash' },
        { id: 'in', icon: '📥', label: 'Stock In', short: 'In' },
        { id: 'out', icon: '📤', label: 'Stock Out', short: 'Out' },
        { id: 'transfer', icon: '🔄', label: 'Transfer', short: 'Trans' },
        { id: 'history', icon: '📅', label: 'History', short: 'History' },
        { id: 'modify', icon: '✏️', label: 'Modify', short: 'Modify' },
        { id: 'report', icon: '📜', label: 'Stock Book', short: 'Book' },
        { id: 'search', icon: '🔍', label: 'Search', short: 'Search' },
        { id: 'partyreport', icon: '👤', label: 'Party Report', short: 'Party' },
        { id: 'salesreport', icon: '📈', label: 'Gross Profit Report', short: 'Profit' },
        { id: 'productmaster', icon: '📦', label: 'Product Master', short: 'Catalog' },
    ];

    const switchTab = (id) => { setActiveTab(id); setOrderItems([]); setFormData(prev => ({ ...prev, product: '', qty: '', price: '', warehouse: '', toWarehouse: '', mill: '', billType: 'B', billNo: '', netBillNo: '', partyName: '', padNo: '', discount: '0', freight: '0', freightRecovered: 'No', insurance: '0', cartage: '0', loading: '0' })); setSearchQuery(''); setPartySearch(''); };

    autoRefreshCallback.current = () => {
        if (document.visibilityState !== 'visible' || transactionSubmitInFlight.current) return;
        refreshData();
        if (activeTab === 'salesreport') loadSalesReport(true);
        if (logModal.show) refreshLogModal();
        if (activeTab === 'report') {
            if (tallyReportRequested.current) fetchTallyReport(true);
            if (ledgerRequested.current) fetchLedger(true);
        }
        if (activeTab === 'modify') {
            loadModifyOptions();
            if (modifySearchRequested.current && !editingRow) handleModifySearch(true);
        }
        if (activeTab === 'search' && globalSearchRequested.current) searchAllLogs(globalSearchRequested.current, true);
        if (activeTab === 'partyreport' && partyReportRequested.current) loadPartyReport(true);
    };
    useEffect(() => {
        const refreshVisibleData = () => {
            if (autoRefreshCallback.current) autoRefreshCallback.current();
        };
        let lastVisibleRefresh = Date.now();
                const handleVisibilityChange = () => {
                    if (document.visibilityState === 'visible' && (Date.now() - lastVisibleRefresh > 20_000)) {
                        lastVisibleRefresh = Date.now();
                        refreshVisibleData();
                    }
                };
        const interval = window.setInterval(refreshVisibleData, 30_000);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, []);

    return (
        <div className="flex h-screen overflow-hidden text-slate-900 bg-slate-50 flex-col">
            {!isConfigured && (
                <div className="api-banner flex items-center justify-center gap-2">
                    <span>⚠️ <b>Configuration Required:</b> Please set your Google Apps Script Web App URL in <code>index.html</code> (line 46) to connect to Google Sheets.</span>
                </div>
            )}

            <div className="flex flex-1 overflow-hidden">
                {/* Mobile header */}
                <div className="mobile-header fixed top-0 left-0 right-0 z-[150] bg-[#0f172a] px-4 py-3 items-center justify-between shadow-lg">
                    <div className="flex items-center gap-2">
                        <img src={LOGO_URL} alt="Logo" className="w-8 h-8 rounded-full border border-blue-500 object-cover" onError={e => { e.target.style.display = 'none'; }} />
                        <span className="text-white font-black text-sm italic uppercase tracking-tight">SATIJA PAPER</span>
                    </div>
                </div>

                {/* Mobile nav */}
                <div className="mobile-nav flex-row items-center justify-around py-2 px-1 border-t border-slate-800 gap-2">
                    {tabs.filter(t => ['dashboard', 'in', 'out', 'transfer', 'report', 'salesreport', 'productmaster'].includes(t.id)).map(tab => (
                        <button key={tab.id} onClick={() => switchTab(tab.id)} className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[9px] font-bold transition ${activeTab === tab.id ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>
                            <span className="text-base">{tab.icon}</span><span>{tab.short}</span>
                        </button>
                    ))}
                </div>

                {/* Sidebar */}
                <aside className={`sidebar-desktop ${sidebarCollapsed ? 'w-20' : 'w-72'} shrink-0 bg-[#0f172a] text-slate-400 flex flex-col shadow-2xl z-[100] transition-all duration-200`}>
                    <div className={`border-b border-slate-800 ${sidebarCollapsed ? 'p-3' : 'p-6 text-center'}`}>
                        {!sidebarCollapsed && (
                            <>
                                <img src={LOGO_URL} alt="Satija Paper Logo" className="w-16 h-16 mx-auto mb-2 rounded-full object-cover border-2 border-blue-500 shadow-lg shadow-blue-500/30" onError={e => { e.target.style.display = 'none'; }} />
                                <h1 className="text-white font-black text-xl italic tracking-tighter uppercase">SATIJA PAPER</h1>
                            </>
                        )}
                        <button
                            type="button"
                            onClick={() => setSidebarCollapsed(collapsed => !collapsed)}
                            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            className={`rounded-lg bg-slate-800 hover:bg-blue-600 text-white font-bold transition ${sidebarCollapsed ? 'w-full py-3' : 'mt-4 px-4 py-2 text-xs'}`}
                        >
                            {sidebarCollapsed ? '»' : 'Collapse ‹'}
                        </button>
                    </div>
                    <nav className={`flex-1 ${sidebarCollapsed ? 'px-2' : 'px-4'} mt-4 space-y-1 overflow-y-auto custom-scroll pb-6`}>
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => switchTab(tab.id)}
                                title={sidebarCollapsed ? tab.label : undefined}
                                className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-4 text-left'} py-3 font-bold transition rounded-lg ${activeTab === tab.id ? 'sidebar-active' : 'hover:text-white'}`}
                            >
                                <span>{tab.icon}</span>{!sidebarCollapsed && <span>{tab.label}</span>}
                            </button>
                        ))}
                    </nav>
                </aside>

                <main className={`flex-1 ${activeTab === 'salesreport' ? 'p-3 md:p-5' : 'p-8'} overflow-y-auto custom-scroll`} style={{ paddingTop: window.innerWidth < 769 ? '4rem' : undefined }}>

                    {/* ── DASHBOARD ── */}
                    {activeTab === 'dashboard' && (
                        <div className="max-w-6xl mx-auto space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div className="md:col-span-2 bg-gradient-to-br from-blue-600 to-blue-800 p-6 rounded-2xl text-white shadow-lg">
                                    <p className="text-[10px] font-black uppercase tracking-widest opacity-70">Total Inventory Value</p>
                                    <h2 className="text-4xl font-black mt-1">₹{n2(dashData.totalValue, true)}</h2>
                                    <p className="text-[10px] opacity-60 mt-2">{dashData.items.length} products across {WAREHOUSES.length} warehouses</p>
                                </div>
                                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col justify-between">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Today's Activity</p>
                                    <div className="flex gap-2 mt-3 flex-wrap">
                                        <button onClick={() => showTodayEntries('Purchases', 'PurchaseLog', 'todayPurchase')} disabled={btnLoad.todayPurchase} className={`flex-1 px-3 py-2 bg-blue-50 text-blue-700 rounded-xl text-[9px] font-black uppercase hover:bg-blue-600 hover:text-white transition disabled:opacity-60 ${btnLoad.todayPurchase ? 'btn-spin' : ''}`}>{btnLoad.todayPurchase ? '...' : '📥 Purchases'}</button>
                                        <button onClick={() => showTodayEntries('Sales', 'SalesLog', 'todaySales')} disabled={btnLoad.todaySales} className={`flex-1 px-3 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-[9px] font-black uppercase hover:bg-emerald-600 hover:text-white transition disabled:opacity-60 ${btnLoad.todaySales ? 'btn-spin' : ''}`}>{btnLoad.todaySales ? '...' : '📤 Sales'}</button>
                                        <button onClick={() => showTodayEntries('Transfers', 'TransferLog', 'todayTransfer')} disabled={btnLoad.todayTransfer} className={`flex-1 px-3 py-2 bg-orange-50 text-orange-700 rounded-xl text-[9px] font-black uppercase hover:bg-orange-600 hover:text-white transition disabled:opacity-60 ${btnLoad.todayTransfer ? 'btn-spin' : ''}`}>{btnLoad.todayTransfer ? '...' : '🔄 Transfers'}</button>
                                    </div>
                                </div>
                                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col justify-between">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Quick Actions</p>
                                    <div className="flex flex-col gap-2 mt-3">
                                        <button onClick={() => refreshData(true)} disabled={refreshing} className={`w-full px-3 py-2 bg-slate-900 text-white rounded-xl text-[9px] font-black uppercase hover:bg-blue-600 transition disabled:opacity-60 ${refreshing ? 'btn-spin' : ''}`}>{refreshing ? 'Refreshing...' : '↻ Refresh Data'}</button>
                                        <button onClick={() => switchTab('search')} className="w-full px-3 py-2 bg-slate-100 text-slate-700 rounded-xl text-[9px] font-black uppercase hover:bg-slate-900 hover:text-white transition">🔍 Search Logs</button>
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                {WAREHOUSES.map(wh => {
                                    const whItems = dashData.items.filter(item => item.warehouse === wh);
                                    const whTotal = whItems.reduce((acc, curr) => acc + (parseFloat(curr.totalVal) || 0), 0);
                                    const isActive = selectedWH === wh;
                                    return (
                                        <div key={wh} onClick={() => setSelectedWH(wh)} className={`wh-box p-6 rounded-[2rem] shadow-md border ${isActive ? 'active shadow-blue-100' : 'bg-white border-slate-100'}`}>
                                            <div className="flex justify-between items-center mb-4">
                                                <h3 className={`text-lg font-black italic uppercase ${isActive ? 'text-blue-700' : 'text-slate-800'}`}>{wh}</h3>
                                                <span className={`text-[9px] font-black px-2 py-1 rounded-lg ${isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{whItems.length} ITEMS</span>
                                            </div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Warehouse Value</p>
                                            <p className={`text-xl font-black ${isActive ? 'text-blue-600' : 'text-slate-600'}`}>₹{n2(whTotal, true)}</p>
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="bg-white rounded-[2.5rem] border border-slate-100 overflow-hidden shadow-xl">
                                <div className="bg-slate-900 p-4 px-8 flex flex-wrap justify-between items-center gap-3">
                                    <div className="flex items-center gap-3">
                                        <h3 className="text-white font-black italic tracking-widest uppercase text-sm">Stock in {selectedWH}</h3>
                                        <span className="bg-blue-600 text-white text-[10px] font-black px-3 py-1 rounded-full">{tableData.length} Products</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="relative">
                                            <input 
                                                type="text" 
                                                placeholder="🔍 Search (e.g. Satia, 70)..."
                                                value={dashSearch} 
                                                onChange={e => setDashSearch(e.target.value)} 
                                                className="px-4 py-2 pr-7 rounded-xl bg-slate-800 text-white text-xs font-bold border border-slate-700 outline-none focus:border-blue-500 w-56 placeholder-slate-400"
                                            />
                                            {dashSearch && (
                                                <button onClick={() => setDashSearch('')} className="absolute right-2 top-2 text-slate-400 hover:text-white text-xs font-bold">×</button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="scroll-top-table">
                                    <table className="w-full text-left text-sm font-bold uppercase">
                                        <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-400">
                                            <tr><th className="p-4 pl-6">Mill & Product</th><th className="p-4 text-center">Stock</th><th className="p-4 text-center">Rate</th><th className="p-4 text-right pr-6">Value</th></tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {tableData.length > 0 ? tableData.map((item, i) => {
                                                const rowQty = Number(item.qty) || 0;
                                                const rowRate = Number(item.avgB) > 0 ? Number(item.avgB) : (Number(item.avgNetRate) > 0 ? Number(item.avgNetRate) : 0);
                                                const isFrozen = rowQty === 0 && rowRate > 0;
                                                return (
                                                    <tr key={i} className="hover:bg-blue-50/40 transition">
                                                        <td className="p-4 pl-6"><p className="text-[9px] text-slate-400 leading-none mb-0.5">{item.mill}</p><p className="text-slate-800 text-sm">{item.product}</p></td>
                                                        <td className="p-4 text-center text-blue-600 font-black text-base">{n2(item.qty)} <span className="text-[9px] opacity-40">{item.unit || 'REAM'}</span></td>
                                                        <td className={`p-4 text-center font-black text-sm ${isFrozen ? 'text-sky-600' : 'text-emerald-600'}`}>
                                                            {rowRate > 0 ? '₹' + n2(rowRate, true) : '-'}
                                                            {isFrozen && <span className="frozen-badge ml-1">LAST</span>}
                                                        </td>
                                                        <td className="p-4 text-right font-black text-slate-700 pr-6 text-sm">₹{n2(item.totalVal, true)}</td>
                                                    </tr>
                                                );
                                            }) : (<tr><td colSpan="4" className="p-20 text-center font-black text-slate-300 italic tracking-widest text-xl">Warehouse Empty</td></tr>)}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            {logModal.show && (
                                <div className="bg-white rounded-[2.5rem] border border-slate-100 overflow-hidden shadow-xl mt-8">
                                    <div className="bg-slate-900 p-5 px-8 flex justify-between items-center">
                                        <h3 className="text-white font-black italic tracking-widest uppercase text-sm">{logModal.title} <span className="text-blue-400 ml-2">({logModal.data.length} records)</span></h3>
                                        <div className="flex items-center gap-2">
                                            <button onClick={downloadExcelCSV} disabled={btnLoad.dlCsv} className={`text-white bg-emerald-600 px-3 py-1 rounded-full text-[10px] font-black hover:bg-emerald-800 transition disabled:opacity-60 ${btnLoad.dlCsv ? 'btn-spin' : ''}`}>{btnLoad.dlCsv ? '...' : 'Excel ⬇'}</button>
                                            <button onClick={downloadPDF} disabled={btnLoad.dlPdf} className={`text-white bg-blue-600 px-3 py-1 rounded-full text-[10px] font-black hover:bg-blue-800 transition disabled:opacity-60 ${btnLoad.dlPdf ? 'btn-spin' : ''}`}>{btnLoad.dlPdf ? '...' : 'PDF 🖨'}</button>
                                            <button onClick={() => setLogModal({ ...logModal, show: false })} className="text-white bg-rose-500 px-3 py-1 rounded-full text-xs font-bold">Close ×</button>
                                        </div>
                                    </div>
                                    <div className="scroll-top-table">
                                        <table className="w-full text-left text-[10px] font-bold uppercase">
                                            <thead className="bg-slate-50 text-slate-400 font-black"><tr>{logModalColumns.map(h => (<th key={h} className="p-4 whitespace-nowrap">{h}</th>))}</tr></thead>
                                            <tbody className="divide-y divide-slate-100">{logModal.data.length > 0 ? logModal.data.map((row, i) => (<tr key={i} className="hover:bg-blue-50 transition">{logModalColumns.map((h, j) => (<td key={j} className="p-4 whitespace-nowrap">{row[h] !== undefined && row[h] !== null && row[h] !== "" ? fmtCell(row[h]) : "-"}</td>))}</tr>)) : (<tr><td colSpan="15" className="p-20 text-center font-black text-slate-300 italic tracking-widest text-xl">No Records Found</td></tr>)}</tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── STOCK IN / OUT / TRANSFER ── */}
                    {(activeTab === 'in' || activeTab === 'out' || activeTab === 'transfer') && (
                        <div className="max-w-4xl mx-auto space-y-6">
                            <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800 border-b pb-2">
                                {activeTab === 'in' ? '📥 Stock Entry (Inward)' : activeTab === 'out' ? '📤 Sales Dispatch (Outward)' : '🔄 Warehouse Transfer'}
                            </h1>

                            {activeTab === 'out' && isNetMode && (
                                <div className="net-mode-glow flex items-center gap-4 px-6 py-4 bg-amber-50 border-2 border-amber-400 rounded-2xl">
                                    <span className="text-2xl">🟡</span>
                                    <div className="flex-1">
                                        <p className="text-[11px] font-black text-amber-800 uppercase tracking-widest">NET MODE ACTIVE</p>
                                        <p className="text-[10px] text-amber-600 mt-0.5">Bill No. = <b>00</b> — N entry</p>
                                    </div>
                                    <button onClick={() => setFormData(prev => ({ ...prev, billType: 'B', billNo: '', netBillNo: '', price: '' }))} className="px-4 py-2 bg-amber-200 hover:bg-amber-400 text-amber-900 rounded-xl text-[10px] font-black uppercase transition">✕ B pe wapas</button>
                                </div>
                            )}

                            <div className="bg-white p-8 rounded-[3rem] shadow-2xl border border-slate-100 space-y-8">
                                {/* Row 1: Date, Warehouse, SalesPerson/ToWarehouse */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Transaction Date</label>
                                        <input type="date" className="w-full p-4 bg-slate-50 rounded-2xl font-bold shadow-inner border" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-blue-600 uppercase ml-2">🏬 Choose Warehouse</label>
                                        <select className="w-full p-4 bg-blue-50 rounded-2xl font-bold shadow-md border-2 border-blue-200" value={formData.warehouse} onChange={e => setFormData({ ...formData, warehouse: e.target.value, product: '', qty: '', price: '', mill: '' })}>
                                            <option value="">-- Select Store --</option>
                                            {WAREHOUSES.map(w => <option key={w} value={w}>{w}</option>)}
                                        </select>
                                    </div>
                                    {activeTab === 'out' && (
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Sales Person</label>
                                            <select className="w-full p-4 bg-slate-50 rounded-2xl font-bold shadow-inner border" value={formData.salesPerson} onChange={e => setFormData({ ...formData, salesPerson: e.target.value })}>
                                                <option value="">-- Choose Name --</option>
                                                {SALES_PERSONS.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                    )}
                                    {activeTab === 'transfer' && (
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-black text-orange-500 uppercase ml-2 italic">To Destination Warehouse</label>
                                            <select className="w-full p-4 bg-orange-50 rounded-2xl font-bold border-2 border-dashed border-orange-200 shadow-md" value={formData.toWarehouse} onChange={e => setFormData({ ...formData, toWarehouse: e.target.value })}>
                                                <option value="">-- Select Target --</option>
                                                {WAREHOUSES.filter(w => w !== formData.warehouse).map(w => <option key={w} value={w}>{w}</option>)}
                                            </select>
                                        </div>
                                    )}
                                </div>

                                {/* Stock Out: Party/Pad/Bill/Freight row */}
                                {activeTab === 'out' && formData.warehouse && (
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-6 bg-slate-900 rounded-[2.5rem] shadow-2xl text-white">
                                        <div className="md:col-span-4 relative">
                                            <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Party Name</label>
                                            <input placeholder="Search Party..." className="w-full p-4 rounded-xl font-bold bg-slate-800 border-none text-white shadow-inner uppercase" value={partySearch}
                                                onChange={e => { setPartySearch(e.target.value.toUpperCase()); setFormData({ ...formData, partyName: e.target.value.toUpperCase() }); setShowParties(true); }}
                                                onFocus={() => setShowParties(true)} />
                                            {showParties && partySearch.length > 0 && (
                                                <div className="absolute w-full bg-white shadow-2xl rounded-xl mt-2 z-[999] max-h-40 overflow-y-auto border font-bold uppercase text-slate-800">
                                                    {parties.filter(p => p.toString().toLowerCase().includes(partySearch.toLowerCase())).slice(0, 15).map(p => (
                                                        <div key={p} className="p-3 hover:bg-blue-600 hover:text-white cursor-pointer border-b transition-all" onClick={() => { setPartySearch(p.toString().toUpperCase()); setFormData({ ...formData, partyName: p.toString().toUpperCase() }); setShowParties(false); }}>{p}</div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        <div className="md:col-span-2"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">Pad #</label><input type="number" className="w-full p-4 rounded-xl font-bold bg-slate-800 border-none text-white" value={formData.padNo} onChange={e => setFormData({ ...formData, padNo: e.target.value })} /></div>
                                        <div className="md:col-span-2">
                                            <label className="text-[10px] font-black uppercase ml-2 flex items-center gap-2"><span className="text-slate-400">Bill #</span>{isNetMode && <span className="text-amber-400 font-black animate-pulse">● NET MODE</span>}</label>
                                            <input type="text" className={`w-full p-4 rounded-xl font-bold border-none text-white transition-all duration-300 ${isNetMode ? 'bg-amber-600 ring-2 ring-amber-400' : 'bg-slate-800'}`}
                                                value={formData.billNo}
                                                onChange={e => { const val = e.target.value; const goNet = val.trim() === '00'; setFormData({ ...formData, billNo: val, billType: goNet ? 'N' : 'B', price: '', netBillNo: goNet ? formData.netBillNo : '' }); }}
                                                placeholder="Bill No." />
                                        </div>
                                        {isNetMode && (
                                            <div className="md:col-span-2">
                                                <label className="text-[10px] font-black uppercase ml-2 flex items-center gap-2"><span className="text-amber-400">Net Bill No.</span></label>
                                                <input type="text" className="w-full p-4 rounded-xl font-bold bg-amber-50 border-2 border-amber-300 text-amber-800 ring-2 ring-amber-200"
                                                    value={formData.netBillNo}
                                                    onChange={e => setFormData({ ...formData, netBillNo: e.target.value })}
                                                    placeholder="Actual bill no. (optional)" />
                                            </div>
                                        )}
                                        <div className="md:col-span-2"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">Freight ₹</label><input type="number" className="w-full p-4 rounded-xl font-bold bg-slate-800 border-none text-white" value={formData.freight} onChange={e => setFormData({ ...formData, freight: e.target.value })} /></div>
                                        <div className="md:col-span-2"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">Recovered?</label><select className="w-full p-4 rounded-xl font-bold bg-slate-800 border-none text-white" value={formData.freightRecovered} onChange={e => setFormData({ ...formData, freightRecovered: e.target.value })}><option value="No">No</option><option value="Yes">Yes</option></select></div>
                                    </div>
                                )}

                                {/* Product search + item fields */}
                                {formData.warehouse ? (
                                    <div className="p-8 rounded-[3rem] border-2 border-dashed space-y-6 bg-blue-50/50 border-blue-200">
                                        <div className="relative">
                                            <label className="text-[10px] font-black uppercase ml-2 mb-2 block tracking-widest text-blue-500">Type Mill or Product Name</label>
                                            <input autoComplete="off" placeholder="Search product database..." className="w-full p-5 rounded-[1.5rem] border-2 font-bold outline-none bg-white text-lg shadow-sm border-blue-200 focus:border-blue-500" value={searchQuery}
                                                onChange={e => { setSearchQuery(e.target.value); setShowResults(true); }} />
                                            {showResults && filteredItems.length > 0 && (
                                                <div className="absolute w-full mt-2 bg-white border-2 border-blue-600 rounded-2xl shadow-2xl z-[9999] max-h-60 overflow-y-auto">
                                                    {filteredItems.map((item, i) => (
                                                        <div key={i} onClick={() => { setFormData({ ...formData, mill: item.mill, product: item.name, price: '' }); setSearchQuery(item.label); setShowResults(false); }} className="p-4 hover:bg-blue-600 hover:text-white cursor-pointer border-b flex justify-between items-center uppercase transition-all">
                                                            <div><p className="text-[10px] font-black opacity-60">{item.mill}</p><p className="font-black text-sm">{item.name}</p></div>
                                                            <span className="text-[10px] font-black px-3 py-1 bg-slate-100 rounded text-slate-500">SELECT ITEM</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* Stock info box */}
                                            {formData.product && (
                                                <div className="mt-4">
                                                    <div className={`grid gap-4 text-center ${activeTab === 'transfer' ? 'grid-cols-1' : 'grid-cols-2'}`}>
                                                        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
                                                            <p className="text-[11px] font-black text-blue-600 uppercase tracking-widest">STOCK IN ({formData.warehouse})</p>
                                                            <p className="text-xl font-black text-blue-700">{n2(itemStats.qty || 0)}</p>
                                                        </div>
                                                        {activeTab !== 'transfer' && (
                                                            !isNetMode ? (
                                                                <div className={`rounded-2xl p-4 border ${isFrozenRate ? 'bg-sky-50 border-sky-300' : 'bg-emerald-50 border-emerald-200'}`}>
                                                                    <p className={`text-[11px] font-black uppercase tracking-widest ${isFrozenRate ? 'text-sky-600' : 'text-emerald-600'}`}>{isFrozenRate ? 'Last Rate (Stock 0)' : 'Current Rate'}</p>
                                                                    <p className={`text-xl font-black ${isFrozenRate ? 'text-sky-700' : 'text-emerald-700'}`}>₹{n2(itemStats.avgB || 0, true)} {isFrozenRate && <span className="frozen-badge">LAST</span>}</p>
                                                                </div>
                                                            ) : (
                                                                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4">
                                                                    <p className="text-[11px] font-black text-amber-700 uppercase tracking-widest">{isFrozenRate ? 'Last Net Rate (Stock 0)' : 'Net Rate'}</p>
                                                                    <p className="text-xl font-black text-amber-700">{Number(itemStats.avgNetRate) > 0 ? '₹' + n2(itemStats.avgNetRate, true) : 'N/A'} {isFrozenRate && Number(itemStats.avgNetRate) > 0 && <span className="frozen-badge">LAST</span>}</p>
                                                                </div>
                                                            )
                                                        )}
                                                    </div>
                                                    {otherWhStocks.length > 0 && (
                                                        <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-xl text-center text-xs font-bold text-blue-800">
                                                            📍 Dusre Warehouse me stock available: <b>{otherWhStocks.join(' | ')}</b>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Item entry row */}
                                        <div className="flex flex-wrap gap-3 items-end font-bold text-slate-600">
                                            {/* Qty */}
                                            <div className="space-y-1 flex-1 min-w-[90px]">
                                                <label className="text-[10px] uppercase ml-1 opacity-50 block">Quantity</label>
                                                <input type="number" min="0" className="w-full p-3 rounded-xl border-2 border-slate-200 bg-white font-bold focus:border-blue-400 outline-none" value={formData.qty} onChange={e => setFormData({ ...formData, qty: e.target.value })} placeholder="Qty" />
                                            </div>

                                            {/* Rate / Transfer Rate */}
                                            {activeTab !== 'transfer' ? (
                                                <div className="space-y-1 flex-1 min-w-[110px]">
                                                    <label className="text-[10px] uppercase ml-1 opacity-50 block">{isNetMode ? 'Net Rate' : 'Rate'}</label>
                                                    <input type="number" className={`w-full p-3 rounded-xl border-2 font-bold focus:outline-none ${isNetMode ? 'bg-amber-50 border-amber-300 text-amber-700 focus:border-amber-500' : 'bg-white border-slate-200 focus:border-blue-400'}`} value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} placeholder="₹" />
                                                </div>
                                            ) : (
                                                <div className="space-y-1 flex-1 min-w-[140px]">
                                                    <label className="text-[10px] uppercase ml-1 font-black text-orange-600 block">Transfer Rate ₹</label>
                                                    <input type="number" step="0.01" className="w-full p-3 rounded-xl border-2 border-orange-300 bg-orange-50 text-orange-700 font-bold focus:outline-none focus:border-orange-500" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} placeholder="₹ per unit" />
                                                    {transferPricingPreview && (
                                                        <p className="text-[10px] font-black text-orange-700 ml-1">{transferPricingPreview.label}</p>
                                                    )}
                                                </div>
                                            )}

                                            {/* By Truck extras (Stock In only) */}
                                            {activeTab === 'in' && formData.warehouse === 'By Truck' && (
                                                <>
                                                    <div className="space-y-1 flex-1 min-w-[80px]">
                                                        <label className="text-[10px] uppercase ml-1 text-purple-600 font-black block">Insurance</label>
                                                        <input type="number" className="w-full p-3 rounded-xl border-2 border-purple-200 bg-purple-50 text-purple-700 focus:border-purple-400 outline-none" value={formData.insurance} onChange={e => setFormData({ ...formData, insurance: e.target.value })} placeholder="₹" />
                                                    </div>
                                                    <div className="space-y-1 flex-1 min-w-[80px]">
                                                        <label className="text-[10px] uppercase ml-1 text-purple-600 font-black block">Cartage</label>
                                                        <input type="number" className="w-full p-3 rounded-xl border-2 border-purple-200 bg-purple-50 text-purple-700 focus:border-purple-400 outline-none" value={formData.cartage} onChange={e => setFormData({ ...formData, cartage: e.target.value })} placeholder="₹" />
                                                    </div>
                                                    <div className="space-y-1 flex-1 min-w-[80px]">
                                                        <label className="text-[10px] uppercase ml-1 text-purple-600 font-black block">Loading</label>
                                                        <input type="number" className="w-full p-3 rounded-xl border-2 border-purple-200 bg-purple-50 text-purple-700 focus:border-purple-400 outline-none" value={formData.loading} onChange={e => setFormData({ ...formData, loading: e.target.value })} placeholder="₹" />
                                                    </div>
                                                </>
                                            )}

                                            {/* Discount (Stock Out only) */}
                                            {activeTab === 'out' && (
                                                <div className="space-y-1 flex-1 min-w-[90px]">
                                                    <label className="text-[10px] uppercase ml-1 text-rose-500 font-black block">Discount</label>
                                                    <input type="number" className="w-full p-3 rounded-xl border-2 border-rose-200 bg-rose-50 font-black text-rose-600 focus:outline-none" value={formData.discount} onChange={e => setFormData({ ...formData, discount: e.target.value })} />
                                                </div>
                                            )}

                                            {/* Amount display */}
                                            {activeTab !== 'transfer' && (
                                                <div className={`flex flex-col items-center justify-center px-5 py-3 rounded-xl text-white font-black shadow-lg min-w-[90px] ${isNetMode ? 'bg-amber-600' : 'bg-emerald-600'}`}>
                                                    <p className="text-[8px] uppercase opacity-80">Amount</p>
                                                    <p className="text-base font-black">₹{n2(currentTotal, true)}</p>
                                                </div>
                                            )}

                                            <button onClick={addItemToList} className={`px-6 py-3 rounded-xl uppercase text-[10px] font-black tracking-widest shadow-lg text-white transition-all hover:-translate-y-0.5 ${activeTab === 'transfer' ? 'bg-orange-500 hover:bg-orange-700' : isNetMode ? 'bg-amber-500 hover:bg-amber-700' : 'bg-blue-600 hover:bg-black'}`}>
                                                + Add Item
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="p-12 text-center text-slate-400 font-bold border-2 border-dashed border-slate-200 rounded-[2rem] bg-slate-50/50">
                                        ⚠️ Pehle upar se ek Warehouse select karein jisme entry karni hai.
                                    </div>
                                )}

                                {/* Order items table */}
                                {orderItems.length > 0 && (
                                    <div className="border rounded-[2.5rem] overflow-hidden bg-white shadow-2xl">
                                        <div className="scroll-top-table">
                                            <table className="w-full text-xs text-left font-bold uppercase border-collapse">
                                                <thead className="bg-slate-900 text-white text-[10px] font-black tracking-widest">
                                                    <tr>
                                                        <th className="p-5">Product Details</th>
                                                        <th className="p-5 text-center">Qty</th>
                                                        <th className="p-5 text-right">{activeTab === 'transfer' ? 'Transfer Rate' : 'Rate'}</th>
                                                        {activeTab === 'in' && formData.warehouse === 'By Truck' && <th className="p-5 text-right text-purple-300">Extras</th>}
                                                        {activeTab === 'out' && <th className="p-5 text-right text-rose-300">Disc.</th>}
                                                        {activeTab !== 'transfer' && <th className="p-5 text-right">Net Amt</th>}
                                                        {activeTab === 'out' && Number(formData.freight) > 0 && <th className="p-5 text-right text-cyan-300">Freight</th>}
                                                        <th className="p-5 text-center">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                                    {orderItems.map(item => (
                                                        <tr key={item.id} className="hover:bg-blue-50/50 transition">
                                                            <td className="p-5">{item.mill} - {item.product}</td>
                                                            <td className="p-5 text-center text-blue-600 font-black">{item.qty || '-'}</td>
                                                            <td className={`p-5 text-right font-black ${activeTab === 'transfer' ? 'text-orange-600' : ''}`}>₹{n2(item.price, true)}</td>
                                                            {activeTab === 'in' && formData.warehouse === 'By Truck' && (
                                                                <td className="p-5 text-right text-[9px] leading-tight">
                                                                    <div className="text-purple-600">Ins: ₹{n2(item.insurance, true)}</div>
                                                                    <div className="text-purple-600">Car: ₹{n2(item.cartage, true)}</div>
                                                                    <div className="text-purple-600">Lod: ₹{n2(item.loading, true)}</div>
                                                                </td>
                                                            )}
                                                            {activeTab === 'out' && <td className="p-5 text-right text-rose-500">-₹{n2(item.discount, true)}</td>}
                                                            {activeTab !== 'transfer' && <td className="p-5 text-right font-black">₹{n2(item.total, true)}</td>}
                                                            {activeTab === 'out' && Number(formData.freight) > 0 && <td className="p-5 text-right text-cyan-600 font-black">₹{n2(freightDistribution[item.id] || 0, true)}</td>}
                                                            <td className="p-5 text-center"><button onClick={() => removeItem(item.id)} className="bg-rose-50 text-rose-500 font-black text-[9px] px-3 py-1 rounded-full hover:bg-rose-500 hover:text-white transition">Delete</button></td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                                <tfoot className="grand-total-bar text-white font-black uppercase text-sm italic">
                                                    <tr>
                                                        <td className="p-5">TOTAL ROWS: {orderItems.length}</td>
                                                        <td className="p-5 text-center border-l border-slate-700 text-blue-400">{n2(grandTotals.qty)} <span className="text-[9px]">ITEMS</span></td>
                                                        {activeTab !== 'transfer' ? (
                                                            <>
                                                                <td className="p-5 text-right" colSpan={activeTab === 'out' || (activeTab === 'in' && formData.warehouse === 'By Truck') ? 2 : 1}>Payable:</td>
                                                                <td className="p-5 text-right text-emerald-400 text-lg">₹{n2(grandTotals.amount, true)}</td>
                                                            </>
                                                        ) : (
                                                            <td colSpan={2}></td>
                                                        )}
                                                        {activeTab === 'out' && Number(formData.freight) > 0 && <td className="p-5 text-right text-cyan-400">₹{n2(formData.freight, true)}</td>}
                                                        <td className="p-5"></td>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {orderItems.length > 0 && (
                                    <button onClick={() => handleSubmit(activeTab === 'in' ? 'STOCK_IN' : activeTab === 'out' ? 'STOCK_OUT' : 'TRANSFER')} disabled={btnLoad.saveTxn} className={`w-full p-6 bg-blue-600 text-white rounded-[2rem] font-black shadow-[0_20px_40px_rgba(37,99,235,0.4)] uppercase transition-all hover:bg-blue-700 hover:-translate-y-1 tracking-widest h-[80px] text-lg disabled:opacity-60 ${btnLoad.saveTxn ? 'btn-spin' : ''}`}>
                                        {btnLoad.saveTxn ? "SAVING TRANSACTION..." : "SAVE TRANSACTION"}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── HISTORY ── */}
                    {activeTab === 'history' && (
                        <div className="max-w-6xl mx-auto space-y-6">
                            <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800 text-center">Stock History</h1>
                            <div className="bg-white p-10 rounded-[3rem] shadow-2xl border border-slate-100 space-y-8 text-center flex flex-col items-center">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-3xl">
                                    <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">From Date</label><input type="date" className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-blue-100 font-bold text-lg text-center shadow-inner outline-none focus:ring-2 focus:ring-blue-500" value={historyFromDate} onChange={e => setHistoryFromDate(e.target.value)} /></div>
                                    <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">To Date</label><input type="date" className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-emerald-100 font-bold text-lg text-center shadow-inner outline-none focus:ring-2 focus:ring-emerald-500" value={historyToDate} onChange={e => setHistoryToDate(e.target.value)} /></div>
                                    <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Warehouse</label><select className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-orange-100 font-bold text-base text-center shadow-inner outline-none focus:ring-2 focus:ring-orange-500" value={historyWarehouse} onChange={e => setHistoryWarehouse(e.target.value)}><option value="">All Warehouses</option>{WAREHOUSES.map(w => <option key={w} value={w}>{w}</option>)}</select></div>
                                </div>
                                <div className="flex flex-wrap gap-2 justify-center">
                                    {[
                                        { label: 'Today', fn: () => { const t = new Date().toISOString().split('T')[0]; setHistoryFromDate(t); setHistoryToDate(t); } },
                                        { label: 'Last 7 Days', fn: () => { const t = new Date(); const f = new Date(t); f.setDate(t.getDate() - 7); setHistoryFromDate(f.toISOString().split('T')[0]); setHistoryToDate(t.toISOString().split('T')[0]); } },
                                        { label: 'Last 30 Days', fn: () => { const t = new Date(); const f = new Date(t); f.setDate(t.getDate() - 30); setHistoryFromDate(f.toISOString().split('T')[0]); setHistoryToDate(t.toISOString().split('T')[0]); } },
                                        { label: 'This Month', fn: () => { const t = new Date(); setHistoryFromDate(new Date(t.getFullYear(), t.getMonth(), 1).toISOString().split('T')[0]); setHistoryToDate(t.toISOString().split('T')[0]); } },
                                        { label: 'All Time', fn: () => { const t = new Date().toISOString().split('T')[0]; setHistoryFromDate('2020-01-01'); setHistoryToDate(t); } },
                                    ].map(q => (<button key={q.label} onClick={q.fn} className="px-4 py-2 bg-slate-100 hover:bg-slate-900 hover:text-white rounded-xl text-[10px] font-black uppercase transition">{q.label}</button>))}
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
                                    <button onClick={() => fetchHistoryRange('Purchase History', 'PurchaseLog', 'histPurchase')} disabled={btnLoad.histPurchase} className={`p-6 bg-blue-600 text-white rounded-[2rem] font-black shadow-lg hover:bg-black transition uppercase disabled:opacity-60 ${btnLoad.histPurchase ? 'btn-spin' : ''}`}>{btnLoad.histPurchase ? 'Loading...' : 'View Purchases'}</button>
                                    <button onClick={() => fetchHistoryRange('Sales History', 'SalesLog', 'histSales')} disabled={btnLoad.histSales} className={`p-6 bg-emerald-600 text-white rounded-[2rem] font-black shadow-lg hover:bg-black transition uppercase disabled:opacity-60 ${btnLoad.histSales ? 'btn-spin' : ''}`}>{btnLoad.histSales ? 'Loading...' : 'View Sales'}</button>
                                    <button onClick={() => fetchHistoryRange('Transfer History', 'TransferLog', 'histTransfer')} disabled={btnLoad.histTransfer} className={`p-6 bg-orange-600 text-white rounded-[2rem] font-black shadow-lg hover:bg-black transition uppercase disabled:opacity-60 ${btnLoad.histTransfer ? 'btn-spin' : ''}`}>{btnLoad.histTransfer ? 'Loading...' : 'View Transfers'}</button>
                                </div>
                            </div>
                            {logModal.show && (
                                <div className="bg-white rounded-[2.5rem] border border-slate-100 overflow-hidden shadow-xl">
                                    <div className="bg-slate-900 p-5 px-8 flex flex-wrap justify-between items-center gap-3">
                                        <h3 className="text-white font-black italic tracking-widest uppercase text-sm">{logModal.title} <span className="text-blue-400 ml-2">({logModal.data.length} records)</span></h3>
                                        <div className="flex items-center gap-2">
                                            <button onClick={downloadExcelCSV} disabled={btnLoad.dlCsv} className={`text-white bg-emerald-600 px-4 py-2 rounded-full text-[10px] font-black hover:bg-emerald-800 transition shadow-lg disabled:opacity-60 ${btnLoad.dlCsv ? 'btn-spin' : ''}`}>{btnLoad.dlCsv ? '...' : 'Download Excel ⬇'}</button>
                                            <button onClick={downloadPDF} disabled={btnLoad.dlPdf} className={`text-white bg-blue-600 px-4 py-2 rounded-full text-[10px] font-black hover:bg-blue-800 transition shadow-lg disabled:opacity-60 ${btnLoad.dlPdf ? 'btn-spin' : ''}`}>{btnLoad.dlPdf ? '...' : 'Download PDF 🖨'}</button>
                                            <button onClick={() => setLogModal({ ...logModal, show: false })} className="text-white bg-rose-500 px-3 py-2 rounded-full text-xs font-bold">Close ×</button>
                                        </div>
                                    </div>
                                    <div className="scroll-top-table">
                                        <table className="w-full text-left text-[10px] font-bold uppercase">
                                            <thead className="bg-slate-50 text-slate-400 font-black"><tr>{logModalColumns.map(h => <th key={h} className="p-4 whitespace-nowrap">{h}</th>)}</tr></thead>
                                            <tbody className="divide-y divide-slate-100">{logModal.data.length > 0 ? logModal.data.map((row, i) => (<tr key={i} className="hover:bg-blue-50 transition">{logModalColumns.map((h, j) => <td key={j} className="p-4 whitespace-nowrap">{row[h] !== undefined && row[h] !== null && row[h] !== "" ? fmtCell(row[h]) : "-"}</td>)}</tr>)) : (<tr><td colSpan="15" className="p-20 text-center font-black text-slate-300 italic tracking-widest text-xl">No Records Found</td></tr>)}</tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── MODIFY ── */}
                    {activeTab === 'modify' && (
                        <div className="max-w-6xl mx-auto space-y-6">
                            <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800 text-center">Modify Records</h1>
                            <div className="bg-amber-50 border-2 border-dashed border-amber-200 rounded-2xl p-4 text-center">
                                <p className="text-[11px] font-black text-amber-700 uppercase tracking-wider">Search by Warehouse, Party Name, Product Name, Date Range, or any combination</p>
                            </div>
                            <div className="bg-white p-8 rounded-[3rem] shadow-2xl border border-slate-100 space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Select Log</label>
                                        <select ref={modifySheetInputRef} className="w-full p-4 bg-slate-50 rounded-2xl font-bold shadow-inner" value={modifySheet} onChange={e => { setModifySheet(e.target.value); setModifyWarehouse(''); setModifyParty(''); setModifyProduct(''); setModifyResults([]); setModifySearchMessage(''); setEditingRow(null); setModifyFromDate(''); setModifyToDate(''); setModifyDatePreset(''); modifySearchRequested.current = false; modifySearchQuery.current = null; }}>
                                            <option value="SalesLog">Sales Log</option>
                                            <option value="PurchaseLog">Purchase Log</option>
                                            <option value="TransferLog">Transfer Log</option>
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Warehouse</label>
                                        <select ref={modifyWarehouseInputRef} className="w-full p-4 bg-slate-50 rounded-2xl font-bold shadow-inner" value={modifyWarehouse} onChange={e => { setModifyWarehouse(e.target.value); setModifySearchMessage(''); setEditingRow(null); }}>
                                            <option value="">All Warehouses</option>
                                            {WAREHOUSES.map(w => <option key={w} value={w}>{w}</option>)}
                                        </select>
                                    </div>
                                    <div className="space-y-1 relative">
                                        <label className="text-[10px] font-black text-slate-400 uppercase ml-2">
                                            {modifySheet === 'TransferLog' ? 'From/To Location' : modifySheet === 'PurchaseLog' ? 'Mill Name' : 'Party Name'} <span className="text-blue-500">(optional)</span>
                                        </label>
                                        <input ref={modifyPartyInputRef} className="w-full p-4 bg-slate-50 rounded-2xl font-bold shadow-inner uppercase" placeholder={modifySheet === 'TransferLog' ? 'Type location...' : modifySheet === 'PurchaseLog' ? 'Type mill...' : 'Type party...'} value={modifyParty} autoComplete="off"
                                            onChange={e => { setModifyParty(e.target.value); setModifySearchMessage(''); setShowModifyPartyDD(true); }}
                                            onFocus={() => { if (modifyParty.length > 0) setShowModifyPartyDD(true); }}
                                            onBlur={() => setTimeout(() => setShowModifyPartyDD(false), 200)} />
                                        {showModifyPartyDD && (
                                            <div className="dropdown-list">
                                                {parties.filter(p => !modifyParty || p.toString().toLowerCase().includes(modifyParty.toLowerCase())).slice(0, 15).map((p, i) => (<div key={i} onMouseDown={() => { setModifyParty(p.toString()); setShowModifyPartyDD(false); }}>{p}</div>))}
                                                {parties.filter(p => !modifyParty || p.toString().toLowerCase().includes(modifyParty.toLowerCase())).length === 0 && (<div style={{ color: '#94a3b8' }}>Koi result nahi</div>)}
                                            </div>
                                        )}
                                    </div>
                                    <div className="space-y-1 relative">
                                        <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Product Name <span className="text-blue-500">(optional)</span></label>
                                        <input ref={modifyProductInputRef} className="w-full p-4 bg-slate-50 rounded-2xl font-bold shadow-inner uppercase" placeholder="Type product..." value={modifyProduct} autoComplete="off"
                                            onChange={e => { setModifyProduct(e.target.value); setModifySearchMessage(''); setShowModifyProductDD(true); }}
                                            onFocus={() => { if (modifyProduct.length > 0) setShowModifyProductDD(true); }}
                                            onBlur={() => setTimeout(() => setShowModifyProductDD(false), 200)} />
                                        {showModifyProductDD && (
                                            <div className="dropdown-list">
                                                {sheetProducts.filter(p => !modifyProduct || p.toString().toLowerCase().includes(modifyProduct.toLowerCase())).slice(0, 15).map((p, i) => (<div key={i} onMouseDown={() => { setModifyProduct(p); setShowModifyProductDD(false); }}>{p}</div>))}
                                                {sheetProducts.filter(p => !modifyProduct || p.toString().toLowerCase().includes(modifyProduct.toLowerCase())).length === 0 && (<div style={{ color: '#94a3b8' }}>Koi result nahi</div>)}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                    <div className="md:col-span-3 space-y-1"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">From Date</label><input ref={modifyFromDateInputRef} type="date" className="w-full p-4 bg-slate-50 rounded-2xl font-bold shadow-inner" value={modifyFromDate} onChange={e => { setModifyFromDate(e.target.value); setModifyDatePreset(''); setModifySearchMessage(''); }} /></div>
                                    <div className="md:col-span-3 space-y-1"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">To Date</label><input ref={modifyToDateInputRef} type="date" className="w-full p-4 bg-slate-50 rounded-2xl font-bold shadow-inner" value={modifyToDate} onChange={e => { setModifyToDate(e.target.value); setModifyDatePreset(''); setModifySearchMessage(''); }} /></div>
                                    <div className="md:col-span-3 flex flex-wrap gap-1 items-end pb-1">
                                        {[
                                            { label: 'Today', preset: 'today', fn: () => setModifyDateRange(0, 'today') },
                                            { label: '7 Days', preset: '7', fn: () => setModifyDateRange(7, '7') },
                                            { label: '30 Days', preset: '30', fn: () => setModifyDateRange(30, '30') },
                                            { label: 'Clear', preset: '', fn: () => { setModifyFromDate(''); setModifyToDate(''); setModifyDatePreset(''); setModifySearchMessage(''); } },
                                        ].map(q => <button key={q.label} type="button" aria-pressed={modifyDatePreset === q.preset && q.preset !== ''} onClick={q.fn} className={`px-3 py-2 rounded-xl text-[9px] font-black uppercase transition ${modifyDatePreset === q.preset && q.preset !== '' ? 'bg-blue-600 text-white shadow-inner' : 'bg-slate-100 hover:bg-slate-900 hover:text-white'}`}>{q.label}</button>)}
                                    </div>
                                    <div className="md:col-span-3">
                                        <button type="button" aria-busy={btnLoad.modifySearch} onClick={() => handleModifySearch()} disabled={btnLoad.modifySearch} className={`w-full p-4 bg-blue-600 text-white rounded-2xl font-black uppercase shadow-lg hover:bg-black transition tracking-widest text-sm disabled:opacity-60 ${btnLoad.modifySearch ? 'btn-spin' : ''}`}>
                                            {btnLoad.modifySearch ? 'Searching...' : 'Search 🔍'}
                                        </button>
                                    </div>
                                </div>
                                {modifySearchMessage && <p role="status" aria-live="polite" className={`text-center text-sm font-bold ${modifySearchMessage.startsWith('Search failed') ? 'text-rose-600' : 'text-slate-600'}`}>{modifySearchMessage}</p>}
                            </div>

                            {modifyResults.length > 0 && (
                                <div ref={modifyResultsRef} className="bg-white rounded-[2.5rem] border border-slate-100 overflow-hidden shadow-xl">
                                    <div className="bg-slate-900 p-5 px-8 flex justify-between items-center">
                                        <h3 className="text-white font-black italic tracking-widest uppercase text-sm">Search Results ({modifyResults.length} records)</h3>
                                        <button onClick={() => { setModifyResults([]); setModifySearchMessage(''); setEditingRow(null); modifySearchRequested.current = false; modifySearchQuery.current = null; }} className="text-white bg-rose-500 px-3 py-1 rounded-full text-xs font-bold">Clear ×</button>
                                    </div>
                                    {editingRow && (
                                        <div className="bg-amber-50 border-b border-amber-200 px-8 py-3 flex flex-wrap gap-4 items-center">
                                            {modifySheet === 'SalesLog' && <p className="text-[10px] font-black text-amber-700 uppercase tracking-wider">🧮 Auto-Calc: Amount = Qty × Rate − Discount</p>}
                                            {modifySheet === 'PurchaseLog' && <p className="text-[10px] font-black text-amber-700 uppercase tracking-wider">🧮 Auto-Calc: Amount = Qty × Price</p>}
                                        </div>
                                    )}
                                    {modifySheet === 'SalesLog' && Object.keys(modifyGroupInfo).length > 0 && (
                                        <div className="bg-blue-50 border-b border-blue-200 px-8 py-3">
                                            <p className="text-[10px] font-black text-blue-700 uppercase tracking-wider">🔗 Colored rows ek hi sale ki entries hain — stock alag cost-price batches se nikla tha (FIFO), isliye 2+ rows mein split hua hai. Edit/Delete har row apni qty/rate ke hisaab se karein.</p>
                                        </div>
                                    )}
                                    <div className="scroll-top-table">
                                        <table className="w-full text-left text-[10px] font-bold uppercase">
                                            <thead className="bg-slate-50 text-slate-400 font-black">
                                                <tr>
                                                    {modifyResultColumns.map(h => <th key={h} className="p-4 whitespace-nowrap">{h}</th>)}
                                                    <th className="p-4 text-center sticky right-0 bg-slate-50">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {modifyResults.map((row, i) => {
                                                    const isEditing = editingRow && editingRow._sheetRow === row._sheetRow && editingRow._sheetName === row._sheetName;
                                                    const grpInfo = modifyGroupInfo[i];
                                                    const isGrouped = !!grpInfo;
                                                    const groupColors = ['border-l-blue-400 bg-blue-50/30', 'border-l-emerald-400 bg-emerald-50/30', 'border-l-purple-400 bg-purple-50/30', 'border-l-orange-400 bg-orange-50/30', 'border-l-pink-400 bg-pink-50/30'];
                                                    const groupColorClass = isGrouped ? groupColors[grpInfo.groupIdx % groupColors.length] : '';
                                                    return (
                                                        <tr key={i} className={`transition ${isEditing ? 'bg-amber-50' : isGrouped ? `hover:brightness-95 border-l-4 ${groupColorClass}` : 'hover:bg-blue-50'}`}>
                                                            {modifyResultColumns.map((key, j) => {
                                                                const hasField = Object.prototype.hasOwnProperty.call(row, key);
                                                                const val = row[key];
                                                                return (
                                                                <td key={j} className="p-3 whitespace-nowrap min-w-[100px]">
                                                                    {!hasField ? (<span className="text-slate-300">–</span>) : isEditing && key !== 'Date' ? (() => {
                                                                        if (['Warehouse', 'From', 'To'].includes(key)) return (<select className="w-full min-w-[140px] p-2 border-2 border-amber-300 rounded-lg font-bold text-[10px] bg-white" value={editValues[key] !== undefined ? editValues[key] : val} onChange={e => handleEditValueChange(key, e.target.value)}><option value="">-- Select --</option>{WAREHOUSES.map(w => <option key={w} value={w}>{w}</option>)}</select>);
                                                                        if (key === 'Seller Category' || key === 'Bill Type' || key === 'BillType') return (<select className="w-full min-w-[110px] p-2 border-2 border-amber-300 rounded-lg font-bold text-[10px] bg-white" value={editValues[key] !== undefined ? editValues[key] : val} onChange={e => handleEditValueChange(key, e.target.value)}><option value="B">B</option><option value="N">N</option></select>);
                                                                        if (key === 'Sales Person') {
                                                                            const selectedPerson = editValues[key] !== undefined ? editValues[key] : val;
                                                                            const salesPersonOptions = [...new Set([selectedPerson, ...SALES_PERSONS].filter(Boolean))];
                                                                            return (<select className="w-full min-w-[150px] p-2 border-2 border-amber-300 rounded-lg font-bold text-[10px] bg-white" value={selectedPerson} onChange={e => handleEditValueChange(key, e.target.value)}><option value="">-- Select --</option>{salesPersonOptions.map(s => <option key={s} value={s}>{s}</option>)}</select>);
                                                                        }
                                                                        if (key === 'Recovered?') return (<select className="w-full min-w-[80px] p-2 border-2 border-amber-300 rounded-lg font-bold text-[10px] bg-white" value={editValues[key] !== undefined ? editValues[key] : val} onChange={e => handleEditValueChange(key, e.target.value)}><option value="No">No</option><option value="Yes">Yes</option></select>);
                                                                        if (key === 'Party Name') return (
                                                                            <div className="relative min-w-[180px]">
                                                                                <input className="w-full p-2 border-2 border-amber-300 rounded-lg font-bold text-[10px] bg-white uppercase" value={editValues[key] !== undefined ? editValues[key] : val} autoComplete="off" onChange={e => { handleEditValueChange(key, e.target.value.toUpperCase()); setShowEditPartyDD(true); }} onFocus={() => setShowEditPartyDD(true)} onBlur={() => setTimeout(() => setShowEditPartyDD(false), 300)} placeholder="Party search..." />
                                                                                {showEditPartyDD && (<div className="absolute left-0 top-full mt-1 w-60 bg-white border-2 border-blue-500 rounded-xl shadow-2xl z-[9999] max-h-44 overflow-y-auto">{parties.filter(p => !(editValues[key]) || p.toString().toLowerCase().includes((editValues[key] || '').toLowerCase())).slice(0, 12).map((p, pi) => (<div key={pi} onMouseDown={(e) => { e.preventDefault(); handleEditValueChange(key, p.toString().toUpperCase()); setShowEditPartyDD(false); }} className="px-3 py-2 cursor-pointer hover:bg-blue-600 hover:text-white border-b font-bold text-[10px] uppercase">{p}</div>))}</div>)}
                                                                            </div>
                                                                        );
                                                                        if (key === 'Mills' || key === 'Mill') return (
                                                                            <div className="relative min-w-[150px]">
                                                                                <input className="w-full p-2 border-2 border-amber-300 rounded-lg font-bold text-[10px] bg-white uppercase" value={editValues[key] !== undefined ? editValues[key] : val} autoComplete="off" onChange={e => { handleEditValueChange(key, e.target.value); setShowEditMillDD(true); }} onFocus={() => setShowEditMillDD(true)} onBlur={() => setTimeout(() => setShowEditMillDD(false), 300)} placeholder="Mill search..." />
                                                                                {showEditMillDD && (<div className="absolute left-0 top-full mt-1 w-56 bg-white border-2 border-blue-500 rounded-xl shadow-2xl z-[9999] max-h-44 overflow-y-auto">{[...new Set(masterItems.map(m => m.mill))].filter(m => !(editValues[key]) || m.toLowerCase().includes((editValues[key] || '').toLowerCase())).slice(0, 12).map((m, mi) => (<div key={mi} onMouseDown={(e) => { e.preventDefault(); handleEditValueChange(key, m); setShowEditMillDD(false); }} className="px-3 py-2 cursor-pointer hover:bg-blue-600 hover:text-white border-b font-bold text-[10px] uppercase">{m}</div>))}</div>)}
                                                                            </div>
                                                                        );
                                                                        if (key === 'Product') return (
                                                                            <div className="relative min-w-[200px]">
                                                                                <input className="w-full p-2 border-2 border-amber-300 rounded-lg font-bold text-[10px] bg-white uppercase" value={editValues[key] !== undefined ? editValues[key] : val} autoComplete="off" onChange={e => { handleEditValueChange(key, e.target.value); setShowEditProductDD(true); }} onFocus={() => setShowEditProductDD(true)} onBlur={() => setTimeout(() => setShowEditProductDD(false), 300)} placeholder="Product search..." />
                                                                                {showEditProductDD && (<div className="absolute left-0 top-full mt-1 w-72 bg-white border-2 border-blue-500 rounded-xl shadow-2xl z-[9999] max-h-44 overflow-y-auto">{masterItems.filter(m => !(editValues[key]) || m.name.toLowerCase().includes((editValues[key] || '').toLowerCase())).slice(0, 12).map((m, mi) => (<div key={mi} onMouseDown={(e) => { e.preventDefault(); handleEditValueChange(key, m.name); const millColKey = row._sheetName.startsWith('SalesLog') ? 'Mills' : 'Mill'; handleEditValueChange(millColKey, m.mill); setShowEditProductDD(false); }} className="px-3 py-2 cursor-pointer hover:bg-blue-600 hover:text-white border-b font-bold text-[10px] uppercase"><p>{m.name}</p><p className="opacity-50 text-[9px] normal-case">{m.mill}</p></div>))}</div>)}
                                                                            </div>
                                                                        );
                                                                        if (isAutoCalcField(key) || key === 'Cost Price' || key === 'Profit') return (<input className="w-full min-w-[90px] p-2 border-2 border-slate-200 rounded-lg font-bold text-[10px] bg-slate-50 text-slate-400 cursor-not-allowed" value={editValues[key] !== undefined ? editValues[key] : val} readOnly title="Auto-calculated" />);
                                                                        return (<input type={['Qty', 'Rate', 'Discount', 'Freight', 'Qty (KG)', 'Price'].includes(key) ? 'number' : 'text'} step={['Qty', 'Rate', 'Discount', 'Freight', 'Qty (KG)', 'Price'].includes(key) ? 'any' : undefined} className="w-full min-w-[80px] p-2 border-2 border-amber-300 rounded-lg font-bold text-[10px] bg-white" value={editValues[key] !== undefined ? editValues[key] : val} onChange={e => handleEditValueChange(key, e.target.value)} />);
                                                                    })() : (<span className="text-slate-700">{val !== undefined && val !== null && val !== "" ? fmtCell(val) : "-"}</span>)}
                                                                </td>
                                                                );
                                                            })}
                                                            <td className="p-3 whitespace-nowrap text-center sticky right-0 bg-white border-l border-slate-100">
                                                                <div className="flex items-center justify-center gap-2">
                                                                    {isEditing ? (
                                                                        <>
                                                                            <button type="button" onClick={saveEdit} disabled={btnLoad.saveEdit} className={`bg-emerald-500 text-white px-3 py-1.5 rounded-full text-[9px] font-black hover:bg-emerald-700 transition disabled:opacity-60 ${btnLoad.saveEdit ? 'btn-spin' : ''}`}>{btnLoad.saveEdit ? '...' : 'Save ✓'}</button>
                                                                            <button type="button" onClick={() => { setEditingRow(null); setEditValues({}); }} className="bg-slate-400 text-white px-3 py-1.5 rounded-full text-[9px] font-black hover:bg-slate-600 transition">Cancel</button>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <button type="button" onClick={() => startEditing(row)} className="bg-amber-500 text-white px-3 py-1.5 rounded-full text-[9px] font-black hover:bg-amber-700 transition">Edit ✏️</button>
                                                                            <button type="button" onClick={() => deleteEntry(row)} className="bg-rose-500 text-white px-3 py-1.5 rounded-full text-[9px] font-black hover:bg-rose-700 transition">Delete 🗑️</button>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── STOCK BOOK ── */}
                    {activeTab === 'report' && (
                        <div className="max-w-7xl mx-auto space-y-6">
                            <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800 text-center">📜 Stock Book</h1>
                            <div className="bg-white p-6 rounded-[2rem] shadow-lg border border-slate-100">
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                    <div className="md:col-span-2 space-y-1"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">From Date</label><input type="date" className="w-full p-3 bg-slate-50 rounded-xl font-bold border" value={repFilters.from} onChange={e => setRepFilters({ ...repFilters, from: e.target.value })} /></div>
                                    <div className="md:col-span-2 space-y-1"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">To Date</label><input type="date" className="w-full p-3 bg-slate-50 rounded-xl font-bold border" value={repFilters.to} onChange={e => setRepFilters({ ...repFilters, to: e.target.value })} /></div>
                                    <div className="md:col-span-2 space-y-1"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">Warehouse</label><select className="w-full p-3 bg-slate-50 rounded-xl font-bold border" value={repFilters.wh} onChange={e => setRepFilters({ ...repFilters, wh: e.target.value })}><option value="All">All</option>{WAREHOUSES.map(wh => <option key={wh} value={wh}>{wh}</option>)}</select></div>
                                    <div className="md:col-span-3 space-y-1 relative">
                                        <label className="text-[10px] font-black text-blue-500 uppercase ml-2 italic">Select Product for Ledger</label>
                                        <input placeholder="Search Item..." className="w-full p-3 bg-blue-50 rounded-xl font-bold border-2 border-blue-100 outline-none focus:border-blue-500 uppercase" value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setShowResults(true); }} />
                                        {showResults && filteredItems.length > 0 && (
                                            <div className="absolute w-full mt-2 bg-white border-2 border-blue-600 rounded-2xl shadow-2xl z-[9999] max-h-60 overflow-y-auto text-[11px]">
                                                {filteredItems.map((item, i) => (<div key={i} onClick={() => { setFormData({ ...formData, mill: item.mill, product: item.name }); setSearchQuery(item.label); setShowResults(false); }} className="p-3 hover:bg-blue-600 hover:text-white cursor-pointer border-b uppercase font-bold">{item.label}</div>))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="md:col-span-3 flex gap-2">
                                        <button onClick={() => fetchTallyReport()} disabled={btnLoad.summary} className={`flex-1 p-3 bg-blue-600 text-white rounded-xl font-black uppercase text-[10px] hover:bg-black transition disabled:opacity-60 ${btnLoad.summary ? 'btn-spin' : ''}`}>{btnLoad.summary ? '...' : 'Summary'}</button>
                                        <button onClick={() => fetchLedger()} disabled={btnLoad.ledger} className={`flex-1 p-3 bg-orange-600 text-white rounded-xl font-black uppercase text-[10px] hover:bg-black transition disabled:opacity-60 ${btnLoad.ledger ? 'btn-spin' : ''}`}>{btnLoad.ledger ? '...' : 'Ledger'}</button>
                                    </div>
                                </div>
                            </div>
                            {reportData.length > 0 && (
                                <div className="bg-white rounded-[2.5rem] border border-slate-200 overflow-hidden shadow-2xl">
                                    <div className="bg-[#1e293b] p-5 px-8 flex justify-between items-center text-white flex-wrap gap-2">
                                        <h3 className="font-black italic tracking-widest uppercase text-sm">Stock Summary <span className="text-blue-400">({reportData.length} products)</span></h3>
                                        <div className="flex gap-2">
                                            <button onClick={downloadStockReportExcel} disabled={btnLoad.dlSummary} className={`bg-emerald-600 text-white px-4 py-1 rounded-full text-[10px] font-black uppercase shadow-lg disabled:opacity-60 ${btnLoad.dlSummary ? 'btn-spin' : ''}`}>{btnLoad.dlSummary ? '...' : 'Download Excel ⬇'}</button>
                                            <button onClick={() => { setReportData([]); tallyReportRequested.current = false; tallyReportQuery.current = null; }} className="bg-rose-500 text-white px-3 py-1 rounded-full text-xs font-bold">Clear ×</button>
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse text-[11px] font-bold uppercase">
                                            <thead className="bg-slate-100 text-slate-500 font-black">
                                                <tr>
                                                    <th className="p-4 border">Mill & Product</th>
                                                    <th className="p-4 border text-center bg-slate-200 text-slate-700">Opening Qty</th>
                                                    <th className="p-4 border text-center bg-emerald-100 text-emerald-700">Inwards (In)</th>
                                                    <th className="p-4 border text-center bg-rose-100 text-rose-700">Outwards (Out)</th>
                                                    <th className="p-4 border text-center bg-blue-100 text-blue-700">Closing Qty</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {reportData.map((row, idx) => (
                                                    <tr key={idx} className="hover:bg-blue-50/50 transition">
                                                        <td className="p-4 border font-bold"><p className="text-[9px] text-slate-400 mb-0.5 leading-none">{row.mill}</p>{row.product}</td>
                                                        <td className="p-4 text-center border text-slate-600">{n2(row.opQty)}</td>
                                                        <td className="p-4 text-center border text-emerald-600">+{n2(row.inQty)}</td>
                                                        <td className="p-4 text-center border text-rose-600">-{n2(row.outQty)}</td>
                                                        <td className="p-4 text-center border text-blue-800 font-black text-sm">{n2(row.clQty)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                            {ledgerData.length > 0 && (
                                <div className="bg-white rounded-[2.5rem] border-2 border-orange-200 overflow-hidden shadow-2xl mt-8">
                                    <div className="bg-orange-600 p-5 px-8 flex justify-between items-center text-white flex-wrap gap-2">
                                        <div>
                                            <h3 className="font-black italic tracking-widest uppercase text-sm">📒 Daily Stock Ledger — Date Wise</h3>
                                            <p className="text-[10px] font-bold opacity-90 mt-1">{formData.mill} — {formData.product}  |  {repFilters.from} to {repFilters.to}  |  WH: {repFilters.wh}</p>
                                        </div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <button onClick={downloadLedgerCSV} className="bg-emerald-700 hover:bg-emerald-900 text-white px-3 py-1.5 rounded-full text-[10px] font-black uppercase shadow-lg">Excel Workbook ⬇</button>
                                            <button onClick={downloadLedgerPDF} disabled={btnLoad.dlLedger} className={`bg-blue-700 hover:bg-blue-900 text-white px-3 py-1.5 rounded-full text-[10px] font-black uppercase shadow-lg disabled:opacity-60 ${btnLoad.dlLedger ? 'btn-spin' : ''}`}>{btnLoad.dlLedger ? '...' : 'PDF 🖨'}</button>
                                            <button onClick={() => setLedgerData([])} className="bg-white/20 hover:bg-white/40 text-white px-3 py-1.5 rounded-full text-[10px] font-black uppercase">Clear ×</button>
                                        </div>
                                    </div>
                                    <div className="p-6 space-y-6">
                                        {Object.keys(groupedLedger).sort().map((dKey, dIdx) => {
                                            const block = groupedLedger[dKey];
                                            return (
                                                <div key={dIdx} className="border-2 border-slate-200 rounded-2xl overflow-hidden shadow">
                                                    <div className="wh-group-header flex items-center justify-between"><span>📅 {block.date}</span><span className="text-[10px] opacity-80">{Object.keys(block.warehouses).length} Warehouse(s)</span></div>
                                                    {Object.keys(block.warehouses).map((wh, wIdx) => {
                                                        const rows = block.warehouses[wh];
                                                        return (
                                                            <div key={wIdx} className="border-t border-slate-200">
                                                                <div className="bg-blue-50 px-5 py-2 border-l-4 border-blue-600"><span className="text-[11px] font-black text-blue-900 uppercase tracking-wider">🏬 {wh}</span></div>
                                                                <table className="w-full text-left border-collapse text-[11px] font-bold uppercase">
                                                                    <thead className="bg-slate-50 text-[9px] font-black uppercase text-slate-500">
                                                                        <tr><th className="p-3 border-b text-center">Opening Qty</th><th className="p-3 border-b text-center bg-emerald-50">Inward (+)</th><th className="p-3 border-b text-center bg-rose-50">Outward (-)</th><th className="p-3 border-b text-center bg-blue-50">Closing Qty</th></tr>
                                                                    </thead>
                                                                    <tbody>
                                                                        {rows.map((r, rIdx) => (<tr key={rIdx} className="hover:bg-orange-50/30 transition"><td className="p-3 text-center text-slate-500">{n2(r.opQty)}</td><td className="p-3 text-center text-emerald-600 bg-emerald-50/30">+{n2(r.inQty)}</td><td className="p-3 text-center text-rose-600 bg-rose-50/30">-{n2(r.outQty)}</td><td className="p-3 text-center text-blue-900 font-black bg-blue-50/40">{n2(r.clQty)}</td></tr>))}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── GLOBAL SEARCH ── */}
                    {activeTab === 'search' && (
                        <div className="max-w-5xl mx-auto space-y-6">
                            <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800">🔍 Search All Logs</h1>
                            <div className="bg-white p-6 rounded-[2rem] shadow-lg border border-slate-100">
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                    <div className="md:col-span-8 space-y-1">
                                        <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Search Party, Product, Mill, Bill No...</label>
                                        <div className="relative">
                                            <input className="w-full p-4 bg-slate-50 rounded-2xl font-bold border-2 border-blue-100 outline-none focus:border-blue-500 text-lg" placeholder="Type anything to search across all logs..." value={globalSearch} autoComplete="off"
                                                onChange={e => { setGlobalSearch(e.target.value); setShowGlobalDD(true); }}
                                                onFocus={() => setShowGlobalDD(true)}
                                                onBlur={() => setTimeout(() => setShowGlobalDD(false), 200)}
                                                onKeyDown={e => { if (e.key === 'Enter') searchAllLogs(globalSearch); }} />
                                            {showGlobalDD && globalSearch.length >= 1 && (
                                                <div className="absolute w-full mt-1 bg-white border-2 border-blue-500 rounded-2xl shadow-2xl z-[9999] max-h-56 overflow-y-auto">
                                                    {parties.filter(p => p.toString().toLowerCase().includes(globalSearch.toLowerCase())).slice(0, 4).map((p, i) => (<div key={'p' + i} onMouseDown={() => { setGlobalSearch(p.toString()); setShowGlobalDD(false); }} className="px-4 py-2.5 cursor-pointer hover:bg-blue-600 hover:text-white border-b border-slate-100 flex items-center gap-3"><span className="text-[9px] font-black px-2 py-0.5 bg-blue-100 text-blue-700 rounded-lg">PARTY</span><span className="font-black text-[11px] uppercase">{p}</span></div>))}
                                                    {masterItems.filter(m => m.label.toLowerCase().includes(globalSearch.toLowerCase())).slice(0, 5).map((m, i) => (<div key={'m' + i} onMouseDown={() => { setGlobalSearch(m.name); setShowGlobalDD(false); }} className="px-4 py-2.5 cursor-pointer hover:bg-blue-600 hover:text-white border-b border-slate-100 flex items-center gap-3"><span className="text-[9px] font-black px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-lg">PRODUCT</span><div><p className="font-black text-[11px] uppercase">{m.name}</p><p className="text-[9px] opacity-60">{m.mill}</p></div></div>))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="md:col-span-4">
                                        <button disabled={globalLoading} onClick={() => {
                                            if (!globalSearch.trim()) return Toast.fire({ icon: 'warning', title: 'Kuch toh likho!' });
                                            searchAllLogs(globalSearch);
                                        }} className={`w-full p-4 bg-blue-600 text-white rounded-2xl font-black uppercase shadow-lg hover:bg-black transition text-sm disabled:opacity-60 ${globalLoading ? 'btn-spin' : ''}`}>
                                            {globalLoading ? 'Searching...' : 'Search 🔍'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                            {globalResults.length > 0 && (
                                <div className="space-y-4">
                                    {['SalesLog', 'PurchaseLog', 'TransferLog'].map(sheet => {
                                        const sheetRows = globalResults.filter(r => r._sheet === sheet);
                                        if (sheetRows.length === 0) return null;
                                        const headers = Array.from(sheetRows.reduce((set, r) => { Object.keys(r).forEach(k => { if (!k.startsWith('_')) set.add(k); }); return set; }, new Set()));
                                        const colors = { SalesLog: 'bg-emerald-600', PurchaseLog: 'bg-blue-600', TransferLog: 'bg-orange-600' };
                                        const labels = { SalesLog: '📤 Sales Log', PurchaseLog: '📥 Purchase Log', TransferLog: '🔄 Transfer Log' };
                                        return (
                                            <div key={sheet} className="bg-white rounded-[2rem] border border-slate-100 overflow-hidden shadow-lg">
                                                <div className={`${colors[sheet]} p-4 px-6 flex flex-wrap justify-between items-center gap-2 text-white`}>
                                                    <h3 className="font-black uppercase tracking-widest text-sm">{labels[sheet]}</h3>
                                                    <button onClick={() => { let csv = headers.join(',') + '\n'; sheetRows.forEach(row => { csv += headers.map(h => { const v = fmtCell(row[h]); return '"' + (v !== undefined && v !== null ? String(v).replace(/"/g, '""') : '') + '"'; }).join(',') + '\n'; }); const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = sheet + '.csv'; a.click(); }} className="px-3 py-1 bg-white/20 hover:bg-white/40 rounded-full text-[9px] font-black uppercase transition">Excel ⬇</button>
                                                </div>
                                                <div className="scroll-top-table">
                                                    <table className="w-full text-left text-[10px] font-bold uppercase">
                                                        <thead className="bg-slate-50 text-slate-400 font-black"><tr>{headers.map(h => <th key={h} className="p-3 whitespace-nowrap">{h}</th>)}</tr></thead>
                                                        <tbody className="divide-y divide-slate-100">{sheetRows.map((row, i) => (<tr key={i} className="hover:bg-blue-50 transition">{headers.map((h, j) => <td key={j} className="p-3 whitespace-nowrap">{row[h] !== undefined && row[h] !== null ? fmtCell(row[h]) : '-'}</td>)}</tr>))}</tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── PRODUCT MASTER CATALOG ── */}
                    {activeTab === 'productmaster' && (
                        <div className="max-w-7xl mx-auto space-y-6">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800 flex items-center gap-3">
                                        <span>📦 Product Master Catalog</span>
                                        <span className="text-xs bg-blue-100 text-blue-700 font-bold px-3 py-1 rounded-full uppercase tracking-normal">Central Master</span>
                                    </h1>
                                    <p className="text-xs font-bold text-slate-500 mt-1">Unified product catalog for WMS, Order Form, and Purchase Form</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={handleInitPm}
                                        disabled={pmLoading}
                                        className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-black text-xs uppercase shadow transition flex items-center gap-2">
                                        ⚡ Upgrade / Sync Master
                                    </button>
                                    <button
                                        onClick={handlePmNew}
                                        className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs uppercase shadow transition flex items-center gap-2">
                                        + Add Product
                                    </button>
                                    <button
                                        onClick={() => refreshData()}
                                        className="p-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl transition font-bold text-xs"
                                        title="Refresh Catalog">
                                        🔄
                                    </button>
                                </div>
                            </div>

                            {/* KPI Summary Cards */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                    <div className="text-[10px] font-black text-slate-400 uppercase">Total Products</div>
                                    <div className="text-2xl font-black text-slate-800 mt-1">{masterItems.length}</div>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                    <div className="text-[10px] font-black text-slate-400 uppercase">Brands / Mills</div>
                                    <div className="text-2xl font-black text-blue-600 mt-1">{pmUniqueMills.length}</div>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                    <div className="text-[10px] font-black text-slate-400 uppercase">Packing Defined (Ream/Box)</div>
                                    <div className="text-2xl font-black text-emerald-600 mt-1">
                                        {masterItems.filter(i => Number(i.reamPerBox) > 0).length}
                                    </div>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                    <div className="text-[10px] font-black text-slate-400 uppercase">Weights Defined (Kg/Ream)</div>
                                    <div className="text-2xl font-black text-indigo-600 mt-1">
                                        {masterItems.filter(i => Number(i.kgPerReam) > 0).length}
                                    </div>
                                </div>
                            </div>

                            {/* Filter Bar */}
                            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row items-center gap-4">
                                <div className="flex-1 w-full relative">
                                    <span className="absolute left-3 top-3.5 text-slate-400">🔍</span>
                                    <input
                                        type="text"
                                        className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none"
                                        placeholder="Search by Product Name, WMS Brand, or Supplier Legal Name..."
                                        value={pmSearch}
                                        onChange={e => setPmSearch(e.target.value)}
                                    />
                                </div>
                                <div className="w-full md:w-64">
                                    <select
                                        className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none"
                                        value={pmFilterMill}
                                        onChange={e => setPmFilterMill(e.target.value)}>
                                        <option value="All">All Brands / Mills ({pmUniqueMills.length})</option>
                                        {pmUniqueMills.map(m => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="text-xs font-bold text-slate-500 whitespace-nowrap">
                                    Showing <span className="text-blue-600 font-black">{pmFilteredItems.length}</span> of {masterItems.length}
                                </div>
                            </div>

                            {/* Product Catalog Table */}
                            <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-900 text-white text-[10px] font-black uppercase tracking-wider">
                                                <th className="p-3.5 pl-6">#</th>
                                                <th className="p-3.5">WMS Brand (Mill)</th>
                                                <th className="p-3.5">Product Name</th>
                                                <th className="p-3.5">Base Unit</th>
                                                <th className="p-3.5">Supplier Legal Name (Purchase Form)</th>
                                                <th className="p-3.5 text-center">Packing (Ream/Box)</th>
                                                <th className="p-3.5 text-center">Weight (Kg/Ream)</th>
                                                <th className="p-3.5 text-center">Status</th>
                                                <th className="p-3.5 pr-6 text-center">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-xs">
                                            {pmFilteredItems.length === 0 ? (
                                                <tr>
                                                    <td colSpan="9" className="p-8 text-center text-slate-400 font-bold">
                                                        No products found matching your search.
                                                    </td>
                                                </tr>
                                            ) : (
                                                pmFilteredItems.map((item, idx) => (
                                                    <tr key={idx} className="hover:bg-blue-50/50 transition font-medium">
                                                        <td className="p-3.5 pl-6 text-slate-400 font-bold">{idx + 1}</td>
                                                        <td className="p-3.5 font-black text-blue-700">
                                                            <span className="bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                                                                {item.mill || '-'}
                                                            </span>
                                                        </td>
                                                        <td className="p-3.5 font-bold text-slate-800">{item.name}</td>
                                                        <td className="p-3.5 text-slate-600 font-semibold">{item.baseUnit || 'Ream'}</td>
                                                        <td className="p-3.5">
                                                            {item.supplier ? (
                                                                <span className="text-slate-800 font-bold flex items-center gap-1.5">
                                                                    🏢 {item.supplier}
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400 italic text-[11px]">Same as brand</span>
                                                            )}
                                                        </td>
                                                        <td className="p-3.5 text-center font-black text-slate-700">
                                                            <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-md">
                                                                {item.reamPerBox || 5}
                                                            </span>
                                                        </td>
                                                        <td className="p-3.5 text-center font-black text-slate-700">
                                                            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                                                                {item.kgPerReam ? `${item.kgPerReam} kg` : '-'}
                                                            </span>
                                                        </td>
                                                        <td className="p-3.5 text-center">
                                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                                                item.status === 'Inactive'
                                                                    ? 'bg-slate-100 text-slate-500'
                                                                    : 'bg-emerald-100 text-emerald-700'
                                                            }`}>
                                                                {item.status || 'Active'}
                                                            </span>
                                                        </td>
                                                        <td className="p-3.5 pr-6 text-center">
                                                            <button
                                                                onClick={() => handlePmEdit(item)}
                                                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-black text-[11px] shadow transition">
                                                                Edit ✏️
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Edit / Add Modal */}
                            {pmEditingItem !== null && (
                                <div className="fixed inset-0 z-[200] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                                    <div className="bg-white w-full max-w-xl rounded-[2rem] shadow-2xl border border-slate-100 overflow-hidden animate-scale-up">
                                        <div className="bg-slate-900 text-white p-5 px-6 flex justify-between items-center">
                                            <h3 className="font-black text-base uppercase tracking-wider flex items-center gap-2">
                                                {pmEditingItem.name ? '✏️ Edit Product' : '➕ Add New Product'}
                                            </h3>
                                            <button onClick={handlePmCancel} className="text-slate-400 hover:text-white font-black text-xl">✕</button>
                                        </div>
                                        <div className="p-6 space-y-4">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">WMS Brand (Mill) *</label>
                                                    <input
                                                        type="text"
                                                        list="pm-mill-options"
                                                        className="w-full mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold uppercase text-xs focus:border-blue-500 outline-none"
                                                        placeholder="e.g. Double A, BILT, Satia"
                                                        value={pmForm.mill}
                                                        onChange={e => setPmForm({ ...pmForm, mill: e.target.value })}
                                                    />
                                                    <datalist id="pm-mill-options">
                                                        {pmUniqueMills.map(m => <option key={m} value={m} />)}
                                                    </datalist>
                                                </div>
                                                <div>
                                                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Base Unit</label>
                                                    <select
                                                        className="w-full mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none"
                                                        value={pmForm.baseUnit}
                                                        onChange={e => setPmForm({ ...pmForm, baseUnit: e.target.value })}>
                                                        <option value="Ream">Ream</option>
                                                        <option value="Pkt">Pkt</option>
                                                        <option value="Box">Box</option>
                                                        <option value="Sheet">Sheet</option>
                                                        <option value="Kg">Kg</option>
                                                        <option value="Bundle">Bundle</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <div>
                                                <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Product Name *</label>
                                                <input
                                                    type="text"
                                                    className="w-full mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold uppercase text-xs focus:border-blue-500 outline-none"
                                                    placeholder="e.g. DOUBLE A A4 70 GSM"
                                                    value={pmForm.name}
                                                    onChange={e => setPmForm({ ...pmForm, name: e.target.value })}
                                                />
                                            </div>

                                            <div>
                                                <label className="text-[10px] font-black text-slate-500 uppercase ml-1">
                                                    Supplier Legal Name (Purchase Form)
                                                </label>
                                                <input
                                                    type="text"
                                                    list="pm-supplier-options"
                                                    className="w-full mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none"
                                                    placeholder="e.g. Double A Public Company Limited, Khanna Paper Mills LTD"
                                                    value={pmForm.supplier}
                                                    onChange={e => setPmForm({ ...pmForm, supplier: e.target.value })}
                                                />
                                                <datalist id="pm-supplier-options">
                                                    <option value="Double A Public Company Limited" />
                                                    <option value="Ballarpur Industries Ltd" />
                                                    <option value="Khanna Paper Mills LTD" />
                                                    <option value="Satia Industries Limited" />
                                                    <option value="N R Agarwal Industries Limited" />
                                                    <option value="Ruchira Papers Limited" />
                                                    <option value="Seth Faqir Chand Karwa & Co. (LDH)" />
                                                    <option value="Seth Faqir Chand Karwa & Co. (CHD)" />
                                                    <option value="Sachin Sales Corporation" />
                                                    <option value="Param Shubham Vanijya Limited" />
                                                    <option value="Vikel Business Corporation" />
                                                    <option value="Andhra Paper Limited" />
                                                    <option value="S K Enterprises" />
                                                    <option value="Document Corner" />
                                                </datalist>
                                                <span className="text-[10px] text-slate-400 mt-0.5 block">Purchase form PO me standard supplier name yahi se match hoga.</span>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                <div>
                                                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Ream Per Box</label>
                                                    <input
                                                        type="number"
                                                        className="w-full mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none"
                                                        placeholder="e.g. 5, 10"
                                                        value={pmForm.reamPerBox}
                                                        onChange={e => setPmForm({ ...pmForm, reamPerBox: e.target.value })}
                                                    />
                                                    <span className="text-[10px] text-slate-400 mt-0.5 block">Order Form packing ratio</span>
                                                </div>
                                                <div>
                                                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Weight (Kg/Ream)</label>
                                                    <input
                                                        type="number"
                                                        step="0.001"
                                                        className="w-full mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none"
                                                        placeholder="e.g. 2.34"
                                                        value={pmForm.kgPerReam}
                                                        onChange={e => setPmForm({ ...pmForm, kgPerReam: e.target.value })}
                                                    />
                                                    <span className="text-[10px] text-slate-400 mt-0.5 block">By Truck sync & Kg weight</span>
                                                </div>
                                                <div>
                                                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Status</label>
                                                    <select
                                                        className="w-full mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none"
                                                        value={pmForm.status}
                                                        onChange={e => setPmForm({ ...pmForm, status: e.target.value })}>
                                                        <option value="Active">Active</option>
                                                        <option value="Inactive">Inactive</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                                                <button
                                                    type="button"
                                                    onClick={handlePmCancel}
                                                    className="px-5 py-2.5 border border-slate-300 text-slate-600 rounded-xl font-black text-xs uppercase hover:bg-slate-50 transition">
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={pmLoading}
                                                    onClick={handlePmSave}
                                                    className={`px-6 py-2.5 bg-blue-600 text-white rounded-xl font-black text-xs uppercase shadow-lg hover:bg-blue-700 transition ${pmLoading ? 'btn-spin' : ''}`}>
                                                    {pmLoading ? 'Saving...' : 'Save Product 💾'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── PARTY REPORT ── */}
                    {activeTab === 'partyreport' && (
                        <div className="max-w-5xl mx-auto space-y-6">
                            <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800">👤 Party-wise Sales Report</h1>
                            <div className="bg-white p-6 rounded-[2rem] shadow-lg border border-slate-100">
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                    <div className="md:col-span-3 space-y-1"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">From Date</label><input type="date" className="w-full p-3 bg-slate-50 rounded-xl font-bold border" value={partyRepFilters.from} onChange={e => setPartyRepFilters({ ...partyRepFilters, from: e.target.value })} /></div>
                                    <div className="md:col-span-3 space-y-1"><label className="text-[10px] font-black text-slate-400 uppercase ml-2">To Date</label><input type="date" className="w-full p-3 bg-slate-50 rounded-xl font-bold border" value={partyRepFilters.to} onChange={e => setPartyRepFilters({ ...partyRepFilters, to: e.target.value })} /></div>
                                    <div className="md:col-span-3 space-y-1">
                                        <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Party Name (optional)</label>
                                        <div className="relative">
                                            <input className="w-full p-3 bg-slate-50 rounded-xl font-bold border uppercase outline-none focus:border-blue-500" placeholder="All parties..." value={partyRepFilters.party}
                                                onChange={e => { setPartyRepFilters({ ...partyRepFilters, party: e.target.value.toUpperCase() }); setShowPartyRepDD(true); }}
                                                onFocus={() => setShowPartyRepDD(true)} onBlur={() => setTimeout(() => setShowPartyRepDD(false), 200)} />
                                            {showPartyRepDD && parties.length > 0 && (
                                                <div className="absolute w-full mt-1 bg-white border-2 border-blue-500 rounded-xl shadow-2xl z-[9999] max-h-48 overflow-y-auto">
                                                    {parties.filter(p => p.toString().toLowerCase().includes(partyRepFilters.party.toLowerCase())).slice(0, 12).map((p, i) => (<div key={i} onMouseDown={() => { setPartyRepFilters({ ...partyRepFilters, party: p.toString().toUpperCase() }); setShowPartyRepDD(false); }} className="px-4 py-2.5 cursor-pointer hover:bg-blue-600 hover:text-white border-b font-black text-[11px] uppercase">{p}</div>))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="md:col-span-3">
                                        <button disabled={partyRepLoading} onClick={() => loadPartyReport()} className={`w-full p-3 bg-blue-600 text-white rounded-xl font-black uppercase shadow-lg text-sm ${partyRepLoading ? 'btn-spin' : ''}`}>
                                            {partyRepLoading ? 'Loading...' : 'Load Report 📊'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                            {partyReport.length > 0 && (
                                <div className="bg-white rounded-[2rem] border border-slate-100 overflow-hidden shadow-xl">
                                    <div className="bg-slate-900 p-4 px-8 flex justify-between items-center flex-wrap gap-2">
                                        <h3 className="text-white font-black italic tracking-widest uppercase text-sm">Party Report <span className="text-blue-400">({partyReport.length} parties)</span></h3>
                                        <button onClick={downloadPartyReportExcel} className="bg-emerald-600 hover:bg-emerald-800 text-white px-4 py-1.5 rounded-full text-[10px] font-black uppercase shadow-lg transition">Download Excel ⬇</button>
                                    </div>
                                    <div className="scroll-top-table">
                                        <table className="w-full text-left text-[11px] font-bold uppercase border-collapse">
                                            <thead className="bg-slate-50 text-slate-400 text-[9px] font-black">
                                                <tr><th className="p-4">#</th><th>Party Name</th><th className="text-center">Bills</th><th className="text-center">Total Qty</th><th className="text-right">Total Amount</th><th className="text-right">Total Profit</th></tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {partyReport.map((p, i) => (
                                                    <tr key={i} className="hover:bg-blue-50/40 transition">
                                                        <td className="p-4 text-slate-400 font-black">{i + 1}</td>
                                                        <td className="p-4 font-black text-slate-800">{p.party}</td>
                                                        <td className="p-4 text-center">{p.bills}</td>
                                                        <td className="p-4 text-center text-blue-600">{n2(p.totalQty)}</td>
                                                        <td className="p-4 text-right">₹{n2(p.totalAmt, true)}</td>
                                                        <td className={`p-4 text-right ${p.totalProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>₹{n2(p.totalProfit, true)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'salesreport' && (
                        <div className="w-full space-y-4">
                            <div className="flex flex-wrap justify-between items-end gap-3">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.25em] text-blue-600">Satija Paper</p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h1 className="text-3xl font-black tracking-tight text-slate-900">Gross Profit Dashboard</h1>
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${isPurchaseDateView ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'}`}>
                                            Date Basis: {isPurchaseDateView ? 'Purchase Date' : 'Sale Date'}
                                        </span>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button onClick={downloadSalesReportExcel} disabled={salesReportStatus !== 'loaded' || !salesReportTableRows.length} className="px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-black uppercase text-xs hover:bg-emerald-700 disabled:opacity-50">
                                        Download Excel ⬇
                                    </button>
                                    <button onClick={() => loadSalesReport(false)} disabled={salesReportStatus === 'loading'} className={`px-5 py-2.5 bg-slate-900 text-white rounded-xl font-black uppercase text-xs hover:bg-blue-700 disabled:opacity-60 ${salesReportStatus === 'loading' ? 'btn-spin' : ''}`}>
                                        {salesReportStatus === 'loading' ? 'Loading...' : 'Refresh'}
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                <label className="space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Sales Source</span>
                                    <select value={salesReportSource} onChange={e => {
                                        const source = e.target.value;
                                        setSalesReportSource(source);
                                        setSalesReportView(source === 'By Truck' ? 'po' : 'party');
                                        setSalesReportSearch('');
                                    }} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm">
                                        <option value="All">All Sales Logs</option>
                                        <option value="Khera Kalan">Khera Kalan</option>
                                        <option value="Mukherjee Nagar">Mukherjee Nagar</option>
                                        <option value="By Truck">By Truck</option>
                                    </select>
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Month &amp; Year ({isPurchaseDateView ? 'Purchase' : 'Sale'})</span>
                                    <select value={salesReportMonth} onChange={e => {
                                        setSalesReportMonth(e.target.value);
                                        setSalesReportDate('');
                                    }} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm">
                                        <option value="all">All Months</option>
                                        {salesReportMonths.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                                    </select>
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Date ({isPurchaseDateView ? 'Purchase' : 'Sale'})</span>
                                    <input type="date" value={salesReportDate} onChange={e => {
                                        setSalesReportDate(e.target.value);
                                        setSalesReportSearch('');
                                        if (e.target.value) setSalesReportMonth('all');
                                    }} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm" />
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                        Search {salesReportView === 'po' ? 'PO No / Inv No / Truck #' : salesReportView === 'party' ? 'Party' : salesReportView === 'sales' ? 'Sales Person' : salesReportView === 'mills' ? 'Mill' : salesReportView === 'product' ? 'Product' : 'Warehouse'}
                                    </span>
                                    <input list="sales-report-suggestions" value={salesReportSearch} onChange={e => setSalesReportSearch(e.target.value)} placeholder="Type to filter..." className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm" />
                                    <datalist id="sales-report-suggestions">
                                        {salesReportSuggestions.map(name => <option key={name} value={name} />)}
                                    </datalist>
                                </label>
                            </div>

                            {salesReportStatus === 'loading' && (
                                <div className="bg-white rounded-2xl p-8 text-center text-slate-500 font-bold">Loading SalesLog records...</div>
                            )}
                            {salesReportStatus === 'error' && (
                                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 text-rose-700 font-bold">{salesReportError}</div>
                            )}
                            {salesReportStatus === 'loaded' && (
                                <>
                                    {salesReportSource === 'By Truck' && salesReportData.length > 0 && !salesReportData.some(row =>
                                        Object.keys(row).some(key => ['pono', 'ponumber', 'purchaseorderno'].includes(reportHeaderKey(key)))
                                    ) && (
                                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-800 text-sm font-bold">
                                            PO No column was not returned by the SalesLog API. Confirm the header in column R of SalesLog_By Truck.
                                        </div>
                                    )}
                                    {salesReportSource === 'By Truck' && pendingTruckPOs.length > 0 && (
                                        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 text-blue-900 text-xs flex flex-wrap items-center gap-2">
                                            <span className="font-black uppercase tracking-wider text-[10px] text-blue-700">Purchased / Unsold By Truck (in Stock, no SalesLog entry yet):</span>
                                            {pendingTruckPOs.map(p => (
                                                <span key={p.poNo} className="px-2 py-0.5 rounded-md bg-white border border-blue-200 font-bold">
                                                    {p.poNo} <span className="text-slate-400 font-semibold">({p.date} • Qty {n2(p.qty)})</span>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap gap-2">
                                        {[
                                            { id: 'party', label: '🏪 Party-Wise' },
                                            { id: 'sales', label: '👤 Sales Person-Wise' },
                                            { id: 'mills', label: '🏭 Mills-Wise' },
                                            { id: 'product', label: '📦 Product-Wise' },
                                            ...(salesReportSource === 'All' ? [{ id: 'warehouse', label: '🏢 Warehouse-Wise' }] : []),
                                            ...(salesReportSource === 'By Truck' ? [{ id: 'po', label: '🚚 By Truck PO-Wise' }] : [])
                                        ].map(item => (
                                            <button key={item.id} onClick={() => {
                                                setSalesReportView(item.id);
                                                setSalesReportSearch('');
                                                setExpandedSalesReportRows({});
                                                setExpandedCogsRows({});
                                                setExpandedRevenueRows({});
                                                setSalesReportSort({ key: 'totalGP', direction: -1 });
                                            }} className={`px-4 py-2 rounded-xl text-xs font-black transition ${salesReportView === item.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'bg-white text-slate-600 border border-slate-200 hover:bg-blue-50'}`}>
                                                {item.label}
                                            </button>
                                        ))}
                                    </div>

                                    <div className={`grid grid-cols-1 gap-3 ${salesReportView === 'po' ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
                                        {[
                                            { label: 'Total Revenue', value: `₹${n2(salesReportSummary.totals.revenue, true)}`, color: 'text-blue-700', icon: '💰' },
                                            { label: 'Total Gross Profit', value: `₹${n2(salesReportSummary.totals.totalGP, true)}`, color: 'text-emerald-700', icon: '📈' },
                                            { label: 'Total COGS', value: `₹${n2(salesReportSummary.totals.cogs, true)}`, color: 'text-amber-700', icon: '📉' },
                                            ...(salesReportView === 'po' ? [{ label: 'Unique PO Numbers', value: n2(salesReportSummary.uniquePOs), color: 'text-violet-700', icon: '🚚' }] : [])
                                        ].map(card => (
                                            <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3 shadow-sm">
                                                <span className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-xl">{card.icon}</span>
                                                <div className="min-w-0">
                                                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">{card.label}</p>
                                                    <p className={`text-sm md:text-base xl:text-lg font-black ${card.color}`}>{card.value}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-lg">
                                        <div className="bg-[#07172e] text-white p-4 flex flex-wrap justify-between items-center gap-2">
                                            <h2 className="font-black uppercase tracking-wider text-sm">
                                                {salesReportView === 'po' ? 'By Truck PO-Wise Report' : `${salesReportView === 'party' ? 'Party' : salesReportView === 'sales' ? 'Sales Person' : salesReportView === 'mills' ? 'Mills' : salesReportView === 'product' ? 'Product' : 'Warehouse'}-Wise Report`}
                                                <span className="ml-2 text-blue-300 font-bold normal-case">({salesReportTableRows.length} entries)</span>
                                            </h2>
                                            <span className="text-[10px] text-slate-300">
                                                {salesReportView !== 'po' ? 'Click any row to open details • ' : ''}Click COGS / Revenue to expand • Click heading to sort
                                            </span>
                                        </div>
                                        <div className="scroll-top-table">
                                            <table className="w-full text-left text-xs">
                                                <thead className="bg-slate-100 text-slate-700">
                                                    <tr>
                                                        {[
                                                            { key: 'dateKey', label: salesReportView === 'po' ? 'Date (PO)' : `Date / Period (${isPurchaseDateView ? 'PO' : 'Sale'})`, numeric: false },
                                                            { key: 'name', label: salesReportView === 'po' ? 'PO No / Inv No.' : salesReportView === 'party' ? 'Party' : salesReportView === 'sales' ? 'Sales Person' : salesReportView === 'mills' ? 'Mill' : salesReportView === 'product' ? 'Product' : 'Warehouse', numeric: false },
                                                            ...(salesReportView === 'po' ? [
                                                                { key: 'truckSerial', label: 'Truck No.', numeric: true },
                                                                { key: 'partyNames', label: 'Party Name', numeric: false },
                                                                { key: 'items', label: 'Item', numeric: false },
                                                                { key: 'itemQtys', label: 'Qty', numeric: false },
                                                                { key: 'itemRates', label: 'Sale Price (₹/unit)', numeric: false },
                                                                { key: 'itemBuyPrices', label: 'Buy Price (₹/unit)', numeric: false }
                                                            ] : []),
                                                            ...(salesReportView === 'product' ? [
                                                                { key: 'totalQty', label: 'Qty', numeric: true },
                                                                { key: 'salePrice', label: 'Avg Sale Price (₹/unit)', numeric: true },
                                                                { key: 'buyPrice', label: 'Avg Buy Price (₹/unit)', numeric: true }
                                                            ] : []),
                                                            { key: 'cogs', label: 'COGS (₹)', numeric: true },
                                                            { key: 'revenue', label: 'Revenue (₹)', numeric: true },
                                                            { key: 'pctRevenue', label: '% Revenue', numeric: true },
                                                            { key: 'totalGP', label: 'Total GP (₹)', numeric: true },
                                                            { key: 'pctGP', label: '% GP', numeric: true },
                                                            { key: 'verified', label: 'Verify', numeric: false }
                                                        ].map(column => (
                                                            <th key={column.key} onClick={() => setSalesReportSort(current => ({
                                                                key: column.key,
                                                                direction: current.key === column.key ? current.direction * -1 : (column.numeric ? -1 : 1)
                                                            }))} className={`p-2.5 whitespace-nowrap cursor-pointer hover:bg-blue-100 ${column.key === 'verified' ? 'text-center' : column.numeric ? 'text-right' : 'text-left'}`}>
                                                                {column.label}{salesReportSort.key === column.key ? (salesReportSort.direction === 1 ? ' ▲' : ' ▼') : ''}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {salesReportTableRows.length ? salesReportTableRows.flatMap((row, index) => {
                                                        const verifiedRowCls = row.verified ? 'bg-emerald-100/80 hover:bg-emerald-100' : '';
                                                        const totalRev = salesReportSummary.totals.revenue;
                                                        if (salesReportView === 'po') {
                                                            const detailRows = row.partyItems.length ? row.partyItems : [null];
                                                            return detailRows.map((item, itemIndex) => {
                                                                const isFirstRow = itemIndex === 0;
                                                                const isFirstPartyRow = item && (itemIndex === 0 || row.partyItems[itemIndex - 1].party !== item.party);
                                                                let partyRowSpan = 1;
                                                                if (isFirstPartyRow) {
                                                                    while (itemIndex + partyRowSpan < row.partyItems.length &&
                                                                        row.partyItems[itemIndex + partyRowSpan].party === item.party) partyRowSpan++;
                                                                }
                                                                const itemRev = item ? (item.revenue || 0) : row.revenue;
                                                                const itemPctRev = totalRev ? (itemRev / totalRev * 100) : 0;
                                                                return (
                                                                    <tr key={`${row.dateKey}-${row.name}-${index}-${itemIndex}`} className={verifiedRowCls || 'hover:bg-blue-50'}>
                                                                        {isFirstRow && <td rowSpan={detailRows.length} className="p-2.5 text-slate-600 font-semibold whitespace-nowrap">{row.dateDisplay}</td>}
                                                                        {isFirstRow && (
                                                                            <td rowSpan={detailRows.length} className="p-2.5 font-bold text-slate-800 whitespace-nowrap">
                                                                                <div>{row.name}</div>
                                                                                {row.billNos && (
                                                                                    <div className="text-[11px] font-semibold text-blue-700 mt-0.5 whitespace-normal max-w-[200px]">
                                                                                        Inv: {row.billNos}
                                                                                    </div>
                                                                                )}
                                                                                {detailRows.length > 1 && (
                                                                                    <div className="text-[10px] font-semibold text-slate-400 mt-0.5">Total Rev: ₹{n2(row.revenue, true)}</div>
                                                                                )}
                                                                            </td>
                                                                        )}
                                                                        {isFirstRow && (
                                                                            <td rowSpan={detailRows.length} className="p-2.5 text-right whitespace-nowrap">
                                                                                {row.truckSerial ? (
                                                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 font-black">
                                                                                        <span>#{row.truckSerial}</span>
                                                                                        <span className="text-[10px] font-semibold text-indigo-400">/{row.truckMonthTotal}</span>
                                                                                    </span>
                                                                                ) : '-'}
                                                                            </td>
                                                                        )}
                                                                        {item ? (isFirstPartyRow && <td rowSpan={partyRowSpan} className="p-2.5 font-semibold">{item.party}</td>) : <td className="p-2.5 font-semibold">-</td>}
                                                                        <td className="p-2.5">{item ? item.item : '-'}</td>
                                                                        <td className="p-2.5 text-right">{item ? n2(item.qty) : '-'}</td>
                                                                        <td className="p-2.5 text-right whitespace-nowrap">{item && item.rate !== null ? `₹${n2(item.rate, true)}` : '-'}</td>
                                                                        <td className="p-2.5 text-right whitespace-nowrap">{item && item.buyPrice !== null ? `₹${n2(item.buyPrice, true)}` : '-'}</td>
                                                                        {isFirstRow && renderCogsCell(row, detailRows.length)}
                                                                        <td className="p-2.5 text-right whitespace-nowrap font-semibold text-slate-800">₹{n2(itemRev, true)}</td>
                                                                        <td className="p-2.5 text-right text-slate-600">{itemPctRev.toFixed(2)}%</td>
                                                                        {isFirstRow && <td rowSpan={detailRows.length} className="p-2.5 text-right font-black text-emerald-700 whitespace-nowrap">₹{n2(row.totalGP, true)}</td>}
                                                                        {isFirstRow && <td rowSpan={detailRows.length} className="p-2.5 text-right"><span className={`px-2 py-1 rounded-full font-bold ${row.pctGP < 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{row.pctGP.toFixed(2)}%</span></td>}
                                                                        {isFirstRow && renderVerifyCell(row, detailRows.length)}
                                                                    </tr>
                                                                );
                                                            });
                                                        }
                                                        const isExpanded = !!expandedSalesReportRows[row.rowKey];
                                                        const colCount = salesReportView === 'product' ? 11 : 8;
                                                        const showSalesPersonCol = salesReportView !== 'sales';
                                                        const groupBySalesPerson = salesReportView === 'mills' || salesReportView === 'product' || salesReportView === 'warehouse';
                                                        const showPartyCol = salesReportView !== 'party';
                                                        const showMillCol = salesReportView !== 'mills';
                                                        const showItemCol = salesReportView !== 'product';
                                                        const showWarehouseCol = salesReportView !== 'warehouse';
                                                        const nestedColCount = 8 + (showSalesPersonCol ? 1 : 0) + (showPartyCol ? 1 : 0) + (showMillCol ? 1 : 0) + (showItemCol ? 1 : 0) + (showWarehouseCol ? 1 : 0);
                                                        const out = [
                                                            <tr key={`${row.rowKey}-${index}`} onClick={() => setExpandedSalesReportRows(prev => ({ ...prev, [row.rowKey]: !prev[row.rowKey] }))} className={`cursor-pointer transition ${verifiedRowCls || (isExpanded ? 'bg-blue-50/80' : 'hover:bg-blue-50')}`}>
                                                                <td className="p-2.5 text-slate-600 font-semibold whitespace-nowrap">{row.dateDisplay}</td>
                                                                <td className="p-2.5 font-bold text-slate-800">
                                                                    <span className="inline-flex items-center gap-2">
                                                                        <span className="text-[10px] text-blue-600">{isExpanded ? '▼' : '▶'}</span>
                                                                        <span>{row.name}</span>
                                                                        {row.transactions.length > 0 && (
                                                                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">{row.transactions.length} txns</span>
                                                                        )}
                                                                    </span>
                                                                </td>
                                                                {salesReportView === 'product' && <>
                                                                    <td className="p-2.5 text-right font-semibold">{n2(row.totalQty)}</td>
                                                                    <td className="p-2.5 text-right whitespace-nowrap">{row.salePrice === null ? '-' : `₹${n2(row.salePrice, true)}`}</td>
                                                                    <td className="p-2.5 text-right whitespace-nowrap">{row.buyPrice === null ? '-' : `₹${n2(row.buyPrice, true)}`}</td>
                                                                </>}
                                                                {renderCogsCell(row, 1)}
                                                                {renderRevenueCell(row)}
                                                                <td className="p-2.5 text-right">{row.pctRevenue.toFixed(2)}%</td>
                                                                <td className="p-2.5 text-right font-black text-emerald-700 whitespace-nowrap">₹{n2(row.totalGP, true)}</td>
                                                                <td className="p-2.5 text-right"><span className={`px-2 py-1 rounded-full font-bold ${row.pctGP < 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{row.pctGP.toFixed(2)}%</span></td>
                                                                {renderVerifyCell(row, 1)}
                                                            </tr>
                                                        ];
                                                        if (isExpanded) {
                                                            out.push(
                                                                <tr key={`${row.rowKey}-${index}-details`} className="bg-slate-50/90">
                                                                    <td colSpan={colCount} className="p-3 md:p-4 border-t border-b border-blue-200">
                                                                        <div className="bg-white rounded-xl border border-blue-100 overflow-x-auto shadow-inner">
                                                                            <div className="px-3 py-2 bg-blue-50/70 border-b border-blue-100 flex flex-wrap justify-between items-center gap-2 text-[11px] font-black uppercase tracking-wider text-blue-900">
                                                                                <span>Details Description with Transaction — {row.name} ({row.transactions.length})</span>
                                                                                {groupBySalesPerson && <span className="text-[10px] text-blue-600 normal-case font-bold">Grouped by Sales Person</span>}
                                                                            </div>
                                                                            <table className="w-full text-left text-xs">
                                                                                <thead className="bg-blue-50 text-slate-700 font-black">
                                                                                    <tr>
                                                                                        {showSalesPersonCol && <th className="p-2 whitespace-nowrap">Sales Person</th>}
                                                                                        <th className="p-2 whitespace-nowrap">Date</th>
                                                                                        <th className="p-2 whitespace-nowrap">Inv / Bill No.</th>
                                                                                        {showPartyCol && <th className="p-2 whitespace-nowrap">Party Name</th>}
                                                                                        {showMillCol && <th className="p-2 whitespace-nowrap">Mill</th>}
                                                                                        {showItemCol && <th className="p-2 whitespace-nowrap">Item / Description</th>}
                                                                                        {showWarehouseCol && <th className="p-2 whitespace-nowrap">Warehouse</th>}
                                                                                        <th className="p-2 text-right whitespace-nowrap">Qty</th>
                                                                                        <th className="p-2 text-right whitespace-nowrap">Sale Price (₹/unit)</th>
                                                                                        <th className="p-2 text-right whitespace-nowrap">Buy Price (₹/unit)</th>
                                                                                        <th className="p-2 text-right whitespace-nowrap">COGS (₹)</th>
                                                                                        <th className="p-2 text-right whitespace-nowrap">Revenue (₹)</th>
                                                                                        <th className="p-2 text-right whitespace-nowrap">GP (₹)</th>
                                                                                    </tr>
                                                                                </thead>
                                                                                <tbody className="divide-y divide-slate-100">
                                                                                    {row.transactions.length ? row.transactions.map((tx, txIdx) => {
                                                                                        const isFirstSpRow = groupBySalesPerson && (txIdx === 0 || row.transactions[txIdx - 1].salesPerson !== tx.salesPerson);
                                                                                        let spRowSpan = 1;
                                                                                        if (isFirstSpRow) {
                                                                                            while (txIdx + spRowSpan < row.transactions.length &&
                                                                                                row.transactions[txIdx + spRowSpan].salesPerson === tx.salesPerson) spRowSpan++;
                                                                                        }
                                                                                        return (
                                                                                            <tr key={txIdx} className="hover:bg-blue-50/50">
                                                                                                {showSalesPersonCol && (!groupBySalesPerson || isFirstSpRow) && (
                                                                                                    <td rowSpan={groupBySalesPerson ? spRowSpan : 1} className={`p-2 whitespace-nowrap ${groupBySalesPerson ? 'font-bold text-slate-900 bg-slate-50/60 align-top border-r border-slate-100' : 'font-semibold text-slate-700'}`}>
                                                                                                        {tx.salesPerson}
                                                                                                    </td>
                                                                                                )}
                                                                                                <td className="p-2 whitespace-nowrap text-slate-600">{tx.dateDisplay}</td>
                                                                                                <td className="p-2 whitespace-nowrap font-semibold text-blue-700">{tx.billNo || tx.poNo || '-'}</td>
                                                                                                {showPartyCol && <td className="p-2 font-semibold text-slate-800">{tx.party}</td>}
                                                                                                {showMillCol && <td className="p-2 text-slate-600 whitespace-nowrap">{tx.mill}</td>}
                                                                                                {showItemCol && <td className="p-2 text-slate-700">{tx.item}</td>}
                                                                                                {showWarehouseCol && <td className="p-2 whitespace-nowrap text-slate-500">{tx.warehouse}</td>}
                                                                                                <td className="p-2 text-right font-bold text-blue-700">{n2(tx.qty)}</td>
                                                                                                <td className="p-2 text-right whitespace-nowrap">{tx.rate !== null ? `₹${n2(tx.rate, true)}` : '-'}</td>
                                                                                                <td className="p-2 text-right whitespace-nowrap">{tx.buyPrice !== null ? `₹${n2(tx.buyPrice, true)}` : '-'}</td>
                                                                                                <td className="p-2 text-right whitespace-nowrap text-slate-600">₹{n2(tx.cogs, true)}</td>
                                                                                                <td className="p-2 text-right whitespace-nowrap font-semibold text-slate-800">₹{n2(tx.revenue, true)}</td>
                                                                                                <td className={`p-2 text-right whitespace-nowrap font-bold ${tx.profit < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>₹{n2(tx.profit, true)}</td>
                                                                                            </tr>
                                                                                        );
                                                                                    }) : (
                                                                                        <tr><td colSpan={nestedColCount} className="p-4 text-center text-slate-400 font-bold">No transactions.</td></tr>
                                                                                    )}
                                                                                </tbody>
                                                                            </table>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        }
                                                        return out;
                                                    }) : (
                                                        <tr><td colSpan={salesReportView === 'po' ? 14 : salesReportView === 'product' ? 11 : 8} className="p-12 text-center text-slate-400 font-bold">No data for the selected filters.</td></tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                </main>
            </div>
        </div>
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
