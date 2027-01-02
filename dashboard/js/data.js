import { _IMG } from './images.js';

export const DB = [
  // ── A) IMPORT & PROCUREMENT ──────────────────────────────────
  {cat:"Import",name:"Custom Clearance Checklist",
   pc:"-",solver:"-",exec:"-",links:{sheet:1}},
  {cat:"Import",name:"Shipping Document Checklist",
   pc:"-",solver:"-",exec:"-",links:{sheet:1}},
  {cat:"Import",name:"Import Process System",
   pc:"Mr. Pranav",solver:"Mr. Pranav",exec:"Mr. Mukesh",
   urls:{dash:"https://satijapaper.com/import/"},
   links:{dash:1,sheet:1}},

  // ── B) SALES & MARKETING ─────────────────────────────────────
  {cat:"Sales",name:"Rozaana Field Order Dashboard",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Sales Team",links:{dash:1,sheet:1}},
  {cat:"Sales",name:"CRM Payment FMS",
   pc:"Ms. Richa",solver:"Mr. Pranav/Mr. Mukesh",exec:"Ms. Pooja",links:{fms:1,form:1,aiqa:1}},
  {cat:"Sales",name:"CRM Pending Payment",
   pc:"Ms. Richa",solver:"Mr. Pranav/Mr. Mukesh",exec:"Ms. Pooja",
   urls:{
     dash:"https://satijapaper.com/crm-pending-payment/",
     dashOld:"https://satijapaper.com/crm_old_dashboard/"
   },
   links:{dash:1,dashOld:1}},
  {cat:"Sales",name:"Customer Feedback",
   pc:"Ms. Richa",solver:"Mr. Pranav/Mr. Mukesh",exec:"Sales Team",
   urls:{dash:"https://satijapaper.com/feedback-admin/"},
   links:{dash:1}},
  {cat:"Sales",name:"Price List",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",links:{sheet:1,aiqa:1}},
  {cat:"Sales",name:"Next Week/ Day Marketing Plan",
   pc:"Ms. Richa",solver:"Mr. Pranav/Mr. Mukesh",exec:"Sale's Team",links:{gasForm:1,sheet:1,aiqa:1}},
  {cat:"Sales",name:"Sales Report (GSTR-3B)",
   pc:"Ms. Richa",solver:"Mr. Mukesh",exec:"Mr. Indresh/Sandeep/Ms. Pooja",links:{sheet:1},salesdash:true},
  {cat:"Sales",name:"Truck Sale Dashboard",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",links:{dash:1,sheet:1}},
  {cat:"Sales",name:"Double A Distributor Visit",subcat:"Double A",
   pc:"-",solver:"-",exec:"-",links:{dash:1,sheet:1}},
  {cat:"Sales",name:"Mr. Sonu Marketing Visit",
   pc:"-",solver:"-",exec:"-",links:{dash:1,sheet:1}},
  {cat:"Sales",name:"Order Form",
   pc:"-",solver:"-",exec:"-",
   urls:{gasForm:"https://satijapaper.com/order/"},
   links:{gasForm:1,orderFormDoc:1,orderFormPdf:1}},
  {cat:"Sales",name:"Truck Order Form",
   pc:"-",solver:"-",exec:"-",links:{truckOrderFormDoc:1,truckOrderFormPdf:1}},
  {cat:"Sales",name:"Sales Overview Dashboard",
   pc:"-",solver:"-",exec:"-",links:{dash:1},salesdash:true},
  {cat:"Sales",name:"Sales Performance",
   pc:"-",solver:"-",exec:"-",links:{dash:1}},

  // Double A ─────────────────────────────────────────────────────
  {cat:"Sales",name:"Double A Advance Container Booking Form",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav/Mr. Mukesh",exec:"Sales Team",links:{gasForm:1,sheet:1,aiqa:1}},
  {cat:"Sales",name:"Double A New Distributor Form",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",links:{form:1,sheet:1,terms:1,drive:1,guidelineForm:1,aiqa:1}},
  {cat:"Sales",name:"Double A District Distributor",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",links:{sheet:1}},
  {cat:"Sales",name:"Double A CME Payment FMS FY 2026-27",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav/Mr. Mukesh",exec:"Sales Team",links:{fms:1,gasForm:1,aiqa:1}},
  {cat:"Sales",name:"Double A Dealer",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",links:{sheet:1}},
  {cat:"Sales",name:"Double A CME Folder",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",
   urls:{calc:"https://satijapaper.com/double-a-calculator/"},
   links:{folder:1,calc:1}},
  {cat:"Sales",name:"Double A Retail Customer (Mr. Rishabh)",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",links:{sheet:1,guidelineForm:1,stockDash:1}},
  {cat:"Sales",name:"Double A Corporate Customer",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",links:{sheet:1,form:1}},
  {cat:"Sales",name:"Double A Container Tracker",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",
   urls:{dash:"https://satijapaper.com/container-tracker/"},
   links:{dash:1}},
  {cat:"Sales",name:"Double A Display Links",subcat:"Double A",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Sales Team",links:{folder:1,Display:1}},
  {cat:"Sales",name:"Double A Display FMS",subcat:"Double A",
   pc:"-",solver:"-",exec:"-",links:{daDisplayFms:1,daDisplayDash:1}},
  // ──────────────────────────────────────────────────────────────
  {cat:"Sales",name:"Enquiry Capture FY 2026-27",
   pc:"Ms. Neha",solver:"Mr. Pranav/Mr. Mukesh",exec:"Sales Team",links:{gasForm:1,sheet:1,aiqa:1}},
  {cat:"Sales",name:"New Customer Visit",
   pc:"Neha",solver:"Neha / Pranav",exec:"Sonu, Pawan, Rishabh",links:{form:1,sheet:1,aiqa:1}},
  {cat:"Sales",name:"Follow Up Calls",
   pc:"Ms. Neha",solver:"Neha / Pranav",exec:"Neha",links:{sheet:1,aiqa:1}},
  {cat:"Sales",name:"Scott Sheet",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Mukesh",links:{sheet:1,aiqa:1}},
  {cat:"Sales",name:"All Party Name",
   pc:"Ms. Richa",solver:"Ravi",exec:"Mr. Mukesh",links:{sheet:1,aiqa:1}},
  {cat:"Sales",name:"Mukesh Debtor List",
   pc:"Ms. Richa",solver:"Ravi",exec:"Mr. Mukesh",links:{sheet:1,aiqa:1}},
  {cat:"Sales",name:"Pranav Debtor List",
   pc:"Ms. Richa",solver:"Ravi",exec:"Mr. Mukesh",links:{sheet:1,aiqa:1}},
  {cat:"Sales",name:"Ruchira Color Copier Client (Ms. Pooja)",
   pc:"Ms. Richa",solver:"Mr. Pranav/Mr. Mukesh",exec:"Sales Team",links:{sheet:1,stockDash:1,aiqa:1}},
  {cat:"Sales",name:"Sales Meeting Attendance Sheet",
   pc:"Neha / Richa",solver:"Neha / Pranav",exec:"All Staff",links:{gasForm:1,sheet:1}},
  {cat:"Sales",name:"Bank Details",navTo:"BankDetails",
   pc:"-",solver:"-",exec:"-",links:{}},

  // ── C) WAREHOUSE & LOGISTICS ──────────────────────────────────
  {cat:"Warehouse",name:"Order to Delivery FMS",
   pc:"Ms. Richa",solver:"Mukesh",exec:"Khushi",links:{fms:1,gasForm:1,videoBCI:1,videoAI:1,aiqa:1}},
  {cat:"Warehouse",name:"O2D Direct Dispatch FMS",
   pc:"Ms. Richa",solver:"Mr. Mukesh",exec:"Khushi",links:{fms:1,aiqa:1}},
  {cat:"Warehouse",name:"O2D Direct Dispatch 2.0",
   pc:"-",solver:"-",exec:"-",links:{dash:1,sheet:1}},
  {cat:"Warehouse",name:"Warehouse Stock Report Form",
   pc:"Ms. Neha",solver:"Mr. Mukesh",exec:"Ms. Richa/Ms. Khushi",links:{gasForm:1,sheet:1}},
  {cat:"Warehouse",name:"Shop Stock Report Form",
   pc:"Ms. Richa",solver:"Mr. Mukesh",exec:"Mr. Indresh/Sandeep/Ms. Pooja",links:{gasForm:1,sheet:1}},
  {cat:"Warehouse",name:"Mukherjee Nagar & Transfer WMS",
   pc:"-",solver:"-",exec:"Mukherjee Nagar Staff",
   urls:{gasForm:"https://satijapaper.com/wms/operator.html"},
   links:{gasForm:1}},
  {cat:"Warehouse",name:"Transporter Details",
   pc:"-",solver:"-",exec:"-",links:{sheet:1}},
  {cat:"Warehouse",name:"Products Photos",
   pc:"-",solver:"-",exec:"-",links:{folder:1}},
  {cat:"Warehouse",name:"Godown Address",navTo:"GodownAddress"},

  // ── D) PURCHASE & INVENTORY ───────────────────────────────────
  {cat:"Purchase",name:"Purchase FMS",
   pc:"Ms. Richa",solver:"Neha / Pranav",exec:"Khushi",urls:{fms:"https://satijapaper.com/purchase/"},links:{fms:1}},
  {cat:"Purchase",name:"New Purchase FMS",
   pc:"-",solver:"-",exec:"-",links:{fms:1,sheet:1,gasForm:1,video:1,videoBCI:1}},
  {cat:"Purchase",name:"Stock Transfer FMS",
   pc:"Ms. Richa",solver:"Mr. Mukesh",exec:"Mr. Indresh/Sandeep/Ms. Pooja",links:{fms:1,gasForm:1}},
  {cat:"Purchase",name:"IMS (Inventory System)",
   pc:"Ms. Neha",solver:"Mukesh / Pranav",exec:"Khushi",links:{form:1,sheet:1,video:1}},
  {cat:"Purchase",name:"WMS",
   pc:"Ms. Neha",solver:"Mr. Mukesh",exec:"Ms. Richa/Ms. Khushi",links:{stockDash:1}},
  {cat:"Purchase",name:"Product Master",
   pc:"-",solver:"-",exec:"-",
   urls:{dash:"https://satijapaper.com/product-master/"},
   links:{dash:1}},
  {cat:"Purchase",name:"Party Master",
   pc:"-",solver:"-",exec:"-",
   urls:{dash:"https://satijapaper.com/party-master/"},
   links:{dash:1}},
  {cat:"Purchase",name:"Godown Inward Report",
   pc:"Ms. Neha",solver:"Mr. Mukesh",exec:"Ms. Richa/Ms. Khushi",links:{sheet:1}},
  {cat:"Sales",name:"Stock Dashboard Khera",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"All Team",links:{stockDash:1,aiqa:1}},
  {cat:"Sales",name:"Stock Dashboard Mukherjee Nagar",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"All Team",links:{stockDash:1,aiqa:1}},

  // ── E) ACCOUNTS, GST & TAXATION ──────────────────────────────
  {cat:"Accounts",name:"Account Checklist",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Ms. Khushi",links:{sheet:1}},
  {cat:"Accounts",name:"Company Payment FMS",
   pc:"Ms. Richa",solver:"Mr. Pranav",exec:"Mr. Sandeep/Ms. Neha",links:{fms:1,form:1}},
  {cat:"Accounts",name:"GP Sheet",
   pc:"Ms. Neha",solver:"Mr. Pranav/Mr. Mukesh",exec:"Ms. Khushi",links:{sheet:1,gpDash:1}},
  {cat:"Accounts",name:"Cheque Payment FMS",
   pc:"Neha / Mukesh",solver:"Mukesh",exec:"Indresh",links:{fms:1,form:1}},
  {cat:"Accounts",name:"Sales Marketing Daily Expense",
   pc:"Ms. Richa",solver:"Ms. Neha",exec:"Sale's Team",links:{gasForm:1,sheet:1}},
  {cat:"Accounts",name:"Courier FMS",
   pc:"Neha",solver:"Neha / Pranav",exec:"Indresh",links:{fms:1,form:1,videoAI:1}},
  {cat:"Accounts",name:"Home Loan/ OD FMS",
   pc:"Ms. Richa",solver:"Mr. Mukesh",exec:"Mr. Indresh/Sandeep/Ms. Neha/Ms. Richa",links:{fms:1,gasForm:1}},
  {cat:"Accounts",name:"Petrol & Rider Form",
   pc:"Neha / Mukesh",solver:"Neha / Pranav",exec:"Sonu, Pawan...",links:{form:1,sheet:1}},
   {cat:"Accounts",name:"Order to Delivery (Courier & Sample Courier)",
   pc:"-",solver:"-",exec:"-",
   urls:{
     o2dManager:"https://satijapaper.com/aio-order/?mode=READONLY",
     o2dPooja:"https://satijapaper.com/aio-order/?user=POOJA",
     o2dPawan:"https://satijapaper.com/aio-order/?user=PAWAN",
     o2dSonu:"https://satijapaper.com/aio-order/?user=SONU"
   },
   links:{sheet:1,o2dManager:1,o2dPooja:1,o2dPawan:1,o2dSonu:1}},
   {cat:"Accounts",name:"Bank Details",navTo:"BankDetails",
   pc:"-",solver:"-",exec:"-",links:{}},

  // ── F) ADMIN & MIS ────────────────────────────────────────────
  {cat:"AdminMIS",name:"Attendance Sheet",
   pc:"Neha / Richa",solver:"Neha / Pranav",exec:"All Staff",links:{gasForm:1,sheet:1,admin:1}},
  {cat:"AdminMIS",name:"Office Chores Form",
   pc:"Ms. Neha",solver:"Neha / Pranav",exec:"Rashmi",links:{gasForm:1,sheet:1}},
  {cat:"AdminMIS",name:"Ultimate Checklist",
   pc:"Ms. Richa",solver:"Neha / Pranav",exec:"Khushi",links:{check:1,video:1,dashEmp:1,dashPC:1}},
  {cat:"AdminMIS",name:"New Checklist",
   pc:"-",solver:"-",exec:"-",links:{check:1,sheet:1}},
  {cat:"AdminMIS",name:"Pawan Bhaiya Checklist",
   pc:"-",solver:"-",exec:"Mr. Pawan",links:{check:1,sheet:1}},
  {cat:"AdminMIS",name:"Office Desk",
   pc:"-",solver:"-",exec:"-",
   urls:{dash:"https://satijapaper.com/officedesk/"},
   links:{dash:1,sheet:1}},
  {cat:"AdminMIS",name:"Delegation Sheet",
   pc:"Ms. Neha",solver:"Neha / Pranav",exec:"Neha",links:{gasForm:1,sheet:1,video:1}},
  {cat:"AdminMIS",name:"To Do (MIS)",
   pc:"Ms. Neha",solver:"Khushi / Pranav",exec:"Neha / Khushi",links:{form:1,sheet:1}},
  {cat:"AdminMIS",name:"To Do (EA)",
   pc:"Ms. Neha",solver:"Neha / Pranav",exec:"Neha / Pranav",links:{form:1,sheet:1}},
  {cat:"AdminMIS",name:"MIS Score",
   pc:"Ms. Neha",solver:"Ms. Khushi",exec:"Ms. Neha/Ms. Khushi",links:{sheet:1}},
  {cat:"AdminMIS",name:"Dashboard of All FMS",
   pc:"Ms. Richa",solver:"Ms. Khushi",exec:"All Team Members",links:{dashEmp:1,dashPC:1,sheet:1}},
  {cat:"AdminMIS",name:"FMS of FMS",
   pc:"Ms. Richa",solver:"Neha / Pranav",exec:"Khushi",links:{sheet:1,form:1}},
  {cat:"AdminMIS",name:"Email & Password Sheet",
   pc:"MDO",solver:"Ms. Khushi",exec:"Ms. Khushi",links:{sheet:1}},
  {cat:"AdminMIS",name:"SCT FMS",
   pc:"Ms. Richa",solver:"Neha / Pranav",exec:"Khushi",links:{form:1,fms:1}},
  {cat:"AdminMIS",name:"Repair & Maintenance System",
   pc:"Ms. Richa",solver:"Ms. Khushi",exec:"Ms. Khushi",links:{sheet:1,gasForm:1}},
  {cat:"AdminMIS",name:"Office Door Key",
   pc:"-",solver:"-",exec:"-",links:{sheet:1}},
  {cat:"AdminMIS",name:"Salary System",
   pc:"-",solver:"-",exec:"-",
   urls:{salary:"https://satijapaper.com/salary/"},
   links:{salary:1}},

  // ── G) TEAM / SUPPORT SYSTEM ──────────────────────────────────
  {cat:"Support",name:"Help Ticket",
   pc:"Ms. Richa",solver:"Khushi/Ravi",exec:"Ravi",links:{form:1,sheet:1}},
  {cat:"Support",name:"Google Site",
   pc:"-",solver:"-",exec:"All Team",links:{form:1,sheet:1}},

  // ── H) SP FAMILY ──────────────────────────────────────────────
  {cat:"Family",name:"Personal Documents",
   pc:"Ms. Richa",solver:"Ms. Khushi",exec:"All Team",links:{folder:1,sheet:1}},
  {cat:"Family",name:"Teams Member Document",
   pc:"Ms. Richa",solver:"Ms. Khushi",exec:"All Team",links:{folder:1}},
  {cat:"Family",name:"Satija Paper Document",
   pc:"Ms. Richa",solver:"Ms. Khushi",exec:"All Team",links:{folder:1}},
];


export const LINK_META = {
  fms:       {label:'FMS',            icon:'fas fa-table-cells',      cls:'btn-fms'},
  form:      {label:'Form',           icon:'fab fa-google-drive',     cls:'btn-form'},
  sheet:     {label:'Sheet',          icon:'fas fa-file-spreadsheet', cls:'btn-sheet'},
  check:     {label:'Checklist',      icon:'fas fa-square-check',     cls:'btn-check'},
  video:     {label:'Training',       icon:'fas fa-circle-play',      cls:'btn-video'},
  videoBCI:  {label:'Training (BCI)', icon:'fas fa-circle-play',      cls:'btn-video'},
  videoAI:   {label:'Training Video AI', icon:'fas fa-circle-play',   cls:'btn-video', url:'https://drive.google.com/file/d/1cDYnQ2xb6-y0HgZdXtd8W5cci5sZrGO_/view?usp=sharing'},
  dashEmp:   {label:'Emp Dashboard',  icon:'fas fa-chart-pie',        cls:'btn-dash'},
  dashPC:    {label:'PC Dashboard',   icon:'fas fa-chart-line',       cls:'btn-dash'},
  admin:     {label:'Admin Panel',    icon:'fas fa-user-gear',        cls:'btn-admin'},
  gpDash:    {label:'GP Dashboard',   icon:'fas fa-chart-column',     cls:'btn-gp'},
  stockDash: {label:'Stock Dashboard',icon:'fas fa-boxes-stacking',   cls:'btn-stock'},
  dash:      {label:'Dashboard',      icon:'fas fa-chart-line',       cls:'btn-dash'},
  dashOld:   {label:'Old Dashboard',  icon:'fas fa-clock-rotate-left',cls:'btn-dash'},
  o2dManager:{label:'Manager',        icon:'fas fa-truck-fast',       cls:'btn-dash'},
  o2dPooja:  {label:'Pooja',          icon:'fas fa-truck-fast',       cls:'btn-dash'},
  o2dPawan:  {label:'Pawan',          icon:'fas fa-truck-fast',       cls:'btn-dash'},
  o2dSonu:   {label:'Sonu',           icon:'fas fa-truck-fast',       cls:'btn-dash'},
  calc:      {label:'Profit Calculator',icon:'fas fa-calculator',    cls:'btn-dash'},
  folder:    {label:'View Folder',    icon:'fas fa-folder-open',      cls:'btn-folder'},
  terms:       {label:'T&C',             icon:'fas fa-file-contract',    cls:'btn-form'},
  drive:       {label:'Drive',            icon:'fab fa-google-drive',     cls:'btn-form'},
  guidelineForm:{label:'Guideline Form',  icon:'fas fa-clipboard-list',   cls:'btn-form'},
  gasForm:   {label:'Form',             icon:'fas fa-bolt',             cls:'btn-gas'},
  followup:  {label:'D- Follow up',      icon:'fas fa-paper-plane',      cls:'btn-form',
               url:'https://docs.google.com/forms/d/e/1FAIpQLScnHfsy60upl2BWUXapK7r1EMMIzOBSZ5Bo8MtG6r3z_c83IQ/viewform'},
  incentive: {label:'Incentive Portal', icon:'fas fa-trophy',           cls:'btn-dash',
               url:'https://sites.google.com/view/doubleaindiacashfreeportal/home'},
  aiqa:      {label:'AI Q&A',         icon:'fas fa-robot',            cls:'btn-aiqa',
               url:'https://chatgpt.com/g/g-6a0c9090a45c81919ac3a2682dfe1dfa-satija-paper-ai-command-center'},
  orderFormPdf:      {label:'PDF',       icon:'fas fa-file-pdf',   cls:'btn-form',
               url:'https://drive.google.com/file/d/1EYrIFWS5OCk_laSsty1HJHKiTKy6ggtR/view?usp=drive_link'},
  orderFormDoc:      {label:'Word File', icon:'fas fa-file-word',  cls:'btn-form',
               url:'https://docs.google.com/document/d/1HXp_2sukWWsds1UytDR7Lheq8GnsqSUS/edit?usp=drive_link&ouid=108679167360920301270&rtpof=true&sd=true'},
  truckOrderFormPdf: {label:'PDF',       icon:'fas fa-file-pdf',   cls:'btn-form',
               url:'https://drive.google.com/file/d/1VXcPWEn9S3HK9ugBrMzsf--33gvXGdkn/view?usp=drive_link'},
  truckOrderFormDoc: {label:'Word File', icon:'fas fa-file-word',  cls:'btn-form',
               url:'https://docs.google.com/document/d/1D29zi-k0ZmHBB2J-saXV8fbq9kWwThDf/edit?usp=drive_link&ouid=108679167360920301270&rtpof=true&sd=true'},
  daDisplayFms:  {label:'FMS',       icon:'fas fa-table-cells', cls:'btn-fms',
               url:'https://docs.google.com/spreadsheets/d/1A31HTKfYnduwiniqHnIx1Jui7Iam4d7BAqHOtAlmXsw/edit?gid=663292535#gid=663292535'},
  daDisplayDash: {label:'Dashboard', icon:'fas fa-chart-line',  cls:'btn-dash',
               url:'https://datastudio.google.com/reporting/4daa3083-8427-456b-a445-75984280c0e9/page/p_98lty5ox6d'},
  salary:        {label:'Salary System', icon:'fas fa-money-check-dollar', cls:'btn-dash'},
  disAppointment:   {label:'Dis Appointment',     icon:'fas fa-calendar-check', cls:'btn-form'},
  DAppointment:     {label:'Dist Appointment',    icon:'fas fa-calendar-check', cls:'btn-form'},
  disPurchase:      {label:'Dist Purchase',       icon:'fas fa-cart-shopping',  cls:'btn-form'},
  DealerAppointment:{label:'Dealer Appointment',  icon:'fas fa-calendar-check', cls:'btn-form'},
  dealerDisplay:    {label:'Dealer (Ind) Display',icon:'fas fa-store',          cls:'btn-dash'},
  sellout:          {label:'Sellout',             icon:'fas fa-chart-line',     cls:'btn-dash'},
  dsr:              {label:'DSR',                 icon:'fas fa-clipboard-list', cls:'btn-sheet'}
};

export const NAV_TABS = [
  {cat:'All',       nav:'navAll',       cnt:'cntAll'},
  {cat:'Import',    nav:'navImport',    cnt:'cntImport'},
  {cat:'Sales',     nav:'navSales',     cnt:'cntSales'},
  {cat:'Warehouse', nav:'navWarehouse', cnt:'cntWarehouse'},
  {cat:'Purchase',  nav:'navPurchase',  cnt:'cntPurchase'},
  {cat:'Accounts',  nav:'navAccounts',  cnt:'cntAccounts'},
  {cat:'AdminMIS',  nav:'navAdminMIS',  cnt:'cntAdminMIS'},
  {cat:'Support',   nav:'navSupport',   cnt:'cntSupport'},
  {cat:'Family',    nav:'navFamily',    cnt:'cntFamily'},
  {cat:'Products',  nav:'navProducts',  cnt:'cntProducts'},
  {cat:'Bank Details', nav:'navBankDetails', cnt:'cntBankDetails'}
];


export const PRODUCTS = [
  {
    id: 'doublea',
    name: 'Double A',
    fullName: 'Double A',
    origin: 'Thailand',
    tagline: 'Premium 30M fibres/gram copier. Jam-free, CIE 167 whiteness.',
    img: 'https://satijapaper.com/DA-logo.png',
    cert: ['FSC Certified', 'CIE 167', '120+ Countries'],
    shareMsg: 'Hi! I am interested in Double A paper from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'Double A 70 GSM', gsm: 70, sizes: ['A4','A3','A11'],
        brightness: '102% ISO', cie: '148', opacity: '93%',
        bestFor: 'Forms, memos, daily printing',
        img: 'https://satijapaper.com/DA%2070.jpg',
        fallbackImg: 'https://i.indiamart.com/data/img/catalogue/double-a-a4-70gsm-paper_24148053_xxl.jpg'
      },
      {
        name: 'Double A 75 GSM', gsm: 75, sizes: ['A4','A3','A11'],
        brightness: '103% ISO', cie: '152', opacity: '94%',
        bestFor: 'Reports, official documents',
        img: 'https://satijapaper.com/DA75.jpeg',
        fallbackImg: 'https://i.indiamart.com/data/img/catalogue/double-a-75-gsm-a4-copier-paper_230_xxl.jpg'
      },
      {
        name: 'Double A 80 GSM', gsm: 80, sizes: ['A4','A3','A11'],
        brightness: '104% ISO', cie: '167', thickness: '110 µm',
        bestFor: 'Presentations, letterheads',
        img: 'https://satijapaper.com/doublea.jpg',
        fallbackImg: 'https://i.indiamart.com/data/img/catalogue/double-a-premium-paper-a4-80gsm_xxl.jpg'
      },
      {
        name: 'Double A 100 GSM', gsm: 100, sizes: ['A4','A3'],
        brightness: '104% ISO', cie: '167', opacity: '97%',
        bestFor: 'Charts, proposals, premium reports',
        img: 'https://satijapaper.com/DA100.jpeg',
        fallbackImg: 'https://i.indiamart.com/data/img/catalogue/double-a-presentation-100gsm_250_xxl.jpg'
      }
    ]
  },
  {
    id: 'nra',
    name: 'NR Agarwal',
    fullName: 'NR Agarwal Industries – Brilliance Copier',
    origin: 'Gujarat, India',
    tagline: '100% de-inked recycled fibre with VOITH German de-inking technology.',
    img: 'https://satijapaper.com/nra.jpg',
    cert: ['VOITH German Tech', '354K TPA Capacity', 'ISO 9001'],
    shareMsg: 'Hi! I am interested in NR Agarwal Brilliance Copier paper from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'NR Copier 70 GSM', gsm: 70, sizes: ['A4'],
        brightness: '90% ISO', sheets: 500,
        bestFor: 'Eco-friendly daily printing',
        img: _IMG['NR_70'], fallbackImg: 'https://satijapaper.com/nra.jpg'
      },
      {
        name: 'NR Copier 75 GSM', gsm: 75, sizes: ['A4'],
        brightness: '92% ISO', sheets: 500,
        bestFor: 'Reports, presentations',
        img: _IMG['NR_75'], fallbackImg: 'https://satijapaper.com/nra.jpg'
      },
      {
        name: 'NR Copier 80 GSM', gsm: 80, sizes: ['A4'],
        brightness: '94% ISO', sheets: 500,
        bestFor: 'Contracts, letterheads',
        img: _IMG['NR_80'], fallbackImg: 'https://satijapaper.com/nra.jpg'
      }
    ]
  },
  {
    id: 'satia',
    name: 'Satia Industries',
    fullName: 'Satia Industries – Superb Copier',
    origin: 'Punjab, India',
    tagline: 'Eco-friendly from agricultural residues. ECF bleached. ISI & FSC certified.',
    img: 'https://satijapaper.com/satia-logo.jpg',
    cert: ['ECF Bleached', 'ISI BIS Certified', 'FSC Certified'],
    shareMsg: 'Hi! I am interested in Satia Superb Copier paper from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'Satia Superb 65 GSM', gsm: 65, sizes: ['A4'],
        brightness: '86–88% ISO', sheets: 500,
        bestFor: 'Bulk, draft printing',
        img: _IMG['SATIA_65'], fallbackImg: 'https://satijapaper.com/satia.jpg'
      },
      {
        name: 'Satia Superb 70 GSM', gsm: 70, sizes: ['A4'],
        brightness: '88–90% ISO', sheets: 500,
        bestFor: 'High-volume printing, copiers',
        img: _IMG['SATIA_70'], fallbackImg: 'https://satijapaper.com/satia.jpg'
      },
      {
        name: 'Satia Superb 75 GSM', gsm: 75, sizes: ['A4'],
        brightness: '88–90% ISO', sheets: 500,
        bestFor: 'Reports, stationery',
        img: _IMG['SATIA_75'], fallbackImg: 'https://satijapaper.com/satia.jpg'
      },
      {
        name: 'Satia Superb 80 GSM', gsm: 80, sizes: ['A4'],
        brightness: '90–92% ISO', sheets: 500,
        bestFor: 'Premium office use, double-sided',
        img: _IMG['SATIA_80'], fallbackImg: 'https://satijapaper.com/satia.jpg'
      }
    ]
  },
  {
    id: 'khanna',
    name: 'Khanna Paper',
    fullName: 'Khanna Paper Mills – K Bold / E-Print / E-Copy / White Gem',
    origin: 'Punjab, India',
    tagline: 'Premium copier range: K Bold · E-Print · E-Copy · White Gem. Jam-free, hi-bright, all-printer compatible.',
    img: 'https://satijapaper.com/khanna.jpg',
    cert: ['ISO 9001', 'Hi-Bright 92% ISO', 'Jam-Free', 'Since 1985'],
    shareMsg: 'Hi! I am interested in Khanna Paper from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'K Bold 65 GSM', gsm: 65, sizes: ['A4','A3'],
        brightness: 'Superior Brightness',
        bestFor: 'High-speed printing, all printers & copiers',
        features: [
          'Superior Brightness for Clear, Vibrant Prints',
          'Jam-Free Performance for Hassle-Free Use',
          'High Image Contrast with exceptional sharpness',
          'Compatible with All Printers & Copiers',
          'No Misfeeds, Ensuring Consistent Output Quality',
          'Optimized for High-Speed Printing'
        ],
        img: _IMG['KHANNA_KBOLD_65'],
        fallbackImg: 'https://satijapaper.com/khanna.jpg'
      },
      {
        name: 'E-Print 70 GSM', gsm: 70, sizes: ['A4','FS','A3'],
        brightness: '92% ISO',
        bestFor: 'Bulk printing, double-sided, high-speed machines',
        features: [
          'Jam-Free Performance for Hassle-Free Use',
          'No Misfeeds, Ensuring Consistent Printing',
          'High-Bright paper with 92% ISO brightness',
          'Perfect for Double-Sided Printing',
          'Reliable and Efficient for Bulk Printing',
          'Designed for High-Speed Machines'
        ],
        img: _IMG['KHANNA_EPRINT_70'],
        fallbackImg: 'https://satijapaper.com/khanna.jpg'
      },
      {
        name: 'E-Copy 75 GSM', gsm: 75, sizes: ['A4','FS','A3'],
        brightness: '92% ISO',
        bestFor: 'Premium copying, photocopiers, double-sided',
        features: [
          'Exceptional Quality for Printing and Copying',
          'High-Bright paper with 92% ISO brightness',
          'Perfect for Double-Sided Printing',
          'Excellent Runnability in All Photocopiers',
          'High Image Contrast for Sharper Prints',
          'Jam-Free Performance for Hassle-Free Use'
        ],
        img: _IMG['KHANNA_ECOPY_75'],
        fallbackImg: 'https://satijapaper.com/khanna.jpg'
      },
      {
        name: 'White Gem 80 GSM', gsm: 80, sizes: ['A4'],
        brightness: 'High-Quality',
        bestFor: 'Presentations, letterheads, smudge-free results',
        features: [
          'Vivid Contrast with Exceptional Sharpness',
          'Enhanced Opacity for Superior Print Quality',
          'Compatible with All Printers & Copiers',
          'Engineered for Jam-Free Performance',
          'Ideal for Double-Sided Printing',
          'Fast-drying surface for smudge-free results'
        ],
        img: _IMG['KHANNA_WHITEGEM_80'],
        fallbackImg: 'https://satijapaper.com/khanna.jpg'
      }
    ]
  },
  {
    id: 'ruchira',
    name: 'Ruchira Papers',
    fullName: 'Ruchira Papers – Tarang · Rozana · Mela · Mogra · Kora · VV',
    origin: 'Himachal Pradesh, India',
    tagline: 'Earth-friendly paper from agro-waste. Tarang (colour), Rozana (daily), Mela, Mogra (invitations), Kora (maplitho), VV (premium).',
    img: 'https://satijapaper.com/ruchira.jpg',
    cert: ['Tree-Free', 'FSC Certified', 'ISO 9001'],
    shareMsg: 'Hi! I am interested in Ruchira Papers from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'Tarang — Rose', gsm: 75, sizes: ['A4'],
        brightness: '85–90% ISO', sheets: 100,
        bestFor: 'Colour-coded filing, creative use',
        color: '#F4B8C1', colorName: 'Rose Pink',
        img: _IMG['TARANG_ROSE'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      },
      {
        name: 'Tarang — Lemon', gsm: 75, sizes: ['A4'],
        brightness: '85–90% ISO', sheets: 500,
        bestFor: 'Colour-coded filing, notices',
        color: '#F9E79F', colorName: 'Lemon Yellow',
        img: _IMG['TARANG_LEMON'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      },
      { name: 'Tarang — Green', gsm: 75, sizes: ['A4'],
        brightness: '85–90% ISO', sheets: 500, bestFor: 'Eco filing, colour separation',
        color: '#82C784', colorName: 'Green',
        img: _IMG['TARANG_GREEN'], fallbackImg: 'https://satijapaper.com/ruchira.jpg' },
      { name: 'Tarang — Sky', gsm: 75, sizes: ['A4'],
        brightness: '85–90% ISO', sheets: 500, bestFor: 'Colour-coded filing, presentations',
        color: '#87CEEB', colorName: 'Sky Blue',
        img: _IMG['TARANG_SKY'], fallbackImg: 'https://satijapaper.com/ruchira.jpg' },
      {
        name: 'Rozana 70 GSM', gsm: 70, sizes: ['A4'],
        brightness: '88–90% ISO', sheets: 500,
        bestFor: 'Daily home & office copier/xerox use',
        color: '#6B8E9F', colorName: 'Blue-Grey',
        img: _IMG['RUCHIRA_ROZANA_70'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      },
      {
        name: 'Rozana 75 GSM', gsm: 75, sizes: ['A4'],
        brightness: '88–90% ISO', sheets: 500,
        bestFor: 'Economy range multipurpose printing',
        color: '#7B9E6B', colorName: 'Olive Green',
        img: _IMG['RUCHIRA_ROZANA_75'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      },
      {
        name: 'Rozana 80 GSM', gsm: 80, sizes: ['A4'],
        brightness: '88–90% ISO', sheets: 500,
        bestFor: 'Economy range, all printers & copiers',
        color: '#5B7FA6', colorName: 'Blue',
        img: _IMG['RUCHIRA_ROZANA_80'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      },
      {
        name: 'Mela — Colour Printing', gsm: 75, sizes: ['A4'],
        brightness: '85–88% ISO', sheets: 500,
        bestFor: 'Bill books, vouchers, colour forms',
        color: '#F0E68C', colorName: 'Multi-colour',
        img: _IMG['RUCHIRA_MELA'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      },
      {
        name: 'Mogra — Invitation', gsm: 160, sizes: ['A4'],
        brightness: '88% ISO', sheets: 250,
        bestFor: 'Wedding cards, invitations, announcements',
        color: '#E8A020', colorName: 'Golden Yellow',
        img: _IMG['RUCHIRA_MOGRA'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      },
      {
        name: 'Kora — Maplitho', gsm: 70, sizes: ['A4','A3'],
        brightness: '85–86% ISO', sheets: 500,
        bestFor: 'Notebooks, textbooks, bill books, stationery',
        color: '#C4A882', colorName: 'Cream / Natural',
        img: _IMG['RUCHIRA_KORA'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      },
      {
        name: 'VV — Premium White', gsm: 75, sizes: ['A4'],
        brightness: '90–92% ISO', sheets: 500,
        bestFor: 'High-quality office printing, documents',
        color: '#FAFAFA', colorName: 'Bright White',
        img: _IMG['RUCHIRA_ROZANA'], fallbackImg: 'https://satijapaper.com/ruchira.jpg'
      }
    ]
  },
  {
    id: 'holmen',
    name: 'Holmen',
    fullName: 'Holmen Creamy',
    origin: 'Sweden',
    tagline: 'Premium creamy newsprint — 52 GSM, 58.5 cm width.',
    img: 'https://satijapaper.com/Holmenlogo.jpg',
    cert: ['FSC Certified', 'Acid-Free'],
    shareMsg: 'Hi! I am interested in Holmen Creamy paper from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'Holmen Creamy 52 GSM', gsm: 52, sizes: ['58.5 cm (23")'],
        brightness: '-', sheets: '-',
        bestFor: 'Newsprint, publishing, bulk printing',
        img: _IMG['HOLMEN_52'],
        fallbackImg: 'https://satijapaper.com/logo.png'
      }
    ]
  },
  {
    id: 'ik',
    name: 'IK / i-K Copy',
    fullName: 'IK i-K Copy',
    origin: 'Indonesia',
    tagline: 'Economy A4 copier — 70 GSM.',
    img: 'https://satijapaper.com/APP.png',
    cert: ['ISO 9001'],
    shareMsg: 'Hi! I am interested in IK Copy paper from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'i-K Copy A4 70 GSM', gsm: 70, sizes: ['A4'],
        brightness: '—', sheets: 500,
        bestFor: 'Daily office, economy printing',
        img: _IMG['IK_70'],
        fallbackImg: 'https://satijapaper.com/logo.png'
      }
    ]
  },
  {
    id: 'paperone',
    name: 'Paper One / Aprilfine',
    fullName: 'Aprilfine',
    origin: 'Indonesia',
    tagline: 'Premium A4/A3 copier — 70, 75, 100 GSM.',
    img: 'https://satijapaper.com/Aprillogo.png',
    cert: ['FSC Certified', 'ISO 9001', 'PEFC'],
    shareMsg: 'Hi! I am interested in Paper One / Aprilfine from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'Paper One A4 100 GSM', gsm: 100, sizes: ['A4'],
        brightness: '—', sheets: 500,
        bestFor: 'Premium presentations, letterheads',
        img: _IMG['APRILFINE_100'],
        fallbackImg: 'https://satijapaper.com/logo.png'
      },
      {
        name: 'Paper One A3 100 GSM', gsm: 100, sizes: ['A3'],
        brightness: '—', sheets: 500,
        bestFor: 'Large format presentations, charts',
        img: _IMG['PAPERONE_A3_100'],
        fallbackImg: 'https://satijapaper.com/logo.png'
      },
      {
        name: 'Paper One A4 75 GSM', gsm: 75, sizes: ['A4'],
        brightness: '—', sheets: 500,
        bestFor: 'Reports, official documents',
        img: _IMG['PAPERONE_75'],
        fallbackImg: 'https://satijapaper.com/logo.png'
      },
      {
        name: 'Paper One A4 70 GSM', gsm: 70, sizes: ['A4'],
        brightness: '—', sheets: 500,
        bestFor: 'Daily office printing',
        img: _IMG['PAPERONE_70'],
        fallbackImg: 'https://satijapaper.com/logo.png'
      },
      {
        name: 'PP Lite A4 70 GSM', gsm: 70, sizes: ['A4'],
        brightness: '—', sheets: 500,
        bestFor: 'Economy daily printing',
        img: _IMG['PPLITE_70'],
        fallbackImg: 'https://satijapaper.com/logo.png'
      }
    ]
  },
  {
    id: 'andhra',
    name: 'Andhra Paper',
    fullName: 'Andhra Paper – Reflection Series',
    origin: 'Andhra Pradesh, India',
    tagline: 'Reflection series with ECF technology. Low-lint, smooth surface.',
    img: 'https://satijapaper.com/andhra.jpg',
    cert: ['ECF Technology', 'ISO 9001', 'Low-Lint'],
    shareMsg: 'Hi! I am interested in Andhra Paper Reflection series from Satija Paper. Please share pricing. www.satijapaper.com',
    variants: [
      {
        name: 'Reflection White 70 GSM', gsm: 70, sizes: ['A4'],
        brightness: '93% ISO', thickness: '98 µm', sheets: 500,
        bestFor: 'Daily multipurpose printing',
        img: _IMG['ANDHRA_70_WHITE'], fallbackImg: 'https://satijapaper.com/andhra.jpg'
      },
      {
        name: 'Reflection 70 GSM', gsm: 70, sizes: ['A4'],
        brightness: '91% ISO', thickness: '98 µm', sheets: 500,
        bestFor: 'High-volume office printing',
        img: _IMG['ANDHRA_70'], fallbackImg: 'https://satijapaper.com/andhra.jpg'
      },
      {
        name: 'Reflection 75 GSM', gsm: 75, sizes: ['A4'],
        brightness: '93% ISO', thickness: '103 µm', sheets: 500,
        bestFor: 'Reports, official documents',
        img: _IMG['ANDHRA_75'], fallbackImg: 'https://satijapaper.com/andhra.jpg'
      },
      {
        name: 'Reflection 80 GSM', gsm: 80, sizes: ['A4'],
        brightness: '92% ISO', thickness: '100 µm', sheets: 500,
        bestFor: 'Premium presentations, letterheads',
        img: _IMG['ANDHRA_80'], fallbackImg: 'https://satijapaper.com/andhra.jpg'
      },
      {
        name: 'Reflection 100 GSM', gsm: 100, sizes: ['A4'],
        brightness: '93% ISO', sheets: 500,
        bestFor: 'Digital printing, premium office paper',
        img: _IMG['ANDHRA_100'], fallbackImg: 'https://satijapaper.com/andhra.jpg'
      }
    ]
  }
];
