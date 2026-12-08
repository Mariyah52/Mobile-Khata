"use strict";

const STATE={quotations:[],challans:[],invoices:[],salestaxinvoices:[],commercialbills:[],purchases:[],customers:[],suppliers:[],products:[],payments:[],expenses:[],bankaccounts:[],settings:[]};
window.DB=STATE;
window.FSAVE=(col,doc2)=>{const idx=STATE[col].findIndex(x=>x.id===doc2.id);if(idx>=0)STATE[col][idx]=doc2;else STATE[col].unshift(doc2);toast('✅ Saved!');};
window.FDEL=(col,id)=>{STATE[col]=STATE[col].filter(x=>x.id!==id);};

// ═══════════════════════════════════════════════
// DYNAMIC COMPANY BRANDING & THEME SYSTEM
// No hardcoded business identity anywhere below — every company configures
// its own branding from Company Settings. Falls back to neutral defaults
// ("Business Workspace" / generic icon) until a company sets its own.
// Persisted as a singleton doc in the 'settings' collection so it syncs via
// the same FSAVE/FDEL (localStorage or Firebase) path as everything else —
// each deployment/company keeps its own settings doc, so one company's
// branding is never visible in another company's copy of the app.
// ═══════════════════════════════════════════════
// ═══════════════════════════════════════════════
// i18n — translation infrastructure. Currently wired up for the Login page
// only (per the request that triggered this); every other screen in the app
// still has hardcoded English strings. Extending this to the rest of the app
// means wrapping each hardcoded string in t('key') and adding the key to the
// three dictionaries below — the plumbing (persistence, switching, RTL-safe
// rendering) is ready for that, it just hasn't been done screen-by-screen yet.
// ═══════════════════════════════════════════════
const I18N={
  en:{
    tagline:"Business. Simplified.",
    subtitle:"Sign in to continue",
    label_email:"Email",
    label_password:"Password",
    remember_me:"Remember me",
    forgot_password:"Forgot password?",
    signin_button:"🔐 Sign In",
    signin_loading:"Signing in...",
    welcome_message:"Create your company and start working in minutes.",
    divider_or:"or",
    new_company_prompt:"New company?",
    create_account_link:"Create your account →",
    team_invite_prompt:"Have a team invite?",
    join_company_link:"Join your company →",
    need_help:"💬 Need Help? Chat on WhatsApp",
    err_missing_fields:"Please enter both email and password."
  },
  roman:{
    tagline:"Business. Aasan Tareeqe Se.",
    subtitle:"Jaari rakhne ke liye sign in karein",
    label_email:"Email",
    label_password:"Password",
    remember_me:"Mujhe yaad rakho",
    forgot_password:"Password bhool gaye?",
    signin_button:"🔐 Sign In",
    signin_loading:"Sign in ho raha hai...",
    welcome_message:"Apni company banayein aur kuch hi minute mein kaam shuru karein.",
    divider_or:"ya",
    new_company_prompt:"Nayi company?",
    create_account_link:"Apna account banayein →",
    team_invite_prompt:"Team invite mila hai?",
    join_company_link:"Apni company join karein →",
    need_help:"💬 Madad chahiye? WhatsApp par chat karein",
    err_missing_fields:"Email aur password dono darj karein."
  },
  ur:{
    tagline:"کاروبار۔ آسان۔",
    subtitle:"جاری رکھنے کے لیے سائن اِن کریں",
    label_email:"ای میل",
    label_password:"پاس ورڈ",
    remember_me:"مجھے یاد رکھیں",
    forgot_password:"پاس ورڈ بھول گئے؟",
    signin_button:"🔐 سائن اِن",
    signin_loading:"سائن اِن ہو رہا ہے...",
    welcome_message:"اپنی کمپنی بنائیں اور چند منٹوں میں کام شروع کریں۔",
    divider_or:"یا",
    new_company_prompt:"نئی کمپنی؟",
    create_account_link:"اپنا اکاؤنٹ بنائیں ←",
    team_invite_prompt:"ٹیم انوائٹ ملا ہے؟",
    join_company_link:"اپنی کمپنی جوائن کریں ←",
    need_help:"💬 مدد چاہیے؟ واٹس ایپ پر چیٹ کریں",
    err_missing_fields:"براہ کرم ای میل اور پاس ورڈ دونوں درج کریں۔"
  }
};
let CURRENT_LANG=localStorage.getItem('mk_lang')||'en';
function t(key){ return (I18N[CURRENT_LANG]&&I18N[CURRENT_LANG][key]) || I18N.en[key] || key; }
function setLang(lang){
  if(!I18N[lang])return;
  CURRENT_LANG=lang;
  localStorage.setItem('mk_lang',lang);
  applyI18nTexts();
}
// Applies t(key) to every element carrying data-i18n, without a page reload.
// Urdu text gets dir="auto" per-element (correct RTL rendering for that one
// string) without flipping the overall page layout to RTL — the login page's
// layout, spacing, and button positions stay exactly as approved.
function applyI18nTexts(){
  document.querySelectorAll('[data-i18n]').forEach(el=>{
    const key=el.getAttribute('data-i18n');
    el.textContent=t(key);
    el.setAttribute('dir', CURRENT_LANG==='ur' ? 'rtl' : 'auto');
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{
    el.placeholder=t(el.getAttribute('data-i18n-placeholder'));
  });
  document.querySelectorAll('.lang-btn').forEach(b=>{
    b.classList.toggle('active', b.getAttribute('data-lang')===CURRENT_LANG);
  });
}

const APP_VERSION='1.0.0';
// Platform support contact — the platform owner should replace this with
// their real WhatsApp Business number before going live (country code, no + or spaces).
const SUPPORT_WHATSAPP_NUMBER='920000000000';

// Maps Firebase Auth error codes (and our own app-level states) to clear,
// actionable messages — never a bare "Login failed."
function authErrorMessage(e){
  const code=e&&e.code||'';
  const map={
    'auth/wrong-password':'Incorrect email or password. Please check and try again.',
    'auth/user-not-found':'Incorrect email or password. Please check and try again.',
    'auth/invalid-credential':'Incorrect email or password. Please check and try again.',
    'auth/invalid-email':"That doesn't look like a valid email address.",
    'auth/user-disabled':'Your account is temporarily suspended. Please contact your company administrator.',
    'auth/too-many-requests':'Too many login attempts. Please wait a few minutes and try again.',
    'auth/network-request-failed':'Network connection lost. Please check your internet and try again.',
    'auth/email-already-in-use':'An account with this email already exists — try signing in instead.',
    'auth/weak-password':'Please choose a stronger password (at least 6 characters).'
  };
  return map[code] || 'Unexpected error. Please try again later.';
}

// Opens WhatsApp with a pre-filled support message including useful context
// for whoever answers — company, email, page, app version, browser, OS.
function openWhatsAppHelp(){
  // Open synchronously, in direct response to the click — browsers block
  // window.open() calls that happen after an `await`, so we grab the tab
  // immediately and navigate it once we have the real support number.
  const winRef=window.open('','_blank');
  const b=(typeof getBrand==='function')?getBrand():{name:''};
  const signedIn=!!(window.CURRENT_MEMBER);
  const email=signedIn?(window.CURRENT_MEMBER.email||''):(document.getElementById('liEmail')?.value?.trim()||'');
  const ua=navigator.userAgent||'';
  const browser=/Edg\//.test(ua)?'Edge':/Chrome\//.test(ua)?'Chrome':/Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Unknown';
  const os=/Windows/.test(ua)?'Windows':/Mac OS/.test(ua)?'macOS':/Android/.test(ua)?'Android':/iPhone|iPad/.test(ua)?'iOS':/Linux/.test(ua)?'Linux':'Unknown';
  const lines=[
    'Hello,', signedIn?'I need help with Mobile Khata.':'I need help logging into Mobile Khata.',
    (signedIn&&b&&b.name)?`Company Name: ${b.name}`:null,
    email?`Email: ${email}`:null,
    `Current Page: ${signedIn?(window._view||'Dashboard'):'Login'}`,
    `App Version: ${APP_VERSION}`,
    `Browser: ${browser}`,
    `OS: ${os}`
  ].filter(Boolean).join('\n');
  const openWith=num=>{
    const url=`https://wa.me/${num}?text=${encodeURIComponent(lines)}`;
    if(winRef&&!winRef.closed)winRef.location.href=url; else window.open(url,'_blank');
  };
  // Always confirm against Firestore rather than trusting a possibly-stale
  // cache — this is one cheap read and correctness here matters more than saving it.
  if(window.fetchSupportNumberFresh){
    window.fetchSupportNumberFresh().then(num=>openWith(num||SUPPORT_WHATSAPP_NUMBER)).catch(()=>openWith((window.PLATFORM_CONFIG&&window.PLATFORM_CONFIG.supportWhatsapp)||SUPPORT_WHATSAPP_NUMBER));
  }else{
    openWith((window.PLATFORM_CONFIG&&window.PLATFORM_CONFIG.supportWhatsapp)||SUPPORT_WHATSAPP_NUMBER);
  }
}

const DEFAULT_BRAND={
  id:'branding',
  logo:'',                    // data URL
  name:'',                    // "" → shows "Business Workspace"
  tagline:'',
  description:'',
  ntn:'',
  strn:'',                    // STRN / GST / Tax Registration Number
  regNo:'',                   // Business Registration Number
  address:'', city:'', country:'', postalCode:'',
  phone:'', whatsapp:'', email:'', website:'',
  currency:'PKR',
  timezone:'Asia/Karachi',
  dateFormat:'DD-MMM-YYYY',
  financialYearStart:'07-01', // MM-DD
  stamp:'',                   // data URL — company stamp/seal image
  signature:'',                // data URL — authorized signature image
  docPrefix:''                 // e.g. "MAF" — blank means each doc type uses its own prefix (QT/DC/INV/STI/CB/PO)
};
const DEFAULT_THEME={
  id:'theme',
  primary:'#C9BDF2', secondary:'#B6A6EC', accent:'#F6B2B5',
  sidebar:'#C9BDF2', header:'#C9BDF2', background:'#F7F4FC', card:'#ffffff',
  buttonStyle:'solid',   // solid | outline | soft
  radius:'rounded',      // rounded | square
  fontFamily:'system',   // system | serif | mono
  mode:'light',          // light | dark
  compact:false
};
// Lightweight local cache so the login/loading screen can show correct branding
// even before Firebase has authenticated + synced (Firestore data isn't available pre-login).
// Browser-saved settings must never be shared between companies that log in on the same browser,
// so every company-specific local key carries the company id once we know it.
function mkKey(base){const c=window.CURRENT_COMPANY_ID;return c?base+'_'+c:base;}
const BCACHE={g:k=>{try{return JSON.parse(localStorage.getItem(mkKey('mk_cache_'+k))||'null');}catch{return null;}},s:(k,v)=>{try{const j=JSON.stringify(v);localStorage.setItem(mkKey('mk_cache_'+k),j);if(!window.CURRENT_COMPANY_ID)return;localStorage.setItem('mk_cache_'+k,j);}catch{}}};
function getBrand(){const db=window.DB||STATE;const d=(db.settings||[]).find(s=>s.id==='branding')||BCACHE.g('branding');return{...DEFAULT_BRAND,...(d||{})};}
function getTheme(){const db=window.DB||STATE;const d=(db.settings||[]).find(s=>s.id==='theme')||BCACHE.g('theme');return{...DEFAULT_THEME,...(d||{})};}
async function saveBrand(patch){const b={...getBrand(),...patch,id:'branding',updatedAt:new Date().toISOString()};const ok=await window.FSAVE('settings',b);if(ok){BCACHE.s('branding',b);applyBranding();}return ok?b:null;}
async function saveTheme(patch){const t={...getTheme(),...patch,id:'theme',updatedAt:new Date().toISOString()};const ok=await window.FSAVE('settings',t);if(ok){BCACHE.s('theme',t);applyTheme();}return ok?t:null;}
// Backward-compatible accessor used by print/document templates — reads live branding.
function BRAND(){
  const b=getBrand();
  return{
    name:b.name||'Business Workspace',
    tagline:b.tagline||'',
    subtitle:b.description||'',
    address:[b.address,b.city,b.country,b.postalCode].filter(Boolean).join(', '),
    tel:b.phone||'',
    mobile:b.whatsapp||'',
    email:b.email||'',
    website:b.website||'',
    ntn:b.ntn||'',
    gst:b.strn||'',
    regNo:b.regNo||'',
    logo:b.logo||'',
    currency:b.currency||'PKR'
  };
}
const FONT_STACKS={
  system:"-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  serif:"Georgia, 'Times New Roman', serif",
  mono:"'SF Mono', 'Courier New', monospace"
};
// Dark text on light (pastel) colours, white text on dark colours.
function onColor(hex){
  const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||'').trim());
  if(!m)return'#2F2945';
  const n=parseInt(m[1],16),c=[n>>16&255,n>>8&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});
  return(0.2126*c[0]+0.7152*c[1]+0.0722*c[2])>0.36?'#2F2945':'#fff';
}
function applyTheme(){
  const t=getTheme();
  const r=document.documentElement.style;
  r.setProperty('--on-primary',onColor(t.primary)); r.setProperty('--on-accent',onColor(t.accent));
  r.setProperty('--navy',t.primary); r.setProperty('--navy2',t.secondary);
  r.setProperty('--red',t.accent);   r.setProperty('--gold',t.accent);
  r.setProperty('--sidebar',t.sidebar); r.setProperty('--header',t.header);
  r.setProperty('--bg',t.background);   r.setProperty('--card',t.card);
  r.setProperty('--font',FONT_STACKS[t.fontFamily]||FONT_STACKS.system);
  document.body.classList.toggle('theme-dark',t.mode==='dark');
  document.body.classList.toggle('theme-compact',!!t.compact);
  document.body.classList.toggle('theme-square-radius',t.radius==='square');
  document.body.classList.toggle('theme-btn-outline',t.buttonStyle==='outline');
  document.body.classList.toggle('theme-btn-soft',t.buttonStyle==='soft');
}
// Repaint every static piece of chrome (title, login, navbar) with current branding.
function applyBranding(){
  const b=BRAND();
  const signedIntoCompany=!!(window.CURRENT_COMPANY_ID);
  document.title=signedIntoCompany?`${b.name} — Business Suite`:`Mobile Khata — Business. Simplified.`;
  const metaTitle=document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if(metaTitle)metaTitle.setAttribute('content',(signedIntoCompany?b.name:'Mobile Khata').slice(0,24));
  const logoHTML=b.logo?`<img src="${b.logo}" style="width:36px;height:36px;object-fit:contain;border-radius:6px;">`:defaultLogoSVG(36);
  // Note: the login screen intentionally keeps its own static "Mobile Khata" branding
  // (see #loginTitle/#loginLogo in the HTML) — it's shared by every company
  // before they've signed in, so it shows the platform's identity, not any one
  // tenant's. Per-company branding only applies once inside that company's
  // own workspace (navbar, documents, PDFs, etc.), below.
  const nlw=document.getElementById('navLogoWrap'); if(nlw)nlw.innerHTML=logoHTML;
  const ntext=document.getElementById('navLogoText'); if(ntext)ntext.textContent=b.name;
  const nsub=document.getElementById('navLogoSub'); if(nsub)nsub.textContent=b.tagline;
  const wt=document.getElementById('wizLogo'); if(wt)wt.innerHTML=defaultLogoSVG(52);
}
function defaultLogoSVG(size){
  return`<svg width="${size}" height="${size}" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="18" fill="var(--navy)"/><path d="M24 68V32l13 19 13-19v36M62 32v36M79 32L63 51l16 17" stroke="var(--on-primary)" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const TAX_OPT=[0,5,8,10,12,16,17,18,19,20];
const STATUS={
  Quotation:["Draft","Sent","Approved","Rejected"],
  Challan:["Pending","Dispatched","Delivered","Invoiced"],
  Invoice:["Draft","Sent","Unpaid","Partial","Paid"],
  SalesTaxInvoice:["Draft","Sent","Unpaid","Partial","Paid"],
  CommercialBill:["Draft","Sent","Unpaid","Partial","Paid"],
  Purchase:["Draft","Ordered","GRN Received","Paid"]
};

// Document numbering: {PREFIX}-{sequence}-{YY}. PREFIX is either the company's
// own custom prefix (Company Settings → Document Number Prefix) if they set
// one, or each document type's own natural prefix (QT/DC/INV/STI/CB/PO) —
// never a hardcoded company-specific string.
function genDocNum(typePrefix,commit){
  const yy=String(new Date().getFullYear()).slice(-2);
  const key='mk_cnt_'+typePrefix; // counter stays keyed per doc-type regardless of display prefix
  const displayPrefix=(getBrand().docPrefix||typePrefix).toUpperCase();
  const db=window.DB||STATE;
  const colMap={QT:'quotations',DC:'challans',INV:'invoices',STI:'salestaxinvoices',CB:'commercialbills',PO:'purchases',GRN:'purchases',PMT:'payments'};
  const col=colMap[typePrefix]||'';
  let maxN=parseInt(localStorage.getItem(key)||'1000');
  // Scan existing docs to find highest number (prevents duplicate after Firebase sync)
  if(col&&db[col]){
    const esc2=displayPrefix.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const re=new RegExp('^'+esc2+'-(\\d+)-\\d+');
    db[col].forEach(doc2=>{
      const m=String(doc2.number||'').match(re);
      if(m){const n=parseInt(m[1]);if(n>maxN)maxN=n;}
    });
  }
  const next=maxN+1;
  // Only persist (consume) the number when actually saving the document — merely
  // opening a New/Convert form must only PREVIEW the next number, never skip it.
  if(commit)localStorage.setItem(key,next);
  return `${displayPrefix}-${next}-${yy}`;
}
// Reserve the next document number from the server-side counter at the moment
// of a real save. If another device took the previewed number meanwhile, the
// document is quietly given the next free one (and the user is told).
async function reserveNumberFor(typePrefix,doc2){
  const m=String(doc2.number||'').match(/-(\d+)-(\d+)$/);
  const previewN=m?parseInt(m[1]):null;
  const floor=previewN!==null?previewN-1:0;
  let n=null;
  try{n=window.reserveDocNumber?await window.reserveDocNumber(typePrefix,floor):null;}catch{n=null;}
  if(n===null){genDocNum(typePrefix,true);return;} // offline / demo: local counter as before
  localStorage.setItem('mk_cnt_'+typePrefix,n);
  if(previewN!==null&&n!==previewN){
    const yy=String(new Date().getFullYear()).slice(-2);
    const displayPrefix=(getBrand().docPrefix||typePrefix).toUpperCase();
    doc2.number=`${displayPrefix}-${n}-${yy}`;
    toast('ℹ️ Number '+doc2.number+' assigned (the previous number was just used on another device)');
  }
}
function genId(prefix){
  // For docs use custom numbering; for parties/products/payments use random.
  // 'PMT' deliberately excluded — payments have no displayed sequential
  // number anywhere in the UI, and nothing in the app ever commits a PMT
  // counter, so routing it through genDocNum() meant every payment got the
  // exact same uncommitted "preview" id and silently overwrote the last one.
  if(['QT','DC','INV','STI','CB','PO','GRN'].includes(prefix)) return genDocNum(prefix);
  const u=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID().replace(/-/g,'').slice(0,8).toUpperCase():Math.random().toString(36).slice(2,10).toUpperCase();
  return `${prefix}-${u}`;
}

const today=()=>new Date().toISOString().slice(0,10);

// ═══════════════════════════════════════════════
// ROLES & PERMISSIONS — driven by the signed-in user's REAL company role
// (companies/{companyId}/members/{uid}.role, set by boot() in the auth
// module and mirrored to window.CURRENT_MEMBER). This is a UI convenience
// layer only — the actual enforcement lives in firestore.rules, and this
// table is deliberately kept identical to the roleCanWrite() matrix there.
// There is no local PIN/password role switch anymore: your role comes from
// your account, not from a shared password typed into a dialog.
// ═══════════════════════════════════════════════
const ROLE_LABELS={owner:'Owner',admin:'Admin',sales:'Sales',accounts:'Accounts',warehouse:'Warehouse',viewer:'Viewer'};
// module key -> 'w' (read+write) | 'r' (read-only) | absent (no access at all, tab hidden)
// GENERATED — DO NOT HAND-EDIT. Source of truth is role-permissions.json.
// Run `node generate-rules.js` after changing that file to regenerate this
// block (and the matching roleCanWrite() in firestore.rules).
/* ROLE_PERMS:START */
const ROLE_PERMS={
  owner:{'*':'w'},
  admin:{'*':'w'},
  sales:{'dashboard':'r','quotations':'w','challans':'w','invoices':'w','parties':'w','products':'r','payments':'w','reports':'r','ledger':'r'},
  accounts:{'dashboard':'r','quotations':'r','challans':'r','invoices':'w','salestax':'w','commercial':'w','purchases':'w','parties':'w','products':'r','payments':'w','expenses':'w','bank':'w','reports':'r','ledger':'w','audit':'r'},
  warehouse:{'dashboard':'r','challans':'w','purchases':'w','parties':'r','products':'w','reports':'r'},
  viewer:{'*':'r'}
};
/* ROLE_PERMS:END */
// Maps a saveForm()/docList() document `type` string to its permission module key.
const DOC_TYPE_MODULE={Quotation:'quotations',Challan:'challans',Invoice:'invoices',SalesTaxInvoice:'salestax',CommercialBill:'commercial',Purchase:'purchases'};

function myRole(){
  if(localStorage.getItem('mk_demo')==='1')return'owner'; // single-user local sandbox = full access
  return (window.CURRENT_MEMBER&&window.CURRENT_MEMBER.role)||'viewer';
}
function myDisplayName(){
  if(localStorage.getItem('mk_demo')==='1')return'Demo Owner';
  return (window.CURRENT_MEMBER&&(window.CURRENT_MEMBER.name||window.CURRENT_MEMBER.email))||'—';
}
function permFor(moduleKey){
  const map=ROLE_PERMS[myRole()]||{};
  return map[moduleKey]||map['*']||'';
}
function canView(moduleKey){ if(planBlocksModule(moduleKey))return false; const p=permFor(moduleKey); return p==='w'||p==='r'; }
function canWrite(moduleKey){ if(planBlocksModule(moduleKey))return false; return permFor(moduleKey)==='w'; }

// Toggle a password input between hidden/visible text, and flip the eye icon.
function togglePass(id,btn){const el=document.getElementById(id);if(!el)return;const hidden=el.type==='password';el.type=hidden?'text':'password';if(btn)btn.textContent=hidden?'🙈':'👁️';}

// Any item typed into a document (Quotation/Challan/Invoice/...) that doesn't already
// match an existing product by name gets added to Products automatically, so the
// catalog stays up to date without a separate manual step.
function autoAddNewProducts(items,rateField){
  if(!canWrite('products'))return; // silently skip if this role can't write products
  const db=window.DB||STATE;
  (items||[]).forEach(it=>{
    const nm=cleanText(it.description||'').trim();
    if(!nm)return;
    const exists=(db.products||[]).some(p=>String(p.name||'').trim().toLowerCase()===nm.toLowerCase());
    if(exists)return;
    const rate=(+it[rateField]||0);
    window.FSAVE('products',{id:genId('PRD'),name:nm,unit:cleanText(it.unit||'')||'Pcs',
      saleRate:rateField==='rate'?rate:0, purchaseRate:rateField==='rate'?0:rate,
      stock:0,minStock:5,category:'',updatedAt:new Date().toISOString()});
  });
}
// Delete is deliberately global (owner/admin only, every module) — matches firestore.rules exactly.
function canDelete(){ const r=myRole(); return r==='owner'||r==='admin'; }
// Shared delete handler — confirms, checks permission, AWAITS the actual
// Firestore result, and only logs/re-renders on genuine success. Replaces
// several inline onclick handlers that used to fire-and-forget FDEL().
async function confirmAndDelete(col,id,label){
  if(!confirm('Delete?'))return;
  if(!canDelete()){toast('⛔ Only Owner/Admin can delete');return;}
  const ok=await window.FDEL(col,id);
  if(!ok)return;
  if(label)addAudit('DELETE',col,label,'');
  renderApp();
}
// True "admin-tier" actions (company settings, theme, backup restore, renumbering, audit log clearing).
function isAdmin(){ const r=myRole(); return r==='owner'||r==='admin'; }

function requirePerm(moduleKey,action){
  const ok = action==='delete' ? canDelete() : canWrite(moduleKey);
  if(!ok){ toast(`⛔ Your role (${ROLE_LABELS[myRole()]||myRole()}) can't ${action==='delete'?'delete':'save'} this.`); return false; }
  return true;
}
function requireAdmin(action) {
  if (!isAdmin()) { toast('⛔ Owner/Admin access required — cannot ' + action); return false; }
  return true;
}

// ═══════════════════════════════════════════════
// FIX #3: AUDIT LOG
// ═══════════════════════════════════════════════
const MAX_AUDIT = 200;
function getAuditLog() {
  try { return JSON.parse(localStorage.getItem(mkKey('mk_audit')) || '[]'); } catch { return []; }
}
function addAudit(action, col, docNum, extra) {
  const log = getAuditLog();
  const entry={
    ts: new Date().toISOString(),
    user: myDisplayName(),
    role: myRole(),
    action, col,
    doc: docNum || '',
    extra: extra || ''
  };
  log.unshift(entry);
  if (log.length > MAX_AUDIT) log.splice(MAX_AUDIT);
  localStorage.setItem(mkKey('mk_audit'), JSON.stringify(log));
  window.logAuditToFirestore?.(entry); // best-effort server-side mirror, never blocks the UI
}

// ═══════════════════════════════════════════════
// FIX #1: EXPORT / BACKUP / RESTORE
// ═══════════════════════════════════════════════
// ═══ IMPORT FROM CSV / EXCEL ═══
// Flat, single-row-per-record collections only (Customers/Suppliers/Products/
// Payments/Expenses/Bank Accounts). Multi-line documents (Quotations,
// Invoices, Purchases...) aren't supported here — each of those needs a
// document header plus multiple line items, which a flat spreadsheet row
// can't represent without extra grouping logic this doesn't do.
const IMPORT_SCHEMAS={
  customers:{label:'Customers',permModule:'parties',fields:[
    {key:'name',label:'Name',required:true},{key:'phone',label:'Phone'},{key:'ntn',label:'NTN / STRN'},
    {key:'address',label:'Address'},{key:'email',label:'Email'}
  ]},
  suppliers:{label:'Suppliers',permModule:'parties',fields:[
    {key:'name',label:'Name',required:true},{key:'phone',label:'Phone'},{key:'ntn',label:'NTN / STRN'},
    {key:'address',label:'Address'},{key:'email',label:'Email'}
  ]},
  products:{label:'Products',permModule:'products',fields:[
    {key:'name',label:'Name',required:true},{key:'unit',label:'Unit'},
    {key:'saleRate',label:'Sale Rate',numeric:true},{key:'purchaseRate',label:'Purchase Rate',numeric:true},
    {key:'stock',label:'Stock',numeric:true},{key:'minStock',label:'Min Stock',numeric:true},{key:'category',label:'Category'}
  ]},
  payments:{label:'Payments',permModule:'payments',fields:[
    {key:'type',label:'Type (received/paid)',required:true},{key:'date',label:'Date (YYYY-MM-DD)'},
    {key:'amount',label:'Amount',required:true,numeric:true},{key:'partyName',label:'Party Name'},
    {key:'invoiceRef',label:'Reference (text)'},{key:'method',label:'Method'},{key:'notes',label:'Notes'}
  ]},
  expenses:{label:'Expenses',permModule:'expenses',fields:[
    {key:'date',label:'Date (YYYY-MM-DD)'},{key:'category',label:'Category'},{key:'description',label:'Description',required:true},
    {key:'paidTo',label:'Paid To'},{key:'amount',label:'Amount',required:true,numeric:true},{key:'method',label:'Method'},{key:'notes',label:'Notes'}
  ]},
  bankaccounts:{label:'Bank Accounts',permModule:'bank',fields:[
    {key:'name',label:'Account Name',required:true},{key:'bank',label:'Bank'},
    {key:'accountNo',label:'Account Number'},{key:'balance',label:'Balance',numeric:true},{key:'notes',label:'Notes'}
  ]},
  // ── Multi-line documents ── each row is ONE line item; rows sharing the same
  // "Document Group" value are combined into a single document with multiple
  // items. Leave Document Group blank to make every row its own one-item document.
  quotations:{label:'Quotations (with items)',isDocument:true,docType:'Quotation',collection:'quotations',prefix:'QT',permModule:'quotations',partyField:'customerName',fields:[
    {key:'groupKey',label:'Document Group (blank = one item per document)'},{key:'date',label:'Date (YYYY-MM-DD)'},
    {key:'partyName',label:'Customer Name',required:true},{key:'partyAddress',label:'Customer Address'},
    {key:'partyPhone',label:'Customer Phone'},{key:'partyNtn',label:'Customer NTN'},
    {key:'description',label:'Item Description',required:true},{key:'unit',label:'Item Unit'},
    {key:'qty',label:'Item Qty',required:true,numeric:true},{key:'rate',label:'Item Rate',required:true,numeric:true},
    {key:'status',label:'Status (optional)'},{key:'notes',label:'Notes'}
  ]},
  invoices:{label:'Invoices (with items)',isDocument:true,docType:'Invoice',collection:'invoices',prefix:'INV',permModule:'invoices',partyField:'customerName',fields:[
    {key:'groupKey',label:'Document Group (blank = one item per document)'},{key:'date',label:'Date (YYYY-MM-DD)'},
    {key:'partyName',label:'Customer Name',required:true},{key:'partyAddress',label:'Customer Address'},
    {key:'partyPhone',label:'Customer Phone'},{key:'partyNtn',label:'Customer NTN'},
    {key:'description',label:'Item Description',required:true},{key:'unit',label:'Item Unit'},
    {key:'qty',label:'Item Qty',required:true,numeric:true},{key:'rate',label:'Item Rate',required:true,numeric:true},
    {key:'status',label:'Status (optional)'},{key:'notes',label:'Notes'}
  ]},
  purchases:{label:'Purchase Orders (with items)',isDocument:true,docType:'Purchase',collection:'purchases',prefix:'PO',permModule:'purchases',partyField:'supplierName',fields:[
    {key:'groupKey',label:'Document Group (blank = one item per document)'},{key:'date',label:'Date (YYYY-MM-DD)'},
    {key:'partyName',label:'Supplier Name',required:true},{key:'partyAddress',label:'Supplier Address'},
    {key:'partyPhone',label:'Supplier Phone'},{key:'partyNtn',label:'Supplier NTN'},
    {key:'description',label:'Item Description',required:true},{key:'unit',label:'Item Unit'},
    {key:'qty',label:'Item Qty',required:true,numeric:true},{key:'rate',label:'Item Rate',required:true,numeric:true},
    {key:'status',label:'Status (optional)'},{key:'notes',label:'Notes'}
  ]},
  challans:{label:'Delivery Challans (with items)',isDocument:true,docType:'Challan',collection:'challans',prefix:'DC',permModule:'challans',partyField:'customerName',fields:[
    {key:'groupKey',label:'Document Group (blank = one item per document)'},{key:'date',label:'Date (YYYY-MM-DD)'},
    {key:'partyName',label:'Customer Name',required:true},{key:'partyAddress',label:'Customer Address'},
    {key:'partyPhone',label:'Customer Phone'},{key:'partyNtn',label:'Customer NTN'},
    {key:'description',label:'Item Description',required:true},{key:'unit',label:'Item Unit'},
    {key:'qty',label:'Item Qty',required:true,numeric:true},{key:'rate',label:'Item Rate',numeric:true},
    {key:'status',label:'Status (optional)'},{key:'notes',label:'Notes'}
  ]},
  salestaxinvoices:{label:'Sales Tax Invoices (with items)',isDocument:true,docType:'SalesTaxInvoice',collection:'salestaxinvoices',prefix:'STI',permModule:'salestax',partyField:'customerName',fields:[
    {key:'groupKey',label:'Document Group (blank = one item per document)'},{key:'date',label:'Date (YYYY-MM-DD)'},
    {key:'partyName',label:'Customer Name',required:true},{key:'partyAddress',label:'Customer Address'},
    {key:'partyPhone',label:'Customer Phone'},{key:'partyNtn',label:'Customer NTN'},
    {key:'description',label:'Item Description',required:true},{key:'unit',label:'Item Unit'},
    {key:'qty',label:'Item Qty',required:true,numeric:true},{key:'rate',label:'Item Rate',required:true,numeric:true},
    {key:'status',label:'Status (optional)'},{key:'notes',label:'Notes'}
  ]},
  commercialbills:{label:'Commercial Bills (with items)',isDocument:true,docType:'CommercialBill',collection:'commercialbills',prefix:'CB',permModule:'commercial',partyField:'customerName',fields:[
    {key:'groupKey',label:'Document Group (blank = one item per document)'},{key:'date',label:'Date (YYYY-MM-DD)'},
    {key:'partyName',label:'Customer Name',required:true},{key:'partyAddress',label:'Customer Address'},
    {key:'partyPhone',label:'Customer Phone'},{key:'partyNtn',label:'Customer NTN'},
    {key:'description',label:'Item Description',required:true},{key:'unit',label:'Item Unit'},
    {key:'qty',label:'Item Qty',required:true,numeric:true},{key:'rate',label:'Item Rate',required:true,numeric:true},
    {key:'status',label:'Status (optional)'},{key:'notes',label:'Notes'}
  ]}
};
// Word fragments that strongly suggest a sheet/file is a given type — checked
// against the sheet name (Excel) or filename (CSV) before falling back to
// scoring the column headers against each schema.
const IMPORT_TYPE_HINTS={
  customers:['customer','client'],
  suppliers:['supplier','vendor'],
  products:['product','item','inventory','stock'],
  payments:['payment'],
  expenses:['expense'],
  bankaccounts:['bank'],
  quotations:['quotation','quote'],
  challans:['challan'],
  salestaxinvoices:['salestax','gsttax','taxinvoice'],
  commercialbills:['commercial'],
  invoices:['invoice'],
  purchases:['purchase','po']
};
let _importBatches=[],_importFileName='';

function openImportModal(){
  _importBatches=[];_importFileName='';
  openMod(`<div id="impBody">${renderImportModalBody()}</div>`);
}
function renderImportBody(){
  const el=document.getElementById('impBody');
  if(el)el.innerHTML=renderImportModalBody();
}
function renderImportModalBody(){
  if(_importBatches.length===0){
    return `<div class="mh"><div class="mt">📥 Import from Excel / CSV</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
    <div class="fld"><label class="lbl">Choose a .csv or .xlsx file</label>
      <input type="file" class="inp" accept=".csv,.xlsx,.xls" onchange="handleImportFile(this)">
      <p style="font-size:11px;color:var(--muted);margin-top:6px;">Upload anything — Customers, Products, Payments, Quotations, whatever you've got. We'll work out what's in it automatically. If your Excel file has several sheets (e.g. one for Customers, one for Products), all of them import together in one go.</p>
    </div>`;
  }
  return renderImportSummary();
}
function renderImportSummary(){
  const totalRows=_importBatches.reduce((s,b)=>s+b.rows.length,0);
  return `<div class="mh"><div class="mt">📥 Import from Excel / CSV</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  <p style="font-size:12px;color:var(--muted);margin-bottom:12px;">📄 <strong>${esc(_importFileName)}</strong> — found ${_importBatches.length} sheet${_importBatches.length!==1?'s':''} of data. We've guessed what each one is below — change the dropdown if any guess looks wrong.</p>
  ${_importBatches.map((b,i)=>renderImportBatchCard(b,i)).join('')}
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
    <button class="btn bg" onclick="_importBatches=[];renderImportBody();">← Choose different file</button>
    <button class="btn bp" onclick="runImportAll()">📥 Import All (${totalRows} row${totalRows!==1?'s':''})</button>
  </div>`;
}
function renderImportBatchCard(b,i){
  const schema=IMPORT_SCHEMAS[b.type];
  const mappedCount=schema.fields.filter(f=>b.mapping[f.key]!=='-1').length;
  const simpleKeys=Object.entries(IMPORT_SCHEMAS).filter(([,s])=>!s.isDocument);
  const docKeys=Object.entries(IMPORT_SCHEMAS).filter(([,s])=>s.isDocument);
  return `<div class="card" style="margin-bottom:10px;padding:12px;">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <div>
        <div style="font-weight:700;font-size:13px;">${b.sheetName?esc(b.sheetName):esc(_importFileName)}</div>
        <div style="font-size:11px;color:var(--muted);">${b.rows.length} row${b.rows.length!==1?'s':''} · ${mappedCount}/${schema.fields.length} fields matched${schema.isDocument?' (grouped into documents)':''}</div>
      </div>
      <select class="inp" style="max-width:220px;" onchange="changeImportBatchType(${i},this.value)">
        <optgroup label="Records">${simpleKeys.map(([k,s])=>`<option value="${k}" ${b.type===k?'selected':''}>${s.label}</option>`).join('')}</optgroup>
        <optgroup label="Documents (multi-item)">${docKeys.map(([k,s])=>`<option value="${k}" ${b.type===k?'selected':''}>${s.label}</option>`).join('')}</optgroup>
      </select>
    </div>
    <details style="margin-top:8px;">
      <summary style="font-size:11px;color:var(--ink);cursor:pointer;">Adjust column matching</summary>
      <div class="g2" style="margin-top:8px;">
        ${schema.fields.map(f=>`<div class="fld">
          <label class="lbl" style="font-size:10px;">${esc(f.label)}${f.required?' *':''}</label>
          <select class="inp" style="font-size:12px;padding:6px 8px;" onchange="setImportBatchMapping(${i},'${f.key}',this.value)">
            <option value="-1">— Don't import —</option>
            ${b.headers.map((h,hi)=>`<option value="${hi}" ${b.mapping[f.key]===String(hi)?'selected':''}>${esc(h||'Column '+(hi+1))}</option>`).join('')}
          </select>
        </div>`).join('')}
      </div>
    </details>
  </div>`;
}
function changeImportBatchType(i,newType){
  const b=_importBatches[i];
  b.type=newType;
  b.mapping=guessMappingFor(IMPORT_SCHEMAS[newType],b.headers);
  renderImportBody();
}
function setImportBatchMapping(i,fieldKey,val){
  _importBatches[i].mapping[fieldKey]=val;
}
function handleImportFile(input){
  const f=input.files[0];if(!f)return;
  _importFileName=f.name;
  const isExcel=/\.(xlsx|xls)$/i.test(f.name);
  const reader=new FileReader();
  reader.onload=e=>{
    try{
      const batches=[];
      if(isExcel){
        const wb=XLSX.read(e.target.result,{type:'array'});
        wb.SheetNames.forEach(sheetName=>{
          const ws=wb.Sheets[sheetName];
          const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
          if(!rows||rows.length<2)return; // empty/header-only sheet — skip silently
          const headers=rows[0]||[];
          const dataRows=rows.slice(1).filter(r=>r.some(c=>String(c||'').trim()!==''));
          if(dataRows.length===0)return;
          const type=detectImportType(headers,sheetName);
          batches.push({sheetName,headers,rows:dataRows,type,mapping:guessMappingFor(IMPORT_SCHEMAS[type],headers)});
        });
      }else{
        const rows=parseCSV(e.target.result);
        if(rows.length<2){toast('❌ Could not find any rows in that file.');return;}
        const headers=rows[0]||[];
        const dataRows=rows.slice(1).filter(r=>r.some(c=>String(c||'').trim()!==''));
        const type=detectImportType(headers,f.name);
        batches.push({sheetName:null,headers,rows:dataRows,type,mapping:guessMappingFor(IMPORT_SCHEMAS[type],headers)});
      }
      if(batches.length===0){toast('❌ Could not find any data in that file.');return;}
      _importBatches=batches;
      renderImportBody();
    }catch(err){toast('❌ Could not read that file: '+err.message);}
  };
  reader.onerror=()=>toast('⚠️ Could not read that file.');
  if(isExcel)reader.readAsArrayBuffer(f); else reader.readAsText(f);
}
// Simple CSV parser — handles quoted fields containing commas/newlines.
function parseCSV(text){
  const rows=[];let row=[],field='',inQuotes=false;
  for(let i=0;i<text.length;i++){
    const c=text[i],next=text[i+1];
    if(inQuotes){
      if(c==='"'&&next==='"'){field+='"';i++;}
      else if(c==='"'){inQuotes=false;}
      else field+=c;
    }else{
      if(c==='"')inQuotes=true;
      else if(c===','){row.push(field);field='';}
      else if(c==='\r'){/* skip */}
      else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
      else field+=c;
    }
  }
  if(field!==''||row.length){row.push(field);rows.push(row);}
  return rows.filter(r=>r.length>1||(r[0]||'').trim()!=='');
}
// Guesses which data type a sheet/file holds — first from its name (sheet
// name in Excel, filename for CSV), then by scoring its column headers
// against every schema and picking the best match. Customers vs Suppliers
// can't be told apart by columns alone (identical fields), so an
// unconfident guess falls back to Customers — the dropdown lets the user
// fix it in one click either way.
function detectImportType(headers,hintName){
  const hint=String(hintName||'').toLowerCase().replace(/[^a-z]/g,'');
  for(const[key,words] of Object.entries(IMPORT_TYPE_HINTS)){
    if(words.some(w=>hint.includes(w)))return key;
  }
  const headerSet=(headers||[]).map(h=>String(h||'').toLowerCase().trim()).filter(Boolean);
  let best=null,bestScore=0;
  Object.entries(IMPORT_SCHEMAS).forEach(([key,schema])=>{
    let score=0;
    schema.fields.forEach(f=>{
      const hit=headerSet.some(h=>h===f.key.toLowerCase()||h===f.label.toLowerCase()||h.includes(f.key.toLowerCase())||f.label.toLowerCase().includes(h));
      if(hit)score+=f.required?2:1;
    });
    if(score>bestScore){bestScore=score;best=key;}
  });
  return best||'customers';
}
// Loosely match column headers to one schema's fields by name — used both
// for the initial auto-guess and whenever the user overrides a batch's type.
function guessMappingFor(schema,headers){
  const hs=(headers||[]).map(h=>String(h||'').toLowerCase().trim());
  const mapping={};
  schema.fields.forEach(f=>{
    const idx=hs.findIndex(h=>h===f.key.toLowerCase()||h===f.label.toLowerCase()||h.includes(f.key.toLowerCase())||f.label.toLowerCase().includes(h));
    mapping[f.key]=idx>=0?String(idx):'-1';
  });
  return mapping;
}
async function runImportAll(){
  let totalOk=0,totalSkipped=0,anyPermDenied=false;
  const prefixMap={bankaccounts:'BNK',customers:'PTY',suppliers:'PTY',products:'PRD',payments:'PMT',expenses:'EXP'};
  for(const b of _importBatches){
    const schema=IMPORT_SCHEMAS[b.type];
    if(!canWrite(schema.permModule)){anyPermDenied=true;continue;}
    const result=schema.isDocument?await runImportDocumentBatch(schema,b):await runImportFlatBatch(b.type,schema,b,prefixMap);
    totalOk+=result.ok;totalSkipped+=result.skipped;
  }
  if(anyPermDenied)toast("⚠️ Some sheets were skipped — your role can't import that data type.");
  addAudit('IMPORT','multiple','',`${totalOk} imported from ${_importFileName}${totalSkipped?`, ${totalSkipped} skipped`:''}`);
  toast(`✅ Imported ${totalOk} record${totalOk!==1?'s':''}${totalSkipped?`, skipped ${totalSkipped} (missing required field or save failed)`:''}`);
  closeMod();renderApp();
}
async function runImportFlatBatch(type,schema,batch,prefixMap){
  const getVal=(row,key)=>{
    const idx=batch.mapping[key];
    if(idx===undefined||idx==='-1')return'';
    const v=row[+idx];
    return v===undefined||v===null?'':String(v).trim();
  };
  // NOT genId() here — for prefixes like 'PMT' it routes through genDocNum()
  // WITHOUT committing, which returns the same preview id on every call in a
  // tight loop. That silently collapsed an entire batch of imported Payments
  // into a single overwritten Firestore document. Bulk import always needs a
  // genuinely unique id per row.
  const uniqueId=(prefix)=>{
    const u=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID().replace(/-/g,'').slice(0,10).toUpperCase():(Date.now().toString(36)+Math.random().toString(36).slice(2,8)).toUpperCase();
    return `${prefix}-${u}`;
  };
  const toSave=[];
  let skipped=0;
  batch.rows.forEach(row=>{
    const rec={id:uniqueId(prefixMap[type]||'REC'),updatedAt:new Date().toISOString()};
    let missingRequired=false;
    schema.fields.forEach(f=>{
      const val=getVal(row,f.key);
      if(f.required&&!val)missingRequired=true;
      rec[f.key]=f.numeric?(parseFloat(val)||0):cleanText(val);
    });
    if(missingRequired)skipped++; else toSave.push(rec);
  });
  // Write in parallel chunks (not all 300+ at once, not fully one-at-a-time either)
  // — meaningfully faster for large imports without overwhelming Firestore.
  let ok=0;
  const CHUNK=15;
  for(let i=0;i<toSave.length;i+=CHUNK){
    const results=await Promise.all(toSave.slice(i,i+CHUNK).map(rec=>window.FSAVE(type,rec)));
    results.forEach(saved=>saved?ok++:skipped++);
  }
  return{ok,skipped};
}
// Multi-line document import (Quotations/Invoices/Purchase Orders): rows
// sharing the same "Document Group" value become one document with multiple
// line items; rows with no group value each become their own single-item document.
async function runImportDocumentBatch(schema,batch){
  const getVal=(row,key)=>{
    const idx=batch.mapping[key];
    if(idx===undefined||idx==='-1')return'';
    const v=row[+idx];
    return v===undefined||v===null?'':String(v).trim();
  };
  const groups=[];const groupIndex={};
  batch.rows.forEach((row,i)=>{
    const gk=getVal(row,'groupKey');
    const key=gk||`__row_${i}`; // blank group => standalone one-item document
    if(!(key in groupIndex)){groupIndex[key]=groups.length;groups.push([]);}
    groups[groupIndex[key]].push(row);
  });
  // Build every document object first, sequentially — genDocNum() reads and
  // increments a shared counter, so generating numbers concurrently would
  // hand out duplicates. This part is pure local computation (no network),
  // so it's fast regardless of how many documents there are.
  let skipped=0;
  const toSave=[];
  for(const rows of groups){
    const first=rows[0];
    const partyName=cleanText(getVal(first,'partyName'));
    if(!partyName){skipped++;continue;}
    const items=rows.map(row=>({
      description:cleanText(getVal(row,'description')),
      unit:cleanText(getVal(row,'unit')),
      qty:parseFloat(getVal(row,'qty'))||0,
      rate:parseFloat(getVal(row,'rate'))||0
    })).filter(it=>it.description&&it.qty>0);
    if(items.length===0){skipped++;continue;}
    const{subtotal,discountAmt,taxAmt,total}=calcDoc(items,0,0);
    const number=genDocNum(schema.prefix,true);
    const uid=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID().replace(/-/g,'').slice(0,8).toUpperCase():Math.random().toString(36).slice(2,10).toUpperCase();
    const doc2={
      id:`${schema.prefix}-${uid}`, number, type:schema.docType,
      date:getVal(first,'date')||today(),
      status:getVal(first,'status')||(STATUS[schema.docType]?.[0]||'Draft'),
      taxRate:0, discount:0,
      notes:cleanText(getVal(first,'notes')),
      items, subtotal, discountAmt, taxAmt, total,
      updatedAt:new Date().toISOString()
    };
    if(schema.partyField==='supplierName'){
      doc2.supplierName=partyName;
      doc2.supplierAddress=cleanText(getVal(first,'partyAddress'));
      doc2.supplierPhone=cleanText(getVal(first,'partyPhone'));
      doc2.supplierNTN=cleanText(getVal(first,'partyNtn'));
      doc2.grnNo=`GRN-${uid}`;
    }else{
      doc2.customerName=partyName;
      doc2.customerAddress=cleanText(getVal(first,'partyAddress'));
      doc2.customerPhone=cleanText(getVal(first,'partyPhone'));
      doc2.customerNTN=cleanText(getVal(first,'partyNtn'));
    }
    toSave.push(doc2);
  }
  // Note: deliberately NOT calling autoAddNewProducts() here — during bulk
  // import, the just-imported Products sheet may not have synced back into
  // the local cache yet, so this used to create dozens of duplicate
  // products (and made large imports very slow). Products for a bulk
  // import should come from their own Products sheet.
  let ok=0;
  const CHUNK=15;
  for(let i=0;i<toSave.length;i+=CHUNK){
    const results=await Promise.all(toSave.slice(i,i+CHUNK).map(doc2=>window.FSAVE(schema.collection,doc2)));
    results.forEach(saved=>saved?ok++:skipped++);
  }
  return{ok,skipped};
}

function exportBackup() {
  const db = window.DB || STATE;
  const backup = {
    exportedAt: new Date().toISOString(),
    exportedBy: myDisplayName(),
    version: '1.1',
    data: {
      quotations: db.quotations || [],
      challans:   db.challans   || [],
      invoices:   db.invoices   || [],
      salestaxinvoices: db.salestaxinvoices || [],
      commercialbills:  db.commercialbills  || [],
      purchases:  db.purchases  || [],
      customers:  db.customers  || [],
      suppliers:  db.suppliers  || [],
      products:   db.products   || [],
      payments:   db.payments   || [],
      expenses:   db.expenses   || [],
      bankaccounts: db.bankaccounts || [],
      settings: (db.settings || []).filter(x => x && (x.id === 'branding' || x.id === 'theme')),
    }
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `${BRAND().name.replace(/[^a-zA-Z0-9]+/g,'-')}-Backup-${today()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  addAudit('EXPORT', 'all', '', 'Full backup exported');
  toast('✅ Backup downloaded!');
}

// After old data is brought in (JSON backup or Excel), raise the document-number counters
// above the highest imported number so the next invoice/quotation never reuses an old number,
// even when the new account uses a different number prefix.
async function seedCountersFromDocs(source){
  const map={QT:'quotations',DC:'challans',INV:'invoices',STI:'salestaxinvoices',CB:'commercialbills',PO:'purchases'};
  for(const [pfx,col] of Object.entries(map)){
    let max=0;
    (source[col]||[]).forEach(d=>{const m=String((d&&d.number)||'').match(/-(\d+)-\d+$/);if(m)max=Math.max(max,parseInt(m[1],10));});
    if(max<=0)continue;
    const key='mk_cnt_'+pfx;
    if(max>(parseInt(localStorage.getItem(key)||'0',10)||0))localStorage.setItem(key,String(max));
    if(window.seedDocCounter)await window.seedDocCounter(pfx,max);
  }
}

// Restore a Mobile Khata JSON backup into the CURRENT account (this is how a client sets up a
// new account with their old data). Merge-only: records with the same ID are overwritten,
// nothing else is deleted. Every record is saved and checked, and the result is reported honestly.
async function importBackup(input){
  if(!requireAdmin('import data'))return;
  const file=input&&input.files&&input.files[0];
  if(!file)return;
  let backup;
  try{backup=JSON.parse(await file.text());}
  catch(err){toast('❌ Could not read this file — it is not a valid JSON backup.');return;}
  if(!backup||typeof backup!=='object'||!backup.data||typeof backup.data!=='object'){toast('❌ Invalid backup file — choose a Mobile Khata backup (.json).');return;}
  const cols=['quotations','challans','invoices','salestaxinvoices','commercialbills','purchases','customers','suppliers','products','payments','expenses','bankaccounts'];
  const plan={};let total=0;
  cols.forEach(col=>{
    const arr=Array.isArray(backup.data[col])?backup.data[col].filter(d=>d&&typeof d==='object'&&!Array.isArray(d)):[];
    arr.forEach(d=>{if(!d.id)d.id='IMP'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);});
    if(arr.length){plan[col]=arr;total+=arr.length;}
  });
  // Company look & name come across only when this account has none yet (never overwrites an existing setup).
  let settingsToRestore=[];
  if(Array.isArray(backup.data.settings)&&!getBrand().name){
    settingsToRestore=backup.data.settings.filter(x=>x&&typeof x==='object'&&(x.id==='branding'||x.id==='theme'));
  }
  if(total===0&&settingsToRestore.length===0){toast('ℹ️ This backup has no records to import.');return;}
  const summary=Object.entries(plan).map(([c,a])=>`${a.length} ${c}`).join(', ');
  if(!confirm(`Import ${total} record${total!==1?'s':''} (${summary}) into this account?\n\nRecords with the same ID are overwritten. Nothing else is deleted.`))return;

  let ok=0,fail=0,stopped=false;
  const jobs=[];
  Object.entries(plan).forEach(([col,arr])=>arr.forEach(d=>jobs.push([col,d])));
  settingsToRestore.forEach(d=>jobs.push(['settings',d]));
  const CHUNK=10;
  for(let i=0;i<jobs.length&&!stopped;i+=CHUNK){
    const chunk=jobs.slice(i,i+CHUNK);
    const res=await Promise.all(chunk.map(async([col,d])=>{try{return !!(await window.FSAVE(col,d));}catch{return false;}}));
    const good=res.filter(Boolean).length;
    ok+=good;fail+=res.length-good;
    if(good===0)stopped=true; // a whole batch failed (permissions / subscription / network) — stop instead of spamming errors
    if(jobs.length>CHUNK&&i+CHUNK<jobs.length)toast(`⏳ Importing… ${Math.min(i+CHUNK,jobs.length)} of ${jobs.length}`,1500);
  }
  try{await seedCountersFromDocs(plan);}catch(e){console.warn('counter seeding failed',e);}
  addAudit('IMPORT','all','',`Backup import (${backup.exportedAt||'unknown date'}): ${ok} saved${fail?`, ${fail} failed`:''}`);
  closeAllMods();
  renderApp();
  if(fail===0)toast(`✅ Imported ${ok} record${ok!==1?'s':''} from your backup.`,4500);
  else toast(`⚠️ Imported ${ok} of ${jobs.length}. ${fail} could not be saved${stopped?' — import stopped; check your role and subscription, then try again':''}.`,7000);
}

// FIX: Renumber old documents to AL-XXXX-YY format
function renumberOldDocs() {
  if(!requireAdmin('renumber documents')) return;
  if(!confirm('Convert old documents to the AL-XXXX-26 number format?\n\nThis gives every Quotation, Challan, Invoice and Purchase Order a new number. Continue?')) return;
  const db = window.DB || STATE;
  const yy = String(new Date().getFullYear()).slice(-2);
  const map = { quotations:'QT', challans:'DC', invoices:'INV', purchases:'PO' };
  let count = 0;
  Object.entries(map).forEach(([col, pfx]) => {
    (db[col]||[]).forEach(doc2 => {
      // Only renumber if NOT already in AL- format
      if(!String(doc2.number||'').startsWith('AL-')) {
        const newNum = genDocNum(pfx);
        doc2.number = newNum;
        doc2.updatedAt = new Date().toISOString();
        window.FSAVE(col, doc2);
        count++;
      }
    });
  });
  addAudit('RENUMBER','all','',`${count} documents renumbered to AL-XXXX-${yy}`);
  toast(`✅ ${count} documents renumbered!`);
  closeMod();
  renderApp();
}

function openShortcutsModal() {
  const visible=window.IS_SUPER_ADMIN?SA_NAVS:NAVS.filter(n=>canView(n.k));
  const navRows=visible.slice(0,9).map((n,i)=>`<tr><td style="padding:6px 10px;font-weight:700;">Alt+${i+1}</td><td style="padding:6px 10px;">${esc(n.l)}</td></tr>`).join('');
  openMod(`
  <div class="mh"><div class="mt">⌨️ Keyboard Shortcuts</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  <div class="card" style="margin-bottom:14px;padding:16px;">
    <div class="ct">Anywhere on the page</div>
    <p style="font-size:12px;color:var(--muted);margin-bottom:10px;">These only fire when you're not typing in a text field, so Shift+letter still types capitals normally inside forms.</p>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <tbody>
        <tr><td style="padding:6px 10px;font-weight:700;">Shift+N</td><td style="padding:6px 10px;">Click the page's "+ New …" button</td></tr>
        <tr><td style="padding:6px 10px;font-weight:700;">Shift+S</td><td style="padding:6px 10px;">Click the "💾 Save …" button in the open form</td></tr>
        <tr><td style="padding:6px 10px;font-weight:700;">Shift+K</td><td style="padding:6px 10px;">Jump into the "🔍 Search…" box</td></tr>
        <tr><td style="padding:6px 10px;font-weight:700;">Esc</td><td style="padding:6px 10px;">Close the open form/modal</td></tr>
      </tbody>
    </table>
  </div>
  <div class="card" style="padding:16px;">
    <div class="ct">Jump to a tab</div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <tbody>${navRows||'<tr><td style="padding:6px 10px;color:var(--muted);">No tabs available for your role.</td></tr>'}</tbody>
    </table>
  </div>`);
}

function openBackupModal() {
  const log = getAuditLog().slice(0, 5);
  openMod(`
  <div class="mh"><div class="mt">📦 Backup & Restore</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>

  <div class="card" style="margin-bottom:14px;padding:16px;">
    <div class="ct">📥 Export Backup</div>
    <p style="font-size:13px;color:var(--muted);margin-bottom:14px;">Downloads all your data (invoices, challans, customers, products, payments, company settings) as one JSON file. Keep it safe — you can restore it into any Mobile Khata account, including a brand-new one.</p>
    <button class="btn bp bl" style="width:100%;justify-content:center;" onclick="exportBackup()">📥 Download Backup (JSON)</button>
  </div>

  <div class="card" style="margin-bottom:14px;padding:16px;">
    <div class="ct">📤 Restore from Backup</div>
    <p style="font-size:13px;color:var(--muted);margin-bottom:14px;">Starting a new account? Select your old backup file to bring all your data across. Records with the same ID are overwritten; nothing else is deleted.</p>
    ${isAdmin()
      ? `<label style="display:block;background:#F1ECFB;border:2px dashed var(--border);border-radius:10px;padding:20px;text-align:center;cursor:pointer;">
          <div style="font-size:24px;margin-bottom:6px;">📤</div>
          <div style="font-weight:700;color:var(--ink);font-size:13px;">Click to select backup file</div>
          <div style="font-size:11px;color:var(--muted);margin-top:4px;">.json file only</div>
          <input type="file" accept=".json" style="display:none;" onchange="importBackup(this)">
        </label>`
      : `<div style="background:#FFF3CD;border-radius:8px;padding:12px;font-size:12px;color:#856404;">⛔ Admin access required to restore data.</div>`}
  </div>

  <div class="card" style="padding:16px;">
    <div class="ct">📊 Importing from Excel/CSV instead?</div>
    <p style="font-size:13px;color:var(--muted);margin-bottom:10px;">Got a spreadsheet of Customers, Products, Payments, Expenses or Bank Accounts (from Excel or another system)? Use the CSV/Excel importer instead of a JSON backup.</p>
    <button class="btn bo bl" style="width:100%;justify-content:center;" onclick="closeMod();openImportModal();">📊 Import from Excel/CSV</button>
  </div>

  <div class="card" style="margin-bottom:14px;padding:16px;">
    <div class="ct">🔢 Fix Old Document Numbers</div>
    <p style="font-size:13px;color:var(--muted);margin-bottom:14px;">Purane documents jinke random numbers hain (jaise DC-063F0C72DB) unhe naye <strong>AL-XXXX-26</strong> format mein convert karega.</p>
    ${isAdmin()
      ? `<button class="btn bp bl" style="width:100%;justify-content:center;" onclick="renumberOldDocs()">🔢 Renumber All Old Documents</button>`
      : `<div style="background:#FFF3CD;border-radius:8px;padding:12px;font-size:12px;color:#856404;">⛔ Admin access required.</div>`}
  </div>

  <div class="card" style="padding:14px;">
    <div class="ct">📋 Recent Activity</div>
    ${log.length === 0
      ? `<p style="font-size:13px;color:var(--muted);">No activity yet.</p>`
      : `<table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead><tr><th style="background:var(--navy);color:var(--on-primary);padding:8px;text-align:left;">Time</th><th style="background:var(--navy);color:var(--on-primary);padding:8px;">User</th><th style="background:var(--navy);color:var(--on-primary);padding:8px;">Action</th><th style="background:var(--navy);color:var(--on-primary);padding:8px;">Document</th></tr></thead>
          <tbody>${log.map(l=>`<tr><td style="padding:8px;border-bottom:1px solid var(--border);font-size:11px;">${fmtD(l.ts.slice(0,10))} ${l.ts.slice(11,16)}</td><td style="padding:8px;border-bottom:1px solid var(--border);font-weight:700;">${esc(l.user)}</td><td style="padding:8px;border-bottom:1px solid var(--border);">${esc(l.action)}</td><td style="padding:8px;border-bottom:1px solid var(--border);">${esc(l.doc)}</td></tr>`).join('')}</tbody>
        </table>`}
    <div style="margin-top:10px;text-align:right;">
      <button class="btn bo bs" onclick="go('audit');closeMod();">View Full Log →</button>
    </div>
  </div>`);
}

// ═══════════════════════════════════════════════
// MY ACCESS — read-only view of the signed-in user's real role.
// There is no local role-switch anymore: role changes happen in the Team
// tab (Company Settings), and only take effect after Firestore confirms them.
// ═══════════════════════════════════════════════
function openRoleSettings() {
  const role=myRole();
  openMod(`
  <div class="mh"><div class="mt">👤 My Access</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>

  <div style="background:${isAdmin()?'#D4EDDA':'#EEF4FF'};border-radius:10px;padding:14px;margin-bottom:16px;text-align:center;">
    <div style="font-size:20px;margin-bottom:4px;">${role==='owner'?'👑':role==='admin'?'🔓':role==='viewer'?'👁️':'🧑‍💼'}</div>
    <div style="font-weight:800;font-size:15px;color:var(--ink);">${ROLE_LABELS[role]||role}</div>
    <div style="font-size:12px;color:var(--muted);margin-top:2px;">Signed in as: ${esc(myDisplayName())}</div>
  </div>

  <div class="card" style="padding:14px;">
    <div class="ct" style="margin-bottom:8px;">🔑 What your role can do</div>
    <div style="font-size:12px;color:var(--muted);line-height:1.8;">
      ${Object.entries(ROLE_PERMS[role]||{}).map(([k,v])=>`<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--border);padding:4px 0;"><span style="text-transform:capitalize;">${k==='*'?'Everything':k}</span><span style="font-weight:700;color:${v==='w'?'var(--ink-green)':'var(--muted)'};">${v==='w'?'Edit':'View only'}</span></div>`).join('')}
      <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Delete records</span><span style="font-weight:700;color:${canDelete()?'var(--ink-green)':'var(--ink-red)'};">${canDelete()?'Allowed':'Not allowed'}</span></div>
    </div>
  </div>
  ${isAdmin()?`<p style="font-size:12px;color:var(--muted);margin-top:12px;text-align:center;">Need to change someone's role or invite a teammate? <a href="#" onclick="closeMod();go('settings');_setTab='team';renderApp();" style="color:var(--ink);font-weight:700;">Go to Team Settings →</a></p>`
    :`<p style="font-size:12px;color:var(--muted);margin-top:12px;text-align:center;">Need different access? Ask your company Owner/Admin to change your role in Team Settings.</p>`}
  `);
}
const fmt=n=>`${getBrand().currency||'PKR'} ${Number(n||0).toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
// Multi-currency helpers: fmtCur formats an amount in an EXPLICIT currency (falls back to
// company base currency when none given); fmtDoc formats a document's own total in its own
// currency; docBase returns a document's amount converted to the company base currency (for
// summing across documents that may be in different currencies) — old documents saved before
// this feature existed have no totalBase, so they fall back to their plain total (they were
// always in the base currency anyway).
const fmtCur=(n,cur)=>`${cur||getBrand().currency||'PKR'} ${Number(n||0).toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const fmtDoc=d=>fmtCur((d&&d.total)||0,d&&d.currency);
const docBase=d=>(d&&d.totalBase!=null&&d.totalBase!=='')?(+d.totalBase||0):(+((d&&d.total)||0));
const fmtNum=n=>Number(n||0).toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtD=d=>{
  if(!d)return'—';
  const dt=new Date(d+'T00:00:00');
  const dd=String(dt.getDate()).padStart(2,'0'), mm=String(dt.getMonth()+1).padStart(2,'0'), yyyy=dt.getFullYear();
  const monShort=dt.toLocaleDateString('en-US',{month:'short'});
  const fmtStr=(getBrand().dateFormat)||'DD-MMM-YYYY';
  if(fmtStr==='DD/MM/YYYY')return`${dd}/${mm}/${yyyy}`;
  if(fmtStr==='MM/DD/YYYY')return`${mm}/${dd}/${yyyy}`;
  if(fmtStr==='YYYY-MM-DD')return`${yyyy}-${mm}-${dd}`;
  return`${dd}-${monShort}-${yyyy}`;
};
const cleanText=s=>String(s||'').replace(/[\t\n\r]+/g,' ').replace(/\s+/g,' ').trim();
const esc=s=>cleanText(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function toast(msg,dur=2500){const t=document.getElementById('toast');if(!t)return;t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),dur);}
function calcDoc(items,taxRate,discount){const sub=(items||[]).reduce((s,it)=>s+(+it.qty||0)*(+it.rate||0),0);const dA=sub*((+discount||0)/100);const tx=(sub-dA)*((+taxRate||0)/100);return{subtotal:sub,discountAmt:dA,taxAmt:tx,total:(sub-dA)+tx};}
function bColor(s){if(['Paid','Delivered','Approved','GRN Received'].includes(s))return'green';if(['Unpaid','Rejected','Overdue'].includes(s))return'red';if(['Sent','Invoiced','Ordered'].includes(s))return'blue';return'yellow';}
function dl(id,items){return`<datalist id="${id}">${items.map(i=>`<option value="${esc(i)}">`).join('')}</datalist>`;}

// Stamp settings
let STAMP_DATA=localStorage.getItem(mkKey('mk_stamp'))||'';
// FIX #5: Signature visibility settings
const SIG_DEFAULTS='{"prep":true,"check":true,"auth":true,"showStamp":true}';
function loadSigSettings(){try{return JSON.parse(localStorage.getItem(mkKey('mk_sig'))||SIG_DEFAULTS);}catch{return JSON.parse(SIG_DEFAULTS);}}
let SIG_SETTINGS=loadSigSettings();
function saveSigSettings(){localStorage.setItem(mkKey('mk_sig'),JSON.stringify(SIG_SETTINGS));}
// Called as soon as we know which company is signed in, so a previous company's settings never carry over.
window.reloadCompanyPrefs=function(){STAMP_DATA=localStorage.getItem(mkKey('mk_stamp'))||'';SIG_SETTINGS=loadSigSettings();};

// FIX #4: Stock reverse — track old status to reverse stock if needed
function handleStockChange(key, doc2, old) {
  const wasDelivered = key==='challans' && old?.status==='Delivered';
  const isDelivered  = key==='challans' && doc2.status==='Delivered';
  const wasPaid      = key==='invoices' && old?.status==='Paid';
  const isPaid       = key==='invoices' && doc2.status==='Paid';
  const wasGRN       = key==='purchases' && old?.status==='GRN Received';
  const isGRN        = key==='purchases' && doc2.status==='GRN Received';

  // Deduct when newly delivered/paid
  if(!wasDelivered && isDelivered) deductStock(doc2.items);
  if(!wasPaid && isPaid)           deductStock(doc2.items);
  if(!wasGRN && isGRN)             addStock(doc2.items);

  // FIX #4: REVERSE stock when status goes back
  if(wasDelivered && !isDelivered) addStock(doc2.items);   // Challan Delivered → Pending: add back
  if(wasPaid && !isPaid)           addStock(doc2.items);   // Invoice Paid → Unpaid: add back
  if(wasGRN && !isGRN)             deductStock(doc2.items); // PO GRN Received → Draft: remove again
}

function deductStock(items){const db=window.DB||STATE;(items||[]).forEach(it=>{if(!it.description)return;const idx=db.products.findIndex(p=>p.name.trim().toLowerCase()===cleanText(it.description).toLowerCase());if(idx>=0){db.products[idx].stock=Math.max(0,(+db.products[idx].stock||0)-(+it.qty||0));window.FSAVE('products',db.products[idx]);}});}
function addStock(items){const db=window.DB||STATE;(items||[]).forEach(it=>{if(!it.description)return;const idx=db.products.findIndex(p=>p.name.trim().toLowerCase()===cleanText(it.description).toLowerCase());if(idx>=0){db.products[idx].stock=(+db.products[idx].stock||0)+(+it.qty||0);db.products[idx].purchaseRate=+it.rate||db.products[idx].purchaseRate;window.FSAVE('products',db.products[idx]);}});}

// NAV
let _view='dashboard',_mods=[];
const NAVS=[{k:'dashboard',l:'🏠 Dashboard'},{k:'quotations',l:'📋 Quotations'},{k:'challans',l:'🚚 Challans'},{k:'invoices',l:'🧾 Invoices'},{k:'salestax',l:'📋 Sales Tax Invoice'},{k:'commercial',l:'📄 Commercial Bill'},{k:'purchases',l:'🛒 Purchases'},{k:'parties',l:'👥 Parties'},{k:'products',l:'📦 Products'},{k:'payments',l:'💰 Payments'},{k:'expenses',l:'💸 Expenses'},{k:'ledger',l:'📒 Ledger'},{k:'reports',l:'📊 Reports'},{k:'audit',l:'📋 Audit Log'}];
// Shown INSTEAD of the normal company tabs when signed in as Super Admin —
// a platform owner manages the SaaS itself here, not one company's day-to-day work.
const SA_NAVS=[{k:'sa_companies',l:'🏬 Companies'},{k:'sa_users',l:'🧑\u200d🤝\u200d🧑 Platform Users'},{k:'sa_payments',l:'💵 Payments'},{k:'sa_subscriptions',l:'📦 Subscriptions'},{k:'sa_revenue',l:'📈 Revenue'},{k:'sa_tickets',l:'🎫 Support Tickets'},{k:'sa_health',l:'💓 Platform Health'},{k:'sa_audit',l:'📜 Audit Logs'},{k:'sa_settings',l:'🛠️ System Settings'}];
function renderNav(){
  const el=document.getElementById('navTabs');if(!el)return;
  const visible=window.IS_SUPER_ADMIN?SA_NAVS:NAVS.filter(n=>canView(n.k));
  el.innerHTML=visible.map((n,i)=>`<button class="nav-tab${_view===n.k?' active':''}" onclick="go('${n.k}')"${i<9?` title="Alt+${i+1}"`:''}>${n.l}</button>`).join('');
  const adminWrap=document.getElementById('adminMenuWrap');
  if(adminWrap)adminWrap.style.display=(isAdmin()||window.IS_SUPER_ADMIN)?'block':'none';
}

// ═══ ADMINISTRATION DROPDOWN ═══
// Users/Roles/Company Settings/Billing for everyone with admin-tier access;
// a Super Admin additionally sees the SaaS Control Panel section. Normal
// company users (sales/accounts/warehouse/viewer) see none of this — the
// dropdown button itself only opens something if isAdmin() is true.
function toggleAdminMenu(){
  const m=document.getElementById('adminMenu');
  if(!m)return;
  const opening=m.style.display==='none'||!m.style.display;
  if(opening){renderAdminMenu();m.style.display='block';document.addEventListener('click',closeAdminMenuOnOutsideClick);}
  else{m.style.display='none';document.removeEventListener('click',closeAdminMenuOnOutsideClick);}
}
function closeAdminMenuOnOutsideClick(e){
  const m=document.getElementById('adminMenu');
  if(m && !m.contains(e.target) && !e.target.closest('[onclick="toggleAdminMenu()"]')){
    m.style.display='none';
    document.removeEventListener('click',closeAdminMenuOnOutsideClick);
  }
}
function goAdmin(view,tab){
  document.getElementById('adminMenu').style.display='none';
  document.removeEventListener('click',closeAdminMenuOnOutsideClick);
  if(tab)_setTab=tab;
  go(view);
}
function renderAdminMenu(){
  const el=document.getElementById('adminMenu'); if(!el)return;
  const iAmCompanyAdmin=isAdmin();
  if(!iAmCompanyAdmin && !window.IS_SUPER_ADMIN){
    el.innerHTML=`<div style="padding:14px;font-size:12px;color:var(--muted);max-width:220px;">Administration is only available to your company's Owner/Admin.</div>`;
    return;
  }
  let html=iAmCompanyAdmin?`
    <a onclick="goAdmin('settings','team')">👥 Users</a>
    <a onclick="goAdmin('settings','roles')">🔑 Roles</a>
    <a onclick="goAdmin('settings','info')">🏢 Company Settings</a>
    <a onclick="goAdmin('settings','billing')">💳 Billing</a>
  `:'';
  if(!html)html=`<div style="padding:14px;font-size:12px;color:var(--muted);max-width:220px;">Use the tabs above for platform management.</div>`;
  el.innerHTML=html;
}
function go(v){if(v==='settings'&&_view!=='settings')_settingsDraftsLoaded=false;_view=v;renderNav();renderApp();window.scrollTo({top:0,behavior:'smooth'});}
function openMod(html){const d=document.createElement('div');d.className='modal-bg';d.innerHTML=`<div class="modal">${html}</div>`;d.addEventListener('click',e=>{if(e.target===d)closeMod();});document.body.appendChild(d);_mods.push(d);setTimeout(()=>{const f=d.querySelector('input,select,textarea');if(f)f.focus();},80);}
function closeMod(){const m=_mods.pop();if(m)m.remove();}
function closeAllMods(){_mods.forEach(m=>m.remove());_mods=[];}

// ═══ PRINT ═══
// FIX #2: Centered print + FIX #3: Challan items right after red line
// FIX #5: Signature/stamp visibility
function printDoc(doc2,type){
  const{subtotal,discountAmt,taxAmt,total}=calcDoc(doc2.items,doc2.taxRate,doc2.discount);
  const isChallan=type==='Delivery Challan';
  // Map internal type to print label
  const printLabel={
    'Quotation':'QUOTATION',
    'Delivery Challan':'DELIVERY CHALLAN',
    'Invoice':'INVOICE',
    'SalesTaxInvoice':'SALES TAX INVOICE',
    'CommercialBill':'COMMERCIAL BILL',
    'Purchase Order':'PURCHASE ORDER'
  }[type] || type.toUpperCase();
  document.getElementById('printPortal').innerHTML=buildPrint(doc2,printLabel,subtotal,discountAmt,taxAmt,total,isChallan);
  window.print();
  setTimeout(()=>{document.getElementById('printPortal').innerHTML='';},1000);
}

function buildPrint(doc2,type,subtotal,discountAmt,taxAmt,total,isChallan){
  const CO=BRAND();
  const pCur=doc2.currency||getBrand().currency||'PKR';
  const printLogo=CO.logo?`<img src="${CO.logo}" style="width:56px;height:56px;object-fit:contain;border-radius:8px;">`:defaultLogoSVG(56);
  const isHSDoc=['SALES TAX INVOICE','COMMERCIAL BILL'].includes(type);
  // FIX #5: Build signature section based on settings
  const sig=SIG_SETTINGS;
  const stampImg=CO.stamp||STAMP_DATA; // prefer Company Settings stamp, fall back to legacy local upload
  const stampBlock=sig.showStamp&&stampImg
    ?`<div style="border:2px solid var(--navy2);border-radius:8px;height:80px;display:flex;align-items:center;justify-content:center;margin-bottom:8px;background:#fff;"><img src="${stampImg}" style="max-height:76px;max-width:100%;object-fit:contain;"></div>`
    :sig.showStamp
    ?`<div style="border:2px dashed #D5DCE8;border-radius:8px;height:80px;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--muted);margin-bottom:8px;background:#FAFAFA;">Stamp / Seal</div>`
    :'';
  const signatureBox=b2=>{
    const img=getBrand().signature;
    return img?`<div style="border:2px solid var(--navy2);border-radius:8px;height:80px;display:flex;align-items:center;justify-content:center;margin-bottom:8px;background:#fff;"><img src="${img}" style="max-height:70px;max-width:100%;object-fit:contain;"></div>`
      :`<div style="border:2px dashed #D5DCE8;border-radius:8px;height:80px;margin-bottom:8px;background:#FAFAFA;"></div>`;
  };

  const sigCols=[
    sig.prep?`<div style="text-align:center;"><div style="border:2px dashed #D5DCE8;border-radius:8px;height:80px;margin-bottom:8px;background:#FAFAFA;"></div><div style="border-top:1.5px solid var(--navy2);padding-top:8px;font-size:10px;color:var(--muted);font-weight:700;">Prepared By</div></div>`:'',
    sig.check?`<div style="text-align:center;"><div style="border:2px dashed #D5DCE8;border-radius:8px;height:80px;margin-bottom:8px;background:#FAFAFA;"></div><div style="border-top:1.5px solid var(--navy2);padding-top:8px;font-size:10px;color:var(--muted);font-weight:700;">Checked By</div></div>`:'',
    sig.auth?`<div style="text-align:center;">${signatureBox()}<div style="border-top:1.5px solid var(--navy2);padding-top:8px;font-size:10px;color:var(--muted);font-weight:700;">Authorized Signatory</div></div>`:'',
    (sig.showStamp&&stampImg)?`<div style="text-align:center;">${stampBlock}<div style="border-top:1.5px solid var(--navy2);padding-top:8px;font-size:10px;color:var(--muted);font-weight:700;">Company Stamp</div></div>`:'',
  ].filter(Boolean);

  const sigCount=sigCols.length;
  const sigSection=sigCount>0?`
    <div style="display:grid;grid-template-columns:${sigCols.map(()=>'1fr').join(' ')};gap:24px;margin-top:40px;">
      ${sigCols.join('')}
    </div>`:'';

  // FIX #3: Challan — only #, Description, Unit, Qty columns
  const tHead=isChallan
    ?`<tr style="background:var(--navy);"><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;">#</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;">DESCRIPTION</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:center;">UNIT</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:right;">QTY</th></tr>`
    :isHSDoc
    ?`<tr style="background:var(--navy);"><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;">#</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;">DESCRIPTION</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:center;">HS CODE</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:center;">UNIT</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:right;">QTY</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:right;">RATE</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:right;">AMOUNT</th></tr>`
    :`<tr style="background:var(--navy);"><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;">#</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;">DESCRIPTION</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:center;">UNIT</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:right;">QTY</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:right;">RATE</th><th style="color:var(--on-primary);padding:9px 10px;font-size:10px;font-weight:800;text-align:right;">AMOUNT</th></tr>`;

  const tRows=(doc2.items||[]).map((it,i)=>{
    const amt=(+it.qty||0)*(+it.rate||0);
    const bg=i%2===0?'#fff':'#F7F9FC';
    if(isChallan)return`<tr style="background:${bg};"><td style="padding:9px 10px;border-bottom:1px solid var(--border);">${i+1}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);">${esc(it.description)}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:center;">${esc(it.unit)}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:right;font-weight:700;">${it.qty}</td></tr>`;
    if(isHSDoc)return`<tr style="background:${bg};"><td style="padding:9px 10px;border-bottom:1px solid var(--border);">${i+1}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);">${esc(it.description)}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:center;">${esc(it.hsCode||'')}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:center;">${esc(it.unit)}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:right;">${it.qty}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:right;">${fmtCur(it.rate,pCur)}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:right;font-weight:700;">${fmtCur(amt,pCur)}</td></tr>`;
    return`<tr style="background:${bg};"><td style="padding:9px 10px;border-bottom:1px solid var(--border);">${i+1}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);">${esc(it.description)}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:center;">${esc(it.unit)}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:right;">${it.qty}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:right;">${fmtCur(it.rate,pCur)}</td><td style="padding:9px 10px;border-bottom:1px solid var(--border);text-align:right;font-weight:700;">${fmtCur(amt,pCur)}</td></tr>`;
  }).join('');

  const totBlock=isChallan?'':`
    <div style="display:flex;justify-content:flex-end;margin-top:16px;">
      <div style="min-width:260px;">
        <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted);margin-bottom:5px;"><span>Subtotal</span><span>${fmtCur(subtotal,pCur)}</span></div>
        ${doc2.discount>0?`<div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted);margin-bottom:5px;"><span>Discount (${doc2.discount}%)</span><span>-${fmtCur(discountAmt,pCur)}</span></div>`:''}
        ${doc2.taxRate>0?`<div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted);margin-bottom:5px;"><span>GST (${doc2.taxRate}%)</span><span>${fmtCur(taxAmt,pCur)}</span></div>`:''}
        <div style="display:flex;justify-content:space-between;font-weight:800;font-size:17px;color:var(--on-primary);background:var(--navy);padding:11px 14px;border-radius:8px;margin-top:8px;"><span>TOTAL</span><span>${fmtCur(total,pCur)}</span></div>
      </div>
    </div>`;

  // FIX #2: Centered header — logo + company name centered on page
  return`
  <div style="background:#fff;padding:28px 32px;max-width:780px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <!-- HEADER — CENTERED -->
    <div style="border-bottom:4px solid var(--navy2);padding-bottom:14px;margin-bottom:18px;">
      <!-- Logo + Name centered -->
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:14px;justify-content:center;">
          ${printLogo}
          <div style="text-align:left;">
            <div style="font-size:28px;font-weight:900;color:var(--ink);letter-spacing:2px;">${esc(CO.name)}</div>
            ${CO.tagline?`<div style="font-size:11px;color:var(--ink-red);letter-spacing:1px;font-weight:800;margin-top:2px;">${esc(CO.tagline)}</div>`:''}
            ${CO.subtitle?`<div style="font-size:11px;color:var(--muted);font-weight:600;">${esc(CO.subtitle)}</div>`:''}
          </div>
        </div>
      </div>
      <!-- Company contact info — centered -->
      <div style="font-size:11px;color:var(--ink);text-align:center;line-height:1.7;margin-bottom:12px;font-weight:600;">
        ${CO.address?`📍 ${esc(CO.address)}<br>`:''}
        ${(CO.tel||CO.mobile)?`📞 ${[CO.tel,CO.mobile].filter(Boolean).join(' | ')}${CO.email?' &nbsp;•&nbsp; ✉️ '+esc(CO.email):''}<br>`:CO.email?`✉️ ${esc(CO.email)}<br>`:''}
        ${(CO.ntn||CO.gst)?`${CO.ntn?'NTN: '+esc(CO.ntn):''}${CO.ntn&&CO.gst?' | ':''}${CO.gst?'STRN/GST: '+esc(CO.gst):''}`:''}
      </div>
      <!-- Document type badge + number — right aligned -->
      <div style="display:flex;justify-content:flex-end;align-items:flex-start;gap:16px;margin-top:4px;margin-bottom:0;">
      </div>
    </div>

    <!-- BILL TO + DOCUMENT TYPE — side by side after red line -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px;">
      <div style="background:var(--light);border-radius:8px;padding:14px;">
        <div style="font-size:10px;font-weight:800;color:var(--ink);margin-bottom:6px;letter-spacing:.6px;">${type==='Purchase Order'?'SUPPLIER':'BILL TO / DELIVER TO'}</div>
        <div style="font-weight:800;font-size:15px;color:var(--ink);">${esc(doc2.customerName||doc2.supplierName||'—')}</div>
        ${(doc2.customerAddress||doc2.supplierAddress)?`<div style="font-size:12px;color:var(--muted);margin-top:3px;">${esc(doc2.customerAddress||doc2.supplierAddress)}</div>`:''}
        ${(doc2.customerPhone||doc2.supplierPhone)?`<div style="font-size:12px;color:var(--muted);">📞 ${esc(doc2.customerPhone||doc2.supplierPhone)}</div>`:''}
        ${(doc2.customerNTN||doc2.supplierNTN)?`<div style="font-size:12px;color:var(--muted);">NTN: ${esc(doc2.customerNTN||doc2.supplierNTN)}</div>`:''}
      </div>
      <div style="background:var(--light);border-radius:8px;padding:14px;text-align:right;">
        <div style="background:var(--navy);color:var(--on-primary);padding:7px 20px;border-radius:8px;font-weight:900;font-size:15px;letter-spacing:1.5px;display:inline-block;margin-bottom:10px;border:1px solid var(--navy2);">${type.toUpperCase()}</div>
        <div style="font-size:13px;color:var(--muted);margin-bottom:4px;">No: <strong style="color:var(--ink);font-size:14px;">${esc(doc2.number)}</strong></div>
        <div style="font-size:12px;color:var(--muted);">Date: <strong>${fmtD(doc2.date)}</strong></div>
        ${doc2.dueDate?`<div style="font-size:12px;color:var(--muted);">Due: <strong>${fmtD(doc2.dueDate)}</strong></div>`:''}
        ${doc2.grnNo?`<div style="font-size:12px;color:var(--muted);">GRN: <strong>${esc(doc2.grnNo)}</strong></div>`:''}
        ${isChallan&&doc2.driver?`<div style="font-size:12px;color:var(--muted);margin-top:6px;">Driver: <strong>${esc(doc2.driver)}</strong></div><div style="font-size:12px;color:var(--muted);">Vehicle: <strong>${esc(doc2.vehicle)}</strong></div>${doc2.dispatchDate?`<div style="font-size:12px;color:var(--muted);">Dispatch: <strong>${fmtD(doc2.dispatchDate)}</strong></div>`:''}`:''} 
      </div>
    </div>

    <!-- ITEMS — for Challan starts right here after red line above -->
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>${tHead}</thead>
      <tbody>${tRows}</tbody>
    </table>

    ${totBlock}

    ${doc2.notes?`<div style="margin-top:14px;padding:12px;background:var(--light);border-radius:8px;font-size:12px;color:var(--muted);"><strong>Notes:</strong> ${esc(doc2.notes)}</div>`:''}

    ${sigSection}

    <div style="margin-top:20px;border-top:3px solid var(--navy2);padding-top:10px;text-align:center;font-size:10px;color:var(--ink);font-weight:600;">
      ${[esc(CO.name),CO.address&&esc(CO.address),CO.tel&&('Tel: '+esc(CO.tel)),CO.email&&esc(CO.email),CO.ntn&&('NTN: '+esc(CO.ntn)),CO.gst&&('STRN/GST: '+esc(CO.gst))].filter(Boolean).join(' | ')}
    </div>
  </div>`;
}

// ═══ STAMP & SIGNATURE SETTINGS ═══
function openStampSettings(){
  const s=SIG_SETTINGS;
  openMod(`
  <div class="mh"><div class="mt">🖋️ Stamp & Signature Settings</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>

  <!-- FIX #5: Toggle each signature box on/off -->
  <div class="card" style="margin-bottom:14px;padding:14px;">
    <div class="ct" style="margin-bottom:10px;">📝 Signature Boxes on Print</div>
    <p style="font-size:12px;color:var(--muted);margin-bottom:12px;">Turn off = box won't appear on printed document. Physical signature/stamp can be added on paper.</p>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <label style="display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;cursor:pointer;">
        <input type="checkbox" id="sigPrep" ${s.prep?'checked':''} onchange="SIG_SETTINGS.prep=this.checked;saveSigSettings();" style="width:18px;height:18px;">
        ✅ Show "Prepared By" box
      </label>
      <label style="display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;cursor:pointer;">
        <input type="checkbox" id="sigCheck" ${s.check?'checked':''} onchange="SIG_SETTINGS.check=this.checked;saveSigSettings();" style="width:18px;height:18px;">
        ✅ Show "Checked By" box
      </label>
      <label style="display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;cursor:pointer;">
        <input type="checkbox" id="sigAuth" ${s.auth?'checked':''} onchange="SIG_SETTINGS.auth=this.checked;saveSigSettings();" style="width:18px;height:18px;">
        ✅ Show "Authorized Signatory" box
      </label>
      <label style="display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;cursor:pointer;">
        <input type="checkbox" id="sigStamp" ${s.showStamp?'checked':''} onchange="SIG_SETTINGS.showStamp=this.checked;saveSigSettings();" style="width:18px;height:18px;">
        🖋️ Show Stamp/Seal box
      </label>
    </div>
  </div>

  <div class="card" style="margin-bottom:14px;padding:14px;">
    <div class="ct" style="margin-bottom:10px;">🖋️ Digital Stamp Image</div>
    <p style="font-size:12px;color:var(--muted);margin-bottom:12px;">Upload company stamp PNG. Appears on "Authorized Signatory" box when printing digitally.</p>
    <div class="stamp-upload-area" onclick="document.getElementById('stampFile').click()">
      ${STAMP_DATA?`<img src="${STAMP_DATA}" class="stamp-preview"><br><span style="font-size:12px;color:var(--muted);">Click to change</span>`:'<div style="font-size:32px;margin-bottom:8px;">🖋️</div><div style="font-weight:700;color:var(--ink);font-size:13px;">Click to upload stamp/seal image</div><div style="font-size:11px;color:var(--muted);margin-top:4px;">PNG with transparent background works best</div>'}
    </div>
    <input type="file" id="stampFile" accept="image/*" style="display:none;" onchange="uploadStamp(this)">
    ${STAMP_DATA?`<div style="margin-top:12px;text-align:center;"><button class="btn bd bs" onclick="removeStamp()">🗑️ Remove Stamp</button></div>`:''}
  </div>

  <div style="background:#F1ECFB;border-radius:8px;padding:12px;margin-bottom:14px;font-size:12px;color:var(--ink);">
    <strong>💡 Tip:</strong> Agar hard copy pe physical stamp lagani ho — signature boxes OFF kar do. Print karke manually stamp aur sign karo. Digital copy ke liye stamp ON rakho.
  </div>

  <div style="display:flex;gap:8px;justify-content:flex-end;">
    <button class="btn bp" onclick="closeMod();toast('✅ Settings saved!')">✅ Done</button>
  </div>`);
}

function uploadStamp(input){const file=input.files[0];if(!file)return;const reader=new FileReader();reader.onload=e=>{STAMP_DATA=e.target.result;localStorage.setItem(mkKey('mk_stamp'),STAMP_DATA);toast('✅ Stamp saved!');closeMod();};reader.readAsDataURL(file);}
function removeStamp(){STAMP_DATA='';localStorage.removeItem(mkKey('mk_stamp'));toast('Stamp removed.');closeMod();}

// ═══ ITEMS TABLE ═══
let _rc=0,_formType='';

function iRowHTML(it,rowId,taxRate){
  const isChallan=_formType==='Challan';
  const sub=(+it.qty||0)*(+it.rate||0),tax=sub*(+taxRate/100);
  const showHS=['SalesTaxInvoice','CommercialBill'].includes(_formType);
  return`<tr id="ir_${rowId}">
    <td style="padding:5px 4px;min-width:140px;"><input list="prod-dl" class="inp" value="${esc(it.description||'')}" placeholder="Description" oninput="autoFillProd(this,'${rowId}')" style="font-size:12px;"></td>
    ${showHS?`<td style="padding:5px 4px;width:80px;"><input class="inp" value="${esc(it.hsCode||'')}" placeholder="HS Code" style="font-size:12px;"></td>`:''}
    <td style="padding:5px 4px;width:72px;"><input class="inp" value="${esc(it.unit||'')}" placeholder="Unit" oninput="recalc()" style="font-size:12px;"></td>
    <td style="padding:5px 4px;width:72px;"><input type="number" class="inp" value="${it.qty||1}" min="0" oninput="recalc()" style="font-size:12px;"></td>
    ${isChallan?`<input type="hidden" class="inp" value="${it.rate||0}">`:`<td style="padding:5px 4px;width:105px;"><input type="number" class="inp" value="${it.rate||0}" min="0" oninput="recalc()" style="font-size:12px;"></td>`}
    ${isChallan?'':`<td style="padding:5px 8px;text-align:right;font-weight:600;font-size:12px;" id="is_${rowId}">${fmtNum(sub)}</td>`}
    ${isChallan?'':`<td style="padding:5px 8px;text-align:right;font-size:12px;" id="ix_${rowId}">${+taxRate>0?fmtNum(tax):'—'}</td>`}
    ${isChallan?'':`<td style="padding:5px 8px;text-align:right;font-weight:700;font-size:12px;color:var(--ink);" id="it_${rowId}">${fmtNum(sub+tax)}</td>`}
    <td style="padding:5px 4px;width:36px;"><button class="btn bd bs" onclick="removeRow('${rowId}')" title="Remove">✕</button></td>
  </tr>`;
}

function addRow(it){const tb=document.getElementById('itemsBody');if(!tb)return;const id='r'+(++_rc);const tax=parseFloat(document.getElementById('fTaxRate')?.value)||0;const tr=document.createElement('tr');tr.id='ir_'+id;tr.innerHTML=iRowHTML(it||{description:'',unit:'',qty:1,rate:0},id,tax).replace(/^<tr[^>]*>/,'').replace(/<\/tr>$/,'');tb.appendChild(tr);}
function removeRow(id){document.getElementById('ir_'+id)?.remove();recalc();}
function getRows(){
  const showHS=['SalesTaxInvoice','CommercialBill'].includes(_formType);
  return Array.from(document.querySelectorAll('#itemsBody tr')).map(tr=>{
    const inp=tr.querySelectorAll('input');
    if(showHS){
      return{description:cleanText(inp[0]?.value||''),hsCode:cleanText(inp[1]?.value||''),unit:cleanText(inp[2]?.value||''),qty:parseFloat(inp[3]?.value)||0,rate:parseFloat(inp[4]?.value)||0};
    }
    // Challan keeps its real rate in a hidden input (not shown on the delivery
    // challan itself, but preserved so a later Invoice generated from it isn't blank).
    return{description:cleanText(inp[0]?.value||''),unit:cleanText(inp[1]?.value||''),qty:parseFloat(inp[2]?.value)||0,rate:parseFloat(inp[3]?.value)||0};
  });
}

function onCurrencyChange(){
  const cur=document.getElementById('fCurrency')?.value||getBrand().currency||'PKR';
  const baseCur=getBrand().currency||'PKR';
  const wrap=document.getElementById('fExRateWrap');
  if(wrap)wrap.style.display=(cur!==baseCur)?'':'none';
  const lbl=document.querySelector('#fExRateWrap .lbl');
  if(lbl)lbl.textContent=`Exchange Rate (1 ${cur} = ? ${baseCur})`;
  document.querySelectorAll('.curLbl').forEach(e=>e.textContent=cur);
}

function recalc(){
  const isChallan=_formType==='Challan';
  const showHS=['SalesTaxInvoice','CommercialBill'].includes(_formType);
  const qIdx=showHS?3:2,rIdx=showHS?4:3;
  const tax=parseFloat(document.getElementById('fTaxRate')?.value)||0;
  const disc=parseFloat(document.getElementById('fDiscount')?.value)||0;
  let sub=0;
  document.querySelectorAll('#itemsBody tr').forEach(tr=>{
    const id=tr.id.replace('ir_','');const inp=tr.querySelectorAll('input');
    const q=parseFloat(inp[qIdx]?.value)||0;
    const r=isChallan?0:parseFloat(inp[rIdx]?.value)||0;
    const s=q*r,x=s*(tax/100);sub+=s;
    if(!isChallan){const se=document.getElementById('is_'+id),xe=document.getElementById('ix_'+id),te=document.getElementById('it_'+id);if(se)se.textContent=fmtNum(s);if(xe)xe.textContent=tax>0?fmtNum(x):'—';if(te)te.textContent=fmtNum(s+x);}
  });
  if(!isChallan){const dA=sub*(disc/100),tx=(sub-dA)*(tax/100),tot=(sub-dA)+tx;const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};set('tSub',fmtNum(sub));set('tDisc',fmtNum(dA));set('tTax',fmtNum(tx));set('tTot',fmtNum(tot));set('tTaxPct',tax);const dr=document.getElementById('tDR');const tr2=document.getElementById('tTR');if(dr)dr.style.display=disc>0?'':'none';if(tr2)tr2.style.display=tax>0?'':'none';}
}

function autoFillCust(v){const db=window.DB||STATE;const c=db.customers.find(x=>x.name===v);if(!c)return;const s=(id,v2)=>{const e=document.getElementById(id);if(e)e.value=v2;};s('fCustAddr',c.address||'');s('fCustPhone',c.phone||'');s('fCustNTN',c.ntn||'');}
function autoFillSupp(v){const db=window.DB||STATE;const s2=db.suppliers.find(x=>x.name===v);if(!s2)return;const s=(id,v2)=>{const e=document.getElementById(id);if(e)e.value=v2;};s('fSuppAddr',s2.address||'');s('fSuppPhone',s2.phone||'');s('fSuppNTN',s2.ntn||'');}
function autoFillProd(inp,rowId){const db=window.DB||STATE;const p=db.products.find(x=>x.name===inp.value);if(!p)return;const tr=document.getElementById('ir_'+rowId);if(!tr)return;const inputs=tr.querySelectorAll('input');const showHS=['SalesTaxInvoice','CommercialBill'].includes(_formType);const uIdx=showHS?2:1,rIdx=showHS?4:3;if(inputs[uIdx])inputs[uIdx].value=p.unit||'';
  // fill the rate even for Challan (now a hidden input) so the amount carries through to any Invoice made from it later.
  if(inputs[rIdx])inputs[rIdx].value=p.saleRate||0;
  recalc();}
function toggleChip(id,el){el.classList.toggle('on');}
function loadFromChallans(){const db=window.DB||STATE;const sel=Array.from(document.querySelectorAll('#cChips .chip.on')).map(el=>{const m=el.getAttribute('onclick').match(/'([^']+)'/);return m?m[1]:null;}).filter(Boolean);if(!sel.length)return toast('⚠️ No challans selected!');const linked=db.challans.filter(c=>sel.includes(c.id));const items=linked.flatMap(c=>(c.items||[]));const tb=document.getElementById('itemsBody');if(!tb)return;tb.innerHTML='';_rc=0;items.forEach(it=>addRow(it));const f=linked[0];if(f?.customerName){const e=document.getElementById('fCustName');if(e){e.value=f.customerName;autoFillCust(f.customerName);}}recalc();toast('✅ Items loaded!');}

function vReq(fId,eId,msg){const e=document.getElementById(fId);const er=document.getElementById(eId);if(!e)return true;const ok=e.value.trim().length>0;e.classList.toggle('invalid',!ok);if(er){er.textContent=msg||'Required.';er.classList.toggle('show',!ok);}return ok;}
function clearV(){document.querySelectorAll('.invalid').forEach(e=>e.classList.remove('invalid'));document.querySelectorAll('.err').forEach(e=>e.classList.remove('show'));}

// ═══ DOC FORM ═══
function docFormHTML(type,doc2){
  const db=window.DB||STATE;
  _formType=type;
  const isNew=!doc2||!doc2.id;
  const pfx={Quotation:'QT',Challan:'DC',Invoice:'INV',SalesTaxInvoice:'STI',CommercialBill:'CB'}[type]||'DOC';
  const isChallan=type==='Challan';
  const isSTI=type==='SalesTaxInvoice';
  const isCB=type==='CommercialBill';
  const d=isNew?{id:genId(pfx),number:genId(pfx),date:today(),dueDate:'',customerName:'',customerAddress:'',customerPhone:'',customerNTN:'',items:[{description:'',unit:'',qty:1,rate:0}],taxRate:18,discount:0,notes:'',status:STATUS[type]?.[2]||'Draft',linkedChallanIds:[],driver:'',vehicle:'',dispatchDate:''}:{...doc2,customerName:cleanText(doc2.customerName),customerAddress:cleanText(doc2.customerAddress),notes:cleanText(doc2.notes)};
  const cNames=db.customers.map(c=>c.name);
  const showChips=['Invoice','SalesTaxInvoice','CommercialBill'].includes(type);
  const chips=showChips?db.challans.filter(c=>c.status!=='Invoiced').map(c=>`<span class="chip${(d.linkedChallanIds||[]).includes(c.id)?' on':''}" onclick="toggleChip('${c.id}',this)">${esc(c.number)} — ${esc(c.customerName)}</span>`).join(''):'' ;
  const{subtotal,discountAmt,taxAmt,total}=calcDoc(d.items,d.taxRate,d.discount);
  const baseCur=getBrand().currency||'PKR';
  const docCur=d.currency||baseCur;
  const showRate=docCur!==baseCur;

  // Challan form: no rate/tax/discount fields
  const detailFields=isChallan?`
    <div class="g2">
      <div class="fld"><label class="lbl">Date</label><input type="date" class="inp" id="fDate" value="${esc(d.date)}"></div>
      <div class="fld"><label class="lbl">Dispatch Date</label><input type="date" class="inp" id="fDispDate" value="${esc(d.dispatchDate||'')}"></div>
      <div class="fld"><label class="lbl">Status</label><select class="inp" id="fStatus">${STATUS[type].map(s=>`<option${d.status===s?' selected':''}>${s}</option>`).join('')}</select></div>
    </div>
    <div class="g2" style="margin-top:6px;">
      <div class="fld"><label class="lbl">Driver</label><input class="inp" id="fDriver" value="${esc(d.driver||'')}"></div>
      <div class="fld"><label class="lbl">Vehicle No.</label><input class="inp" id="fVehicle" value="${esc(d.vehicle||'')}"></div>
    </div>`
  :`<div class="g2">
      <div class="fld"><label class="lbl">Date</label><input type="date" class="inp" id="fDate" value="${esc(d.date)}"></div>
      <div class="fld"><label class="lbl">${type==='Quotation'?'Valid Till':'Due Date'}</label><input type="date" class="inp" id="fDue" value="${esc(d.dueDate||'')}"></div>
      <div class="fld"><label class="lbl">Tax Rate</label><select class="inp" id="fTaxRate" onchange="recalc()">${TAX_OPT.map(t=>`<option value="${t}"${d.taxRate==t?' selected':''}>${t===0?'0% (Tax Free)':t+'% GST'}</option>`).join('')}</select></div>
      <div class="fld"><label class="lbl">Discount %</label><input type="number" class="inp" id="fDiscount" value="${d.discount||0}" min="0" max="100" oninput="recalc()"></div>
      <div class="fld"><label class="lbl">Currency</label><select class="inp" id="fCurrency" onchange="onCurrencyChange()">${CURRENCIES.map(c=>`<option${docCur===c?' selected':''}>${c}</option>`).join('')}</select></div>
      <div class="fld" id="fExRateWrap" style="${showRate?'':'display:none'}"><label class="lbl">Exchange Rate (1 ${docCur} = ? ${baseCur})</label><input type="number" class="inp" id="fExRate" value="${d.exRate||1}" min="0" step="0.0001" oninput="recalc()"></div>
      <div class="fld"><label class="lbl">Status</label><select class="inp" id="fStatus">${STATUS[type].map(s=>`<option${d.status===s?' selected':''}>${s}</option>`).join('')}</select></div>
    </div>`;

  const itemsTableHead=isChallan
    ?`<tr style="background:var(--navy);"><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">DESCRIPTION</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">UNIT</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">QTY</th><th></th></tr>`
    :`<tr style="background:var(--navy);"><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">DESCRIPTION</th>${(isSTI||isCB)?`<th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">HS CODE</th>`:''}<th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">UNIT</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">QTY</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">RATE</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;text-align:right;">SUBTOTAL</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;text-align:right;">TAX</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;text-align:right;">TOTAL</th><th></th></tr>`;

  const totalsBlock=isChallan?'':`
    <div style="display:flex;justify-content:flex-end;margin-top:14px;">
      <div class="totbox">
        <div class="totr"><span>Subtotal</span><span><span class="curLbl">${docCur}</span> <span id="tSub">${fmtNum(subtotal)}</span></span></div>
        <div class="totr" id="tDR" style="${d.discount>0?'':'display:none'}"><span>Discount %</span><span>-<span class="curLbl">${docCur}</span> <span id="tDisc">${fmtNum(discountAmt)}</span></span></div>
        <div class="totr" id="tTR" style="${d.taxRate>0?'':'display:none'}"><span>GST (<span id="tTaxPct">${d.taxRate}</span>%)</span><span><span class="curLbl">${docCur}</span> <span id="tTax">${fmtNum(taxAmt)}</span></span></div>
        <div class="tott"><span>TOTAL</span><span><span class="curLbl">${docCur}</span> <span id="tTot">${fmtNum(total)}</span></span></div>
      </div>
    </div>`;

  return`
  <div class="mh">
    <div><div class="mt">${isNew?'New':'Edit'} ${type}</div><div style="font-size:11px;color:var(--muted);margin-top:2px;">No: <strong>${esc(d.number)}</strong></div></div>
    <div style="display:flex;gap:8px;">
      <button class="btn bo bs" onclick="printFormNow('${type}')">🖨️ Print</button>
      <button class="btn bg bs" onclick="closeMod()">✕</button>
    </div>
  </div>
  <input type="hidden" id="fId" value="${esc(d.id)}">
  <div class="fld" style="margin-bottom:14px;"><label class="lbl">📄 Document Number *</label><input class="inp" id="fNum" value="${esc(d.number)}" placeholder="Enter number e.g. INV-001"></div>
  ${['Invoice','SalesTaxInvoice','CommercialBill'].includes(type)?`<div class="cbox"><div style="font-size:12px;font-weight:700;color:var(--ink);margin-bottom:8px;">📦 Link Delivery Challans</div><div id="cChips">${chips||'<span style="font-size:12px;color:var(--muted);">No pending challans</span>'}</div>${chips?`<button class="btn bp bs" style="margin-top:8px;" onclick="loadFromChallans()">📥 Load Items from Challans</button>`:''}</div>`:''}

  <div class="g2" style="margin-bottom:14px;">
    <div class="card" style="margin:0;padding:14px;">
      <div class="ct">👤 Bill To</div>
      <div class="fld"><label class="lbl">Customer Name *</label>
        <input list="cust-dl" class="inp" id="fCustName" value="${esc(d.customerName)}" placeholder="Search or type" oninput="autoFillCust(this.value);clearV()">
        <div class="err" id="eCust">Customer name required.</div>${dl('cust-dl',cNames)}</div>
      <div class="fld"><label class="lbl">Address</label><textarea class="inp" id="fCustAddr" style="min-height:58px;">${esc(d.customerAddress)}</textarea></div>
      <div class="g2">
        <div class="fld"><label class="lbl">Phone</label><input class="inp" id="fCustPhone" value="${esc(d.customerPhone||'')}"></div>
        <div class="fld"><label class="lbl">NTN/STRN</label><input class="inp" id="fCustNTN" value="${esc(d.customerNTN||'')}"></div>
      </div>
    </div>
    <div class="card" style="margin:0;padding:14px;">
      <div class="ct">📅 Details</div>
      ${detailFields}
    </div>
  </div>

  <div class="card" style="margin-bottom:14px;padding:14px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <div class="ct" style="margin:0;">📦 Items *</div>
      <button class="btn bp bs" onclick="addRow()">+ Add Row</button>
    </div>
    <div class="err" id="eItems" style="margin-bottom:8px;">Add at least one item.</div>
    <div class="tw"><table style="width:100%;border-collapse:collapse;">
      <thead>${itemsTableHead}</thead>
      <tbody id="itemsBody"></tbody>
    </table></div>
    ${dl('prod-dl',(window.DB||STATE).products.map(p=>p.name))}
    ${totalsBlock}
  </div>

  <div class="card" style="margin-bottom:14px;padding:14px;">
    <label class="lbl">Notes / Terms</label>
    <textarea class="inp" id="fNotes" placeholder="Payment terms, delivery notes...">${esc(d.notes||'')}</textarea>
  </div>

  <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
    <button class="btn bg" onclick="closeMod()">Cancel</button>
    <button class="btn bp bl" onclick="saveForm('${type}')">💾 Save ${type} <span style="opacity:.65;font-weight:400;font-size:11px;">(Shift+S)</span></button>
  </div>`;
}

async function saveForm(type){
  if(!requirePerm(DOC_TYPE_MODULE[type]||'quotations','write')) return;
  const db=window.DB||STATE;clearV();
  const ok1=vReq('fCustName','eCust','Customer name required.');
  const rows=getRows();const ok2=rows.length>0&&rows[0].description.trim()!=='';
  if(!ok2){const e=document.getElementById('eItems');if(e)e.classList.add('show');}
  if(!ok1||!ok2)return toast('⚠️ Fill required fields!');
  const g=id=>document.getElementById(id)?.value||'';
  const isChallan=type==='Challan';
  const tax=isChallan?0:parseFloat(g('fTaxRate'))||0;
  const disc=isChallan?0:parseFloat(g('fDiscount'))||0;
  const{subtotal,discountAmt,taxAmt,total}=calcDoc(rows,tax,disc);
  const chips=Array.from(document.querySelectorAll('#cChips .chip.on')).map(el=>{const m=el.getAttribute('onclick').match(/'([^']+)'/);return m?m[1]:null;}).filter(Boolean);
  const baseCur=getBrand().currency||'PKR';
  const currency=isChallan?baseCur:(g('fCurrency')||baseCur);
  // A foreign-currency document with no real exchange rate (blank or still the default 1) would be
  // counted 1:1 in the base currency on the Dashboard, so ask before saving it that way.
  if(!isChallan&&currency!==baseCur){
    const typedRate=parseFloat(g('fExRate'));
    if(!typedRate||typedRate===1){
      if(!confirm(`Exchange rate is ${typedRate||'empty'}. This ${currency} document will be counted as ${baseCur} 1:1 on the Dashboard and reports.\n\nPress Cancel to go back and enter the real rate (1 ${currency} = ? ${baseCur}).`))return;
    }
  }
  const exRate=(isChallan||currency===baseCur)?1:(parseFloat(g('fExRate'))||1);
  const totalBase=+(total*exRate).toFixed(2);
  const doc2={id:g('fId'),number:g('fNum'),type,date:g('fDate'),dueDate:isChallan?'':g('fDue'),
    customerName:cleanText(g('fCustName')),customerAddress:cleanText(g('fCustAddr')),
    customerPhone:cleanText(g('fCustPhone')),customerNTN:cleanText(g('fCustNTN')),
    taxRate:tax,discount:disc,status:g('fStatus'),notes:cleanText(g('fNotes')),
    driver:cleanText(g('fDriver')||''),vehicle:cleanText(g('fVehicle')||''),
    dispatchDate:g('fDispDate')||'',linkedChallanIds:chips,
    items:rows.map(r=>({...r,description:cleanText(r.description),unit:cleanText(r.unit)})),
    subtotal,discountAmt,taxAmt,total,currency,exRate,totalBase,updatedAt:new Date().toISOString()};
  const key={Quotation:'quotations',Challan:'challans',Invoice:'invoices',SalesTaxInvoice:'salestaxinvoices',CommercialBill:'commercialbills'}[type];
  const old=db[key]?.find(x=>x.id===doc2.id);
  // Only now (a real save) do we consume/advance the document number counter —
  // merely opening the form to preview a number must not skip one.
  if(!old){const pfx={Quotation:'QT',Challan:'DC',Invoice:'INV',SalesTaxInvoice:'STI',CommercialBill:'CB'}[type];if(pfx)await reserveNumberFor(pfx,doc2);}
  // FIX #4: centralized stock handling with reverse support
  handleStockChange(key, doc2, old);
  const ok=await window.FSAVE(key,doc2);
  if(!ok){ handleStockChange(key, old||{status:'__none__'}, doc2); return; } // save failed — undo the local stock adjustment, leave the form open so nothing looks saved when it wasn't
  autoAddNewProducts(doc2.items,'rate'); // any typed item that isn't already in the catalog gets added automatically
  // FIX #3: audit log
  addAudit(old?'EDIT':'CREATE', key, doc2.number, `Status: ${doc2.status}, Total: ${fmtDoc(doc2)}`);
  if(['Invoice','SalesTaxInvoice','CommercialBill'].includes(type)&&chips.length){for(const id of chips){const idx=db.challans.findIndex(c=>c.id===id);if(idx>=0){db.challans[idx].status='Invoiced';await window.FSAVE('challans',db.challans[idx]);}}}
  toast('✅ Saved!');
  closeAllMods();renderApp();
}

function printFormNow(type){
  const rows=getRows();const g=id=>document.getElementById(id)?.value||'';
  const isChallan=type==='Challan';
  const tax=isChallan?0:parseFloat(g('fTaxRate'))||0;
  const disc=isChallan?0:parseFloat(g('fDiscount'))||0;
  const{subtotal,discountAmt,taxAmt,total}=calcDoc(rows,tax,disc);
  const printType=isChallan?'Delivery Challan':type;
  printDoc({number:g('fNum'),date:g('fDate'),dueDate:isChallan?'':g('fDue'),
    customerName:cleanText(g('fCustName')),customerAddress:cleanText(g('fCustAddr')),
    customerPhone:cleanText(g('fCustPhone')),customerNTN:cleanText(g('fCustNTN')||''),driver:cleanText(g('fDriver')||''),
    vehicle:cleanText(g('fVehicle')||''),dispatchDate:g('fDispDate')||'',
    taxRate:tax,discount:disc,notes:cleanText(g('fNotes')),
    currency:isChallan?'':(g('fCurrency')||''),
    items:rows.map(r=>({...r,description:cleanText(r.description)})),
    subtotal,discountAmt,taxAmt,total},printType);
}

function openDocForm(type,existing){
  _formType=type;
  openMod(docFormHTML(type,existing||null));
  setTimeout(()=>{_rc=0;const tb=document.getElementById('itemsBody');if(tb){tb.innerHTML='';((existing&&existing.items)||[{description:'',unit:'',qty:1,rate:0}]).forEach(it=>addRow(it));}recalc();},0);
}
function convertDoc(fromDoc,toType){
  const pfx={Quotation:'QT',Challan:'DC',Invoice:'INV',SalesTaxInvoice:'STI',CommercialBill:'CB'}[toType]||'DOC';
  // Link challan for Sales Tax Invoice and Commercial Bill too
  const linkTypes=['Invoice','SalesTaxInvoice','CommercialBill'];
  const nd={
    ...fromDoc,
    id:genId(pfx),
    number:genId(pfx),
    date:today(),
    status:STATUS[toType]?.[0]||'Draft',
    linkedFrom:fromDoc.number,
    linkedChallanIds:linkTypes.includes(toType)?[fromDoc.id]:[]
  };
  openDocForm(toType,nd);
}

// ═══ PURCHASE FORM ═══
function purchaseFormHTML(doc2){
  const db=window.DB||STATE;_formType='Purchase';
  const isNew=!doc2||!doc2.id;
  const d=isNew?{id:genId('PO'),number:genId('PO'),grnNo:'',date:today(),expectedDelivery:'',supplierName:'',supplierAddress:'',supplierPhone:'',supplierNTN:'',items:[{description:'',unit:'',qty:1,rate:0}],taxRate:18,discount:0,notes:'',status:'Draft',receivedDate:''}:{...doc2,supplierName:cleanText(doc2.supplierName||''),notes:cleanText(doc2.notes||'')};
  const sNames=db.suppliers.map(s=>s.name);
  const{subtotal,discountAmt,taxAmt,total}=calcDoc(d.items,d.taxRate,d.discount);
  return`
  <div class="mh"><div><div class="mt">${isNew?'New':'Edit'} Purchase Order</div><div style="font-size:11px;color:var(--muted);">PO: <strong>${esc(d.number)}</strong></div></div>
    <div style="display:flex;gap:8px;"><button class="btn bo bs" onclick="printPONow()">🖨️ Print</button><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  </div>
  <input type="hidden" id="fId" value="${esc(d.id)}">
  <div class="fld" style="margin-bottom:14px;"><label class="lbl">📄 PO Number *</label><input class="inp" id="fNum" value="${esc(d.number)}" placeholder="Enter PO number e.g. PO-001"></div>
  <div class="ponote">🛒 Stock auto-increases when status = "GRN Received"</div>
  <div class="g2" style="margin-bottom:14px;">
    <div class="card" style="margin:0;padding:14px;">
      <div class="ct">🏭 Supplier</div>
      <div class="fld"><label class="lbl">Supplier Name *</label>
        <input list="supp-dl" class="inp" id="fSuppName" value="${esc(d.supplierName||'')}" placeholder="Search supplier" oninput="autoFillSupp(this.value);clearV()">
        <div class="err" id="eSupp">Supplier name required.</div>${dl('supp-dl',sNames)}</div>
      <div class="fld"><label class="lbl">Address</label><textarea class="inp" id="fSuppAddr" style="min-height:58px;">${esc(d.supplierAddress||'')}</textarea></div>
      <div class="g2">
        <div class="fld"><label class="lbl">Phone</label><input class="inp" id="fSuppPhone" value="${esc(d.supplierPhone||'')}"></div>
        <div class="fld"><label class="lbl">NTN/STRN</label><input class="inp" id="fSuppNTN" value="${esc(d.supplierNTN||'')}"></div>
      </div>
    </div>
    <div class="card" style="margin:0;padding:14px;">
      <div class="ct">📅 PO Details</div>
      <div class="g2">
        <div class="fld"><label class="lbl">PO Date</label><input type="date" class="inp" id="fDate" value="${esc(d.date)}"></div>
        <div class="fld"><label class="lbl">Expected Delivery</label><input type="date" class="inp" id="fDue" value="${esc(d.expectedDelivery||'')}"></div>
        <div class="fld"><label class="lbl">GRN Number</label><input class="inp" id="fGrn" value="${esc(d.grnNo||'')}" placeholder="Auto-generated"></div>
        <div class="fld"><label class="lbl">Received Date</label><input type="date" class="inp" id="fRecDate" value="${esc(d.receivedDate||'')}"></div>
        <div class="fld"><label class="lbl">Tax Rate</label><select class="inp" id="fTaxRate" onchange="recalc()">${TAX_OPT.map(t=>`<option value="${t}"${d.taxRate==t?' selected':''}>${t===0?'0% (Tax Free)':t+'% GST'}</option>`).join('')}</select></div>
        <div class="fld"><label class="lbl">Discount %</label><input type="number" class="inp" id="fDiscount" value="${d.discount||0}" min="0" max="100" oninput="recalc()"></div>
        <div class="fld"><label class="lbl">Status</label><select class="inp" id="fStatus">${STATUS.Purchase.map(s=>`<option${d.status===s?' selected':''}>${s}</option>`).join('')}</select></div>
      </div>
    </div>
  </div>
  <div class="card" style="margin-bottom:14px;padding:14px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <div class="ct" style="margin:0;">📦 Items *</div><button class="btn bp bs" onclick="addRow()">+ Add Row</button>
    </div>
    <div class="err" id="eItems" style="margin-bottom:8px;">Add at least one item.</div>
    <div class="tw"><table style="width:100%;border-collapse:collapse;">
      <thead><tr style="background:var(--navy);"><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">DESCRIPTION</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">UNIT</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">QTY</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;">PURCHASE RATE</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;text-align:right;">SUBTOTAL</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;text-align:right;">TAX</th><th style="color:var(--on-primary);padding:9px 8px;font-size:10px;text-align:right;">TOTAL</th><th></th></tr></thead>
      <tbody id="itemsBody"></tbody>
    </table></div>
    ${dl('prod-dl',(window.DB||STATE).products.map(p=>p.name))}
    <div style="display:flex;justify-content:flex-end;margin-top:14px;">
      <div class="totbox">
        <div class="totr"><span>Subtotal</span><span>PKR <span id="tSub">${fmtNum(subtotal)}</span></span></div>
        <div class="totr" id="tDR" style="display:none"><span>Discount</span><span>-PKR <span id="tDisc">0.00</span></span></div>
        <div class="totr" id="tTR" style="${d.taxRate>0?'':'display:none'}"><span>GST (<span id="tTaxPct">${d.taxRate}</span>%)</span><span>PKR <span id="tTax">${fmtNum(taxAmt)}</span></span></div>
        <div class="tott"><span>TOTAL</span><span>PKR <span id="tTot">${fmtNum(total)}</span></span></div>
      </div>
    </div>
  </div>
  <div class="card" style="margin-bottom:14px;padding:14px;"><label class="lbl">Notes</label><textarea class="inp" id="fNotes">${esc(d.notes||'')}</textarea></div>
  <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
    <button class="btn bg" onclick="closeMod()">Cancel</button>
    <button class="btn bp bl" onclick="savePO()">💾 Save Purchase Order</button>
  </div>`;
}

async function savePO(){
  if(!requirePerm('purchases','write')) return;
  const db=window.DB||STATE;clearV();
  const ok1=vReq('fSuppName','eSupp','Supplier name required.');
  const rows=getRows();const ok2=rows.length>0&&rows[0].description.trim()!=='';
  if(!ok2){const e=document.getElementById('eItems');if(e)e.classList.add('show');}
  if(!ok1||!ok2)return toast('⚠️ Fill required fields!');
  const g=id=>document.getElementById(id)?.value||'';
  const tax=parseFloat(g('fTaxRate'))||0,disc=parseFloat(g('fDiscount'))||0;
  const{subtotal,discountAmt,taxAmt,total}=calcDoc(rows,tax,disc);const ns=g('fStatus');
  const doc2={id:g('fId'),number:g('fNum'),grnNo:g('fGrn')||genId('GRN'),date:g('fDate'),expectedDelivery:g('fDue'),receivedDate:g('fRecDate'),supplierName:cleanText(g('fSuppName')),supplierAddress:cleanText(g('fSuppAddr')),supplierPhone:cleanText(g('fSuppPhone')),supplierNTN:cleanText(g('fSuppNTN')),taxRate:tax,discount:disc,status:ns,notes:cleanText(g('fNotes')),items:rows.map(r=>({...r,description:cleanText(r.description)})),subtotal,discountAmt,taxAmt,total,updatedAt:new Date().toISOString()};
  const old=db.purchases?.find(x=>x.id===doc2.id);
  if(!old)await reserveNumberFor('PO',doc2);
  handleStockChange('purchases', doc2, old);
  const ok=await window.FSAVE('purchases',doc2);
  if(!ok){ handleStockChange('purchases', old||{status:'__none__'}, doc2); return; }
  addAudit(old?'EDIT':'CREATE','purchases',doc2.number,`Status: ${ns}`);
  toast('✅ Saved!');
  closeAllMods();renderApp();
}
function printPONow(){const rows=getRows();const g=id=>document.getElementById(id)?.value||'';const tax=parseFloat(g('fTaxRate'))||0,disc=parseFloat(g('fDiscount'))||0;const{subtotal,discountAmt,taxAmt,total}=calcDoc(rows,tax,disc);printDoc({number:g('fNum'),grnNo:g('fGrn'),date:g('fDate'),supplierName:cleanText(g('fSuppName')),supplierAddress:cleanText(g('fSuppAddr')),supplierPhone:cleanText(g('fSuppPhone')),taxRate:tax,discount:disc,notes:cleanText(g('fNotes')),items:rows.map(r=>({...r,description:cleanText(r.description)})),subtotal,discountAmt,taxAmt,total},'Purchase Order');}
function openPO(existing){_formType='Purchase';openMod(purchaseFormHTML(existing||null));setTimeout(()=>{_rc=0;const tb=document.getElementById('itemsBody');if(tb){tb.innerHTML='';((existing&&existing.items)||[{description:'',unit:'',qty:1,rate:0}]).forEach(it=>addRow(it));}recalc();},0);}

// SEARCH
let _st2=null;
function filterTable(){clearTimeout(_st2);_st2=setTimeout(()=>{const q=(document.getElementById('srch')?.value||'').toLowerCase();document.querySelectorAll('#docTbl tbody tr').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(q)?'':'none');},150);}

// ═══ SAFE DOC ACTION DISPATCH (avoids fragile inline JSON in onclick — fixes Edit button breaking on special characters) ═══
function docAction(action,key,id,arg){
  const db=window.DB||STATE;
  const d=(db[key]||[]).find(x=>x.id===id);
  if(!d)return toast('⚠️ Document not found');
  if(action==='edit')return key==='purchases'?openPO(d):openDocForm(arg,d);
  if(action==='print')return printDoc(d,arg);
  if(action==='whatsapp')return shareOnWhatsApp(d,arg);
  if(action==='convert')return convertDoc(d,arg);
}

// ═══ DOC LIST ═══
function docList(type){
  const db=window.DB||STATE;
  const key={Quotation:'quotations',Challan:'challans',Invoice:'invoices',SalesTaxInvoice:'salestaxinvoices',CommercialBill:'commercialbills',Purchase:'purchases'}[type];
  const title={Quotation:'Quotations',Challan:'Delivery Challans',Invoice:'Invoices',SalesTaxInvoice:'Sales Tax Invoices',CommercialBill:'Commercial Bills',Purchase:'Purchases'}[type];
  const icon={Quotation:'📋',Challan:'🚚',Invoice:'🧾',SalesTaxInvoice:'🧾',CommercialBill:'📄',Purchase:'🛒'}[type];
  const cvt={Quotation:'Challan',Challan:'multi',Invoice:null,SalesTaxInvoice:null,CommercialBill:null,Purchase:null}[type];
  const canCreate=canWrite(DOC_TYPE_MODULE[type]||'quotations');
  const docs=db[key]||[];
  return`
  <div class="page">
    <div class="ph"><div><div class="pt">${icon} ${title}</div><div class="ps">${docs.length} document${docs.length!==1?'s':''}</div></div>
      ${canCreate?`<button class="btn bp bl" onclick="${type==='Purchase'?'openPO()':type==='SalesTaxInvoice'?'openDocForm(\'SalesTaxInvoice\')':type==='CommercialBill'?'openDocForm(\'CommercialBill\')':'openDocForm(\''+type+'\')'}">+ New ${type==='SalesTaxInvoice'?'Sales Tax Invoice':type==='CommercialBill'?'Commercial Bill':type}${type==='Purchase'?'':' <span style="opacity:.65;font-weight:400;font-size:11px;">(Shift+N)</span>'}</button>`:''}
    </div>
    <div class="card" style="padding:12px;"><input class="inp" placeholder="🔍 Search... (Shift+K)" id="srch" oninput="filterTable()" style="max-width:340px;"></div>
    <div class="card" style="padding:0;overflow:hidden;">
    ${docs.length===0?`<div class="empty"><div class="ei">${icon}</div><p>No ${title.toLowerCase()} yet.${canCreate?` Click <strong>"+ New ${type}"</strong> to create one.`:''}</p></div>`:`
    <div class="tw"><table id="docTbl">
      <thead><tr><th>NUMBER</th><th>CUSTOMER/SUPPLIER</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
      <tbody>${[...docs].sort((a,b)=>new Date(b.date)-new Date(a.date)).map(d=>`
      <tr>
        <td style="font-weight:700;color:var(--ink);">${esc(d.number)}</td>
        <td>${esc(cleanText(d.customerName||d.supplierName||'—'))}</td>
        <td>${fmtD(d.date)}</td>
        <td style="font-weight:700;">${fmtDoc(d)}</td>
        <td><span class="bdg bg-${bColor(d.status)}">${esc(d.status)}</span></td>
        <td><div style="display:flex;gap:5px;flex-wrap:wrap;">
          <button class="btn bo bs" onclick="docAction('edit','${key}','${d.id}','${type}')">✏️ Edit</button>
          <button class="btn bo bs" onclick="docAction('print','${key}','${d.id}','${type==='Challan'?'Delivery Challan':type==='Purchase'?'Purchase Order':type}')">🖨️</button>
          <button class="btn bg bs" onclick="docAction('whatsapp','${key}','${d.id}','${type==='Challan'?'Delivery Challan':type==='Purchase'?'Purchase Order':type}')">💬</button>
          ${cvt==='multi'?`
            <button class="btn bp bs" style="background:var(--green);" onclick="docAction('convert','${key}','${d.id}','Invoice')">→ Invoice</button>
            <button class="btn bp bs" onclick="docAction('convert','${key}','${d.id}','SalesTaxInvoice')">→ Sales Tax</button>
            <button class="btn bp bs" style="background:#BFD8F5;" onclick="docAction('convert','${key}','${d.id}','CommercialBill')">→ Com. Bill</button>
          `:cvt?`<button class="btn bp bs" onclick="docAction('convert','${key}','${d.id}','${cvt}')">→ ${cvt}</button>`:''}
          <button class="btn bd bs" onclick="confirmAndDelete('${key}','${d.id}','${esc(d.number||d.id)}')">🗑️</button>
        </div></td>
      </tr>`).join('')}
      </tbody>
    </table></div>`}
    ${window.HAS_MORE&&window.HAS_MORE[key]?`<div style="padding:14px;text-align:center;border-top:1px solid var(--border);">
      <button class="btn bo" onclick="loadMoreCol('${key}')" id="loadMoreBtn_${key}">⬇️ Load older ${title.toLowerCase()}</button>
      <div style="font-size:11px;color:var(--muted);margin-top:6px;">Showing the ${docs.length} most recent — older records aren't loaded until you ask, to keep things fast.</div>
    </div>`:''}
    </div>
  </div>`;
}

// ═══ DASHBOARD ═══
function renderSubscriptionBanner(){
  const c=window.COMPANY_ACCOUNT;
  if(!c||localStorage.getItem('mk_demo')==='1')return'';
  if(c.status==='active')return'';
  if(c.status==='trial'){
    const days=Math.ceil((new Date(c.trialEndsAt)-new Date())/86400000);
    if(days>3)return `<div class="data-warn">🎉 <strong>Free Trial:</strong> ${days} day${days===1?'':'s'} remaining. <button class="btn bp bs" style="margin-left:8px;" onclick="_setTab='billing';go('settings')">Upgrade</button></div>`;
    if(days>0)return `<div class="data-warn" style="background:#FFE0B2;border-color:#FF9800;">⏳ <strong>Trial ending soon:</strong> ${days} day${days===1?'':'s'} left. Upgrade to avoid losing edit access. <button class="btn bd bs" style="margin-left:8px;" onclick="_setTab='billing';go('settings')">Upgrade Now</button></div>`;
    return `<div class="data-warn" style="background:#F8D7DA;border-color:#C0392B;color:#721C24;">⛔ <strong>Trial expired.</strong> Your data is safe and you can still view everything, but adding/editing is disabled until you upgrade. <button class="btn bd bs" style="margin-left:8px;" onclick="_setTab='billing';go('settings')">Upgrade Now</button></div>`;
  }
  if(c.status==='expired'||c.status==='suspended')return `<div class="data-warn" style="background:#F8D7DA;border-color:#C0392B;color:#721C24;">⛔ <strong>Subscription ${esc(c.status)}.</strong> Viewing only — contact support to reactivate.</div>`;
  return'';
}

function renderDash(){
  const db=window.DB||STATE;
  const inv=db.invoices||[],chal=db.challans||[],quot=db.quotations||[],prods=db.products||[],pmts=db.payments||[];
  // "Sales" spans every sales-type document a business can issue — not just the
  // plain "Invoice" type. A company that only ever creates Sales Tax Invoices or
  // Commercial Bills (common for FBR-registered businesses) still has real sales.
  const allSalesDocs=[...inv,...(db.salestaxinvoices||[]),...(db.commercialbills||[])];
  const tSales=allSalesDocs.reduce((s,i)=>s+docBase(i),0);
  const tPaid=pmts.filter(p=>p.type==='received').reduce((s,p)=>s+(+p.amount||0),0)+unrecordedReceivedSales();
  // Pending = every sale not yet received (Draft/Sent/Unpaid/Partial remainders), so Total Sales = Received + Pending.
  const tPend=Math.max(tSales-tPaid,0);
  const pDel=chal.filter(c=>c.status==='Pending'||c.status==='Dispatched').length;
  const recent=[...inv.map(d=>({...d,_t:'Invoice'})),...chal.map(d=>({...d,_t:'Challan'})),...quot.map(d=>({...d,_t:'Quotation'})),...(db.salestaxinvoices||[]).map(d=>({...d,_t:'STI'})),...(db.commercialbills||[]).map(d=>({...d,_t:'CB'}))].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,8);
  const low=prods.filter(p=>(+p.stock||0)<=(+p.minStock||5));
  // FIX #4: Data warning in demo mode
  const demoWarn=localStorage.getItem('mk_demo')==='1'?`<div class="data-warn">⚠️ <strong>Demo Mode:</strong> Data saves in browser only. Clear browser cache = data lost. Connect Firebase for permanent cloud storage. <button class="btn bp bs" onclick="localStorage.removeItem('mk_demo');location.reload();" style="margin-left:8px;">🔥 Connect Firebase</button></div>`:'';
  const subWarn=renderSubscriptionBanner();
  return`
  <div class="page">
    ${demoWarn}
    ${subWarn}
    <div class="ph">
      <div><div class="pt">🏠 Dashboard</div><div class="ps">${fmtD(today())} — ${esc(BRAND().name)} Business Suite</div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn bo bs" onclick="openShortcutsModal()">⌨️ Shortcuts</button>
        <button class="btn bo bs" onclick="go('settings')">⚙️ Company Settings</button>
        <button class="btn bo bs" onclick="openBackupModal()">📥 Backup</button>
        <button class="btn bo bs" onclick="openImportModal()">📊 Import CSV/Excel</button>
        <button class="btn bo bs" onclick="openRoleSettings()">👤 ${esc(ROLE_LABELS[myRole()]||myRole())}</button>
        <button class="btn bo bs" onclick="openStampSettings()">🖋️ Stamp</button>
      </div>
    </div>
    ${(isAdmin()&&['quotations','challans','invoices','salestaxinvoices','commercialbills','purchases','customers','suppliers','products','payments','expenses'].every(c=>!((window.DB||STATE)[c]||[]).length))?`<div class="card" style="margin-bottom:14px;padding:16px;border:2px dashed var(--border);">
      <div class="ct">👋 Moving from another account or system?</div>
      <p style="font-size:13px;color:var(--muted);margin-bottom:10px;">Bring your old data across and carry on where you left off — your customers, products, invoices, payments and numbering.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn bp bl" onclick="openBackupModal()">📤 Restore a Mobile Khata backup (.json)</button><button class="btn bo bl" onclick="openImportModal()">📊 Import from Excel / CSV</button></div>
    </div>`:''}
    <div class="g4" style="margin-bottom:14px;">
      <div class="stat" style="background:var(--navy);"><div class="sn" style="font-size:18px;">${fmt(tSales)}</div><div class="sl">Total Sales</div></div>
      <div class="stat" style="background:var(--green);"><div class="sn" style="font-size:18px;">${fmt(tPaid)}</div><div class="sl">Amount Received</div></div>
      <div class="stat" style="background:var(--red);"><div class="sn" style="font-size:18px;">${fmt(tPend)}</div><div class="sl">Pending Payment</div></div>
      <div class="stat" style="background:var(--gold);"><div class="sn">${pDel}</div><div class="sl">Pending Deliveries</div></div>
    </div>
    <div class="g2">
      <div class="card"><div class="ct">⚡ Quick Actions</div>
        <div class="qg">
          ${[["📋","New Quotation","openDocForm('Quotation')",'quotations'],["🚚","New Challan","openDocForm('Challan')",'challans'],["🧾","New Invoice","openDocForm('Invoice')",'invoices'],["🛒","New Purchase","go('purchases');setTimeout(()=>openPO(),50)",'purchases']].filter(([,,,perm])=>canWrite(perm)).map(([i,l,f])=>`<button class="qb" onclick="${f}"><span class="qi">${i}</span>${l}</button>`).join('')||'<div style="color:var(--muted);font-size:13px;">No quick actions available for your role.</div>'}
        </div>
      </div>
      <div class="card"><div class="ct">⚠️ Low Stock Alert</div>
        ${low.length===0?`<div style="color:var(--ink-green);font-size:13px;">✅ All items well stocked!</div>`:`<div class="tw"><table><thead><tr><th>ITEM</th><th>STOCK</th><th>MIN</th></tr></thead><tbody>${low.map(p=>`<tr style="cursor:pointer;" onclick='go("products");setTimeout(()=>openProdForm(${JSON.stringify(p).replace(/'/g,"&#39;")}),50)'><td style="font-weight:700;">${esc(p.name)}</td><td style="color:var(--ink-red);font-weight:700;">${p.stock||0}</td><td>${p.minStock||5}</td></tr>`).join('')}</tbody></table></div>`}
      </div>
    </div>
    <div class="card"><div class="ct">📄 Recent Documents</div>
      ${recent.length===0?`<div class="empty"><div class="ei">📂</div><p>No documents yet. Create your first!</p></div>`:`<div class="tw"><table><thead><tr><th>TYPE</th><th>NUMBER</th><th>CUSTOMER</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead><tbody>${recent.map(d=>`<tr><td><span class="bdg bg-${d._t==='Invoice'||d._t==='STI'?'blue':d._t==='Challan'?'yellow':d._t==='CB'?'gray':'green'}">${d._t}</span></td><td style="font-weight:700;">${esc(d.number)}</td><td>${esc(cleanText(d.customerName||'—'))}</td><td>${fmtD(d.date)}</td><td style="font-weight:700;">${fmtDoc(d)}</td><td><span class="bdg bg-${bColor(d.status)}">${esc(d.status||'Draft')}</span></td></tr>`).join('')}</tbody></table></div>`}
    </div>
  </div>`;
}

// ═══ PARTIES ═══
let _pTab='customers';
function renderParties(){const db=window.DB||STATE;const list=db[_pTab]||[];const canCreate=canWrite('parties');return`<div class="page"><div class="ph"><div><div class="pt">👥 Customers & Suppliers</div></div>${canCreate?`<button class="btn bp bl" onclick="openPartyForm()">+ Add ${_pTab==='customers'?'Customer':'Supplier'}</button>`:''}</div><div style="display:flex;gap:8px;margin-bottom:14px;"><button class="btn ${_pTab==='customers'?'bp':'bo'}" onclick="_pTab='customers';renderApp();">Customers</button><button class="btn ${_pTab==='suppliers'?'bp':'bo'}" onclick="_pTab='suppliers';renderApp();">Suppliers</button></div><div class="card" style="padding:0;overflow:hidden;">${list.length===0?`<div class="empty"><div class="ei">👤</div><p>No ${_pTab} yet.</p></div>`:`<div class="tw"><table><thead><tr><th>NAME</th><th>PHONE</th><th>NTN/STRN</th><th>EMAIL</th><th>BALANCE</th><th>ACTIONS</th></tr></thead><tbody>${list.map(p=>`<tr><td style="font-weight:700;">${esc(p.name)}</td><td>${esc(p.phone||'')}</td><td>${esc(p.ntn||'')}</td><td>${esc(p.email||'')}</td><td style="font-weight:700;color:${(+p.balance||0)>0?'var(--ink-red)':'var(--ink-green)'};">${fmt(p.balance||0)}</td><td style="display:flex;gap:5px;"><button class="btn bo bs" onclick='openPartyForm(${JSON.stringify(p).replace(/'/g,"&#39;")})'>✏️ Edit</button><button class="btn bd bs" onclick="confirmAndDelete('${_pTab}','${p.id}')">🗑️</button></td></tr>`).join('')}</tbody></table></div>`}</div></div>`;}
function openPartyForm(ex){const isN=!ex;const d=ex||{id:genId('PTY'),name:'',phone:'',email:'',ntn:'',address:'',balance:0};const lbl=_pTab==='customers'?'Customer':'Supplier';openMod(`<div class="mh"><div class="mt">${isN?'Add':'Edit'} ${lbl}</div><button class="btn bg bs" onclick="closeMod()">✕</button></div><input type="hidden" id="pId" value="${esc(d.id)}"><div class="fld"><label class="lbl">Name *</label><input class="inp" id="pName" value="${esc(d.name)}"><div class="err" id="ePName">Name required.</div></div>${[['Phone','pPhone','text',d.phone||''],['Email','pEmail','email',d.email||''],['NTN/STRN','pNtn','text',d.ntn||''],['Opening Balance','pBal','number',d.balance||0]].map(([l,id,t,v])=>`<div class="fld"><label class="lbl">${l}</label><input type="${t}" class="inp" id="${id}" value="${esc(v)}"></div>`).join('')}<div class="fld"><label class="lbl">Address</label><textarea class="inp" id="pAddr">${esc(d.address||'')}</textarea></div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;"><button class="btn bg" onclick="closeMod()">Cancel</button><button class="btn bp" onclick="saveParty()">💾 Save</button></div>`);}
async function saveParty(){if(!requirePerm('parties','write'))return;if(!vReq('pName','ePName','Name required.'))return toast('⚠️ Name required!');const g=id=>document.getElementById(id)?.value||'';const p={id:g('pId'),name:cleanText(g('pName')),phone:cleanText(g('pPhone')),email:cleanText(g('pEmail')),ntn:cleanText(g('pNtn')),address:cleanText(g('pAddr')),balance:parseFloat(g('pBal'))||0,updatedAt:new Date().toISOString()};const ok=await window.FSAVE(_pTab,p);if(!ok)return;addAudit('SAVE',_pTab,p.name,'');toast('✅ Saved!');closeMod();renderApp();}

// ═══ PRODUCTS ═══
function renderProducts(){const db=window.DB||STATE;const prods=db.products||[];const canCreate=canWrite('products');return`<div class="page"><div class="ph"><div><div class="pt">📦 Products & Stock</div></div>${canCreate?`<button class="btn bp bl" onclick="openProdForm()">+ Add Product</button>`:''}</div><div class="card" style="padding:0;overflow:hidden;">${prods.length===0?`<div class="empty"><div class="ei">📦</div><p>No products yet.</p></div>`:`<div class="tw"><table><thead><tr><th>NAME</th><th>UNIT</th><th>SALE RATE</th><th>PURCH RATE</th><th>STOCK</th><th>MIN</th><th>ACTIONS</th></tr></thead><tbody>${prods.map(p=>`<tr style="background:${(+p.stock||0)<=(+p.minStock||5)?'#FFF3F3':''}"><td style="font-weight:700;">${esc(p.name)}</td><td>${esc(p.unit||'')}</td><td>${fmt(p.saleRate)}</td><td>${fmt(p.purchaseRate)}</td><td style="font-weight:700;color:${(+p.stock||0)<=(+p.minStock||5)?'var(--ink-red)':'var(--ink-green)'};">${p.stock||0}</td><td>${p.minStock||5}</td><td style="display:flex;gap:5px;"><button class="btn bo bs" onclick='openProdForm(${JSON.stringify(p).replace(/'/g,"&#39;")})'>✏️</button><button class="btn bd bs" onclick="if(confirm('Delete?')){if(!canDelete()){toast('⛔ Only Owner/Admin can delete');return;}window.FDEL('products','${p.id}');renderApp();}">🗑️</button></td></tr>`).join('')}</tbody></table></div>`}</div></div>`;}
function openProdForm(ex){const isN=!ex;const d=ex||{id:genId('PRD'),name:'',unit:'Pcs',saleRate:0,purchaseRate:0,stock:0,minStock:5,category:''};openMod(`<div class="mh"><div class="mt">${isN?'Add':'Edit'} Product</div><button class="btn bg bs" onclick="closeMod()">✕</button></div><input type="hidden" id="prId" value="${esc(d.id)}"><div class="fld"><label class="lbl">Name *</label><input class="inp" id="prName" value="${esc(d.name)}"><div class="err" id="ePr">Name required.</div></div><div class="g2">${[['Unit','prUnit','text',d.unit||'Pcs'],['Category','prCat','text',d.category||''],['Sale Rate','prSale','number',d.saleRate||0],['Purchase Rate','prPurch','number',d.purchaseRate||0],['Current Stock','prStock','number',d.stock||0],['Min Stock','prMin','number',d.minStock||5]].map(([l,id,t,v])=>`<div class="fld"><label class="lbl">${l}</label><input type="${t}" class="inp" id="${id}" value="${esc(v)}"></div>`).join('')}</div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;"><button class="btn bg" onclick="closeMod()">Cancel</button><button class="btn bp" onclick="saveProd()">💾 Save</button></div>`);}
async function saveProd(){if(!requirePerm('products','write'))return;if(!vReq('prName','ePr','Name required.'))return toast('⚠️ Name required!');const g=id=>document.getElementById(id)?.value||'';const p={id:g('prId'),name:cleanText(g('prName')),unit:cleanText(g('prUnit')),category:cleanText(g('prCat')),saleRate:parseFloat(g('prSale'))||0,purchaseRate:parseFloat(g('prPurch'))||0,stock:parseFloat(g('prStock'))||0,minStock:parseFloat(g('prMin'))||5,updatedAt:new Date().toISOString()};const ok=await window.FSAVE('products',p);if(!ok)return;addAudit('SAVE','products',p.name,'');toast('✅ Saved!');closeMod();renderApp();}

// ═══ PAYMENTS ═══
// One-click fix for documents saved BEFORE the payment-sync feature existed — recalculates
// paidAmount/status for every Invoice/STI/Commercial Bill/Purchase from the payments on file.
async function resyncAllPayments(){
  const db=window.DB||STATE;
  let updated=0,skipped=0;
  for(const colKey of ['invoices','salestaxinvoices','commercialbills','purchases']){
    for(const d of (db[colKey]||[])){
      const r=await syncPaymentToDoc(colKey,d.id,{bulk:true});
      if(r==='updated')updated++;else skipped++;
    }
  }
  toast(`✅ Resync done: ${updated} updated, ${skipped} left unchanged (no payments recorded or already correct).`,4500);
  renderApp();
}
// Candidate documents a payment can be linked to, based on payment type.
function pmtCandidateDocs(pmtType){
  const db=window.DB||STATE;
  if(pmtType==='paid')return(db.purchases||[]).map(d=>({docType:'purchases',doc:d}));
  return[
    ...(db.invoices||[]).map(d=>({docType:'invoices',doc:d})),
    ...(db.salestaxinvoices||[]).map(d=>({docType:'salestaxinvoices',doc:d})),
    ...(db.commercialbills||[]).map(d=>({docType:'commercialbills',doc:d})),
  ];
}
// Total already paid against one document, matching both new (docType+docId) and
// legacy (invoiceRef text only) payment records so old data still counts correctly.
function getPaidSoFar(docType,doc2){
  const db=window.DB||STATE;
  const kind=docType==='purchases'?'paid':'received';
  return(db.payments||[]).filter(p=>p.type===kind&&(
    (p.docType===docType&&p.docId===doc2.id)||
    (!p.docId&&cleanText(p.invoiceRef||'').trim()&&cleanText(p.invoiceRef||'').trim()===cleanText(doc2.number||'').trim())
  )).reduce((s,p)=>s+(+p.amount||0),0);
}
// Write the up-to-date paid amount & status back onto the source Invoice/PO so
// Dashboard, Ledger and the document list all stay in sync the moment a payment changes.
async function syncPaymentToDoc(docType,docId,opts){
  if(!docType||!docId)return 'skipped';
  const bulk=!!(opts&&opts.bulk);
  const db=window.DB||STATE;
  const doc2=(db[docType]||[]).find(x=>x.id===docId);
  if(!doc2){toast('⚠️ Payment saved, but the linked document could not be found to update its paid status — try "🔄 Resync" on the Payments page.');return 'skipped';}
  const paid=getPaidSoFar(docType,doc2);
  const total=+doc2.total||0;
  // Bulk Resync must never wipe a stored paidAmount just because no payment records exist
  // (e.g. data imported without its payments). Only single-payment changes may lower it.
  if(bulk&&paid===0)return 'skipped';
  const updated={...doc2,paidAmount:paid};
  if(paid>0)updated.status=(total>0&&paid>=total)?'Paid':(docType==='purchases'?doc2.status:'Partial');
  if(bulk&&updated.paidAmount===(+doc2.paidAmount||0)&&updated.status===doc2.status)return 'skipped';
  const ok=await window.FSAVE(docType,updated);
  if(!ok){toast('⚠️ Payment saved, but updating the linked document\'s paid status failed — try "🔄 Resync" on the Payments page.');return 'failed';}
  return 'updated';
}
// Invoices/POs marked "Paid" that have no payment record behind them (e.g. migrated data).
function findPaidWithoutPayments(){
  const db=window.DB||STATE;
  const out=[];
  [['invoices','received'],['salestaxinvoices','received'],['commercialbills','received'],['purchases','paid']].forEach(([colKey,kind])=>{
    (db[colKey]||[]).forEach(d=>{
      if(d.status==='Paid'&&(+d.total||0)>0&&getPaidSoFar(colKey,d)===0)out.push({colKey,kind,d});
    });
  });
  return out;
}
// Sales already marked Paid/Partial but with no payment records — lets the Dashboard still show them as received.
function unrecordedReceivedSales(){
  const db=window.DB||STATE;
  let sum=0;
  ['invoices','salestaxinvoices','commercialbills'].forEach(colKey=>{
    (db[colKey]||[]).forEach(d=>{
      if(getPaidSoFar(colKey,d)!==0)return;
      if(d.status==='Paid')sum+=docBase(d);
      else if(d.status==='Partial')sum+=(+d.paidAmount||0);
    });
  });
  return sum;
}
function openRepairPaid(){
  if(!requirePerm('payments','write'))return;
  const rows=findPaidWithoutPayments();
  if(!rows.length){toast('✅ Nothing to repair — every Paid document already has a payment record.');return;}
  window._repairRows=rows;
  const tot=rows.reduce((s,r)=>s+(+r.d.total||0),0);
  openMod(`<div class="mh"><div class="mt">🛠️ Repair "Paid" documents</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  <p style="font-size:13px;margin-bottom:10px;">These ${rows.length} documents are marked <strong>Paid</strong> but have no payment record. Saving will create one payment record for the full amount on the document date (method: Other) and set its paid amount. Nothing is deleted.</p>
  <div class="tw" style="max-height:300px;overflow:auto;"><table><thead><tr><th>NUMBER</th><th>PARTY</th><th>DATE</th><th>TYPE</th><th>AMOUNT</th></tr></thead><tbody>${rows.map(r=>`<tr><td style="font-weight:700;">${esc(r.d.number||'')}</td><td>${esc(cleanText(r.d.customerName||r.d.supplierName||'—'))}</td><td>${fmtD(r.d.date)}</td><td>${r.kind==='received'?'Received':'Paid Out'}</td><td style="text-align:right;font-weight:700;">${fmt(r.d.total)}</td></tr>`).join('')}</tbody></table></div>
  <div style="margin-top:8px;font-weight:700;">Total: ${fmt(tot)}</div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;"><button class="btn bg" onclick="closeMod()">Cancel</button><button class="btn bp" onclick="runRepairPaid()">💾 Create ${rows.length} payment records</button></div>`);
}
async function runRepairPaid(){
  if(!requirePerm('payments','write'))return;
  const rows=window._repairRows||[];
  let ok=0,fail=0;
  for(const {colKey,kind,d} of rows){
    const total=+d.total||0;
    const p={id:genId('PMT'),type:kind,date:d.date||today(),amount:total,partyName:cleanText(d.customerName||d.supplierName||''),invoiceRef:d.number||'',docType:colKey,docId:d.id,method:'Other',notes:'Auto-created from Paid status (repair)',updatedAt:new Date().toISOString()};
    const saved=await window.FSAVE('payments',p);
    if(!saved){fail++;continue;}
    const done=await window.FSAVE(colKey,{...d,paidAmount:total,status:'Paid'});
    if(done)ok++;else fail++;
  }
  window._repairRows=null;
  addAudit('REPAIR','payments',`${ok} created`,fail?`${fail} failed`:'');
  toast(fail?`⚠️ ${ok} repaired, ${fail} failed — run it again to retry.`:`✅ ${ok} payment records created.`,4500);
  closeMod();renderApp();
}
function refreshPmtRefOptions(){
  const type=document.getElementById('pmtType')?.value||'received';
  const dl=document.getElementById('pmtRef-dl');
  if(!dl)return;
  const rows=pmtCandidateDocs(type).map(({docType,doc:d})=>{
    const paid=getPaidSoFar(docType,d);
    const due=Math.max((+d.total||0)-paid,0);
    const party=cleanText(d.customerName||d.supplierName||'—');
    return{docType,d,due,label:`${d.number} — ${party} — Due ${fmt(due)}`};
  }).sort((a,b)=>b.due-a.due);
  window._pmtRefMap={};
  rows.forEach(r=>{window._pmtRefMap[r.label]=`${r.docType}|${r.d.id}`;});
  dl.innerHTML=rows.map(r=>`<option value="${esc(r.label)}">`).join('');
  const refInput=document.getElementById('pmtRef');
  if(refInput)refInput.value='';
  document.getElementById('pmtParty')&&(document.getElementById('pmtParty').value='');
  document.getElementById('pmtAmt')&&(document.getElementById('pmtAmt').value=0);
}
function autoFillPmtFromRef(){
  const label=document.getElementById('pmtRef')?.value||'';
  const partyEl=document.getElementById('pmtParty'),amtEl=document.getElementById('pmtAmt');
  const mapped=(window._pmtRefMap||{})[label];
  if(!mapped){return;} // typed text that doesn't match any real invoice/PO — treated as a general payment
  const[docType,docId]=mapped.split('|');
  const db=window.DB||STATE;
  const d=(db[docType]||[]).find(x=>x.id===docId);
  if(!d)return;
  if(partyEl)partyEl.value=cleanText(d.customerName||d.supplierName||'');
  if(amtEl)amtEl.value=Math.max((+d.total||0)-getPaidSoFar(docType,d),0);
}
function deletePayment(id){if(!canDelete()){toast('⛔ Only Owner/Admin can delete');return;}const db=window.DB||STATE;const p=(db.payments||[]).find(x=>x.id===id);window.FDEL('payments',id);if(p&&p.docType&&p.docId)syncPaymentToDoc(p.docType,p.docId);renderApp();}
function renderPayments(){const db=window.DB||STATE;const pmts=db.payments||[];const canCreate=canWrite('payments');const tIn=pmts.filter(p=>p.type==='received').reduce((s,p)=>s+(+p.amount||0),0);const tOut=pmts.filter(p=>p.type==='paid').reduce((s,p)=>s+(+p.amount||0),0);return`<div class="page"><div class="ph"><div><div class="pt">💰 Payments</div></div><div style="display:flex;gap:6px;">${canCreate?`<button class="btn bp bl" onclick="openPmtForm()">+ Record Payment</button>`:''}${canCreate?`<button class="btn bo bl" title="Create payment records for documents marked Paid that have none" onclick="openRepairPaid()">🛠️ Repair Paid</button>`:''}<button class="btn bo bl" title="Recalculate paid amounts from recorded payments (never lowers a stored amount when no payments exist)" onclick="resyncAllPayments()">🔄 Resync</button></div></div><div class="g2" style="margin-bottom:14px;"><div class="stat" style="background:var(--green);"><div class="sn" style="font-size:18px;">${fmt(tIn)}</div><div class="sl">Total Received</div></div><div class="stat" style="background:var(--red);"><div class="sn" style="font-size:18px;">${fmt(tOut)}</div><div class="sl">Total Paid Out</div></div></div><div class="card" style="padding:0;overflow:hidden;">${pmts.length===0?`<div class="empty"><div class="ei">💳</div><p>No payments yet.</p></div>`:`<div class="tw"><table><thead><tr><th>DATE</th><th>TYPE</th><th>PARTY</th><th>INVOICE REF</th><th>METHOD</th><th>AMOUNT</th><th></th></tr></thead><tbody>${[...pmts].sort((a,b)=>new Date(b.date)-new Date(a.date)).map(p=>`<tr><td>${fmtD(p.date)}</td><td><span class="bdg bg-${p.type==='received'?'green':'red'}">${p.type==='received'?'Received':'Paid Out'}</span></td><td style="font-weight:700;">${esc(cleanText(p.partyName||''))}</td><td>${p.invoiceRef?esc(p.invoiceRef):'<span style="color:var(--muted);">General Payment</span>'}</td><td>${esc(p.method||'Cash')}</td><td style="font-weight:700;text-align:right;color:${p.type==='received'?'var(--ink-green)':'var(--ink-red)'};">${fmt(p.amount)}</td><td><button class="btn bd bs" title="Delete" onclick="if(confirm('Delete?'))deletePayment('${p.id}')">🗑️</button></td></tr>`).join('')}</tbody></table></div>`}</div></div>`;}
function openPmtForm(){const db=window.DB||STATE;openMod(`<div class="mh"><div class="mt">Record Payment</div><button class="btn bg bs" onclick="closeMod()">✕</button></div><div class="fld"><label class="lbl">Type</label><select class="inp" id="pmtType" onchange="refreshPmtRefOptions()"><option value="received">Payment Received (from Customer)</option><option value="paid">Payment Paid Out (to Supplier)</option></select></div><div class="g2"><div class="fld"><label class="lbl">Date</label><input type="date" class="inp" id="pmtDate" value="${today()}"></div><div class="fld"><label class="lbl">Amount (PKR) *</label><input type="number" class="inp" id="pmtAmt" value="0" min="0"><div class="err" id="ePmt">Enter valid amount.</div></div></div><div class="fld"><label class="lbl">Invoice / PO Reference</label><input list="pmtRef-dl" class="inp" id="pmtRef" placeholder="Type to search — leave blank for a general payment" oninput="autoFillPmtFromRef()"><datalist id="pmtRef-dl"></datalist></div><div class="g2"><div class="fld"><label class="lbl">Party Name</label><input list="pc-dl" class="inp" id="pmtParty" placeholder="Customer / Supplier">${dl('pc-dl',db.customers.map(c=>c.name))}</div><div class="fld"><label class="lbl">Method</label><select class="inp" id="pmtMethod">${['Cash','Bank Transfer','Cheque','Online','Other'].map(m=>`<option>${m}</option>`).join('')}</select></div></div><div class="fld"><label class="lbl">Notes</label><input class="inp" id="pmtNotes"></div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;"><button class="btn bg" onclick="closeMod()">Cancel</button><button class="btn bp" onclick="savePmt()">💾 Save Payment</button></div>`);refreshPmtRefOptions();}
async function savePmt(){if(!requirePerm('payments','write'))return;const amt=parseFloat(document.getElementById('pmtAmt')?.value)||0;if(amt<=0){const e=document.getElementById('ePmt');if(e)e.classList.add('show');document.getElementById('pmtAmt')?.classList.add('invalid');return toast('⚠️ Enter valid amount!');}const g=id=>document.getElementById(id)?.value||'';const refLabel=g('pmtRef');const mapped=(window._pmtRefMap||{})[refLabel];const[refDocType,refDocId]=mapped?mapped.split('|'):[null,null];const db=window.DB||STATE;const refDoc=refDocId?(db[refDocType]||[]).find(x=>x.id===refDocId):null;const p={id:genId('PMT'),type:g('pmtType'),date:g('pmtDate'),amount:amt,partyName:cleanText(g('pmtParty')),invoiceRef:refDoc?refDoc.number:'',docType:refDocType||'',docId:refDocId||'',method:g('pmtMethod'),notes:cleanText(g('pmtNotes')),updatedAt:new Date().toISOString()};const ok=await window.FSAVE('payments',p);if(!ok)return;await syncPaymentToDoc(refDocType,refDocId);addAudit('SAVE','payments',p.invoiceRef||p.partyName,fmt(amt));toast('✅ Saved!');closeMod();renderApp();}

// ═══ REPORTS ═══
let _rp='month';
function renderReports(){const db=window.DB||STATE;const inv=[...(db.invoices||[]),...(db.salestaxinvoices||[]),...(db.commercialbills||[])],chal=db.challans||[],prods=db.products||[],custs=db.customers||[];const now=new Date();const filt=docs=>docs.filter(d=>{const dd=new Date(d.date+'T00:00:00');if(_rp==='today')return dd.toDateString()===now.toDateString();if(_rp==='week')return(now-dd)<=7*86400000;if(_rp==='month')return dd.getMonth()===now.getMonth()&&dd.getFullYear()===now.getFullYear();if(_rp==='year')return dd.getFullYear()===now.getFullYear();return true;});const fi=filt(inv);const ts=fi.reduce((s,i)=>s+docBase(i),0);const unp=inv.filter(i=>i.status==='Unpaid');const ut=unp.reduce((s,i)=>s+docBase(i),0);const ls=prods.filter(p=>(+p.stock||0)<=(+p.minStock||5));const rec=custs.map(c=>{const due=inv.filter(i=>i.customerName===c.name&&i.status!=='Paid').reduce((s,i)=>s+docBase(i),0);return{...c,due};}).filter(c=>c.due>0).sort((a,b)=>b.due-a.due);return`<div class="page"><div class="ph"><div><div class="pt">📊 Reports</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;">${[['today','Today'],['week','This Week'],['month','This Month'],['year','This Year'],['all','All Time']].map(([v,l])=>`<button class="btn bs ${_rp===v?'bp':'bo'}" onclick="_rp='${v}';renderApp();">${l}</button>`).join('')}</div></div><div class="g4" style="margin-bottom:14px;"><div class="stat" style="background:var(--navy);"><div class="sn" style="font-size:18px;">${fmt(ts)}</div><div class="sl">Total Sales</div></div><div class="stat" style="background:#BFD8F5;"><div class="sn">${fi.length}</div><div class="sl">Sales Docs Made</div></div><div class="stat" style="background:var(--red);"><div class="sn" style="font-size:18px;">${fmt(ut)}</div><div class="sl">Total Unpaid</div></div><div class="stat" style="background:var(--gold);"><div class="sn">${filt(chal).length}</div><div class="sl">Challans Sent</div></div></div><div class="g2"><div class="card"><div class="ct">💳 Receivables</div>${rec.length===0?`<div style="color:var(--ink-green);font-size:13px;">✅ No outstanding!</div>`:`<div class="tw"><table><thead><tr><th>CUSTOMER</th><th>AMOUNT DUE</th></tr></thead><tbody>${rec.map(r=>`<tr><td style="font-weight:700;">${esc(r.name)}</td><td style="font-weight:700;color:var(--ink-red);">${fmt(r.due)}</td></tr>`).join('')}</tbody></table></div>`}</div><div class="card"><div class="ct">📦 Low Stock</div>${ls.length===0?`<div style="color:var(--ink-green);font-size:13px;">✅ All stock good!</div>`:`<div class="tw"><table><thead><tr><th>PRODUCT</th><th>STOCK</th><th>MIN</th></tr></thead><tbody>${ls.map(p=>`<tr><td style="font-weight:700;">${esc(p.name)}</td><td style="color:var(--ink-red);font-weight:700;">${p.stock||0}</td><td>${p.minStock||5}</td></tr>`).join('')}</tbody></table></div>`}</div></div><div class="card"><div class="ct">🧾 Unpaid Sales Documents</div>${unp.length===0?`<div style="color:var(--ink-green);font-size:13px;">✅ All paid!</div>`:`<div class="tw"><table><thead><tr><th>DOC NO</th><th>CUSTOMER</th><th>DATE</th><th>DUE DATE</th><th>AMOUNT</th></tr></thead><tbody>${unp.map(i=>`<tr><td style="font-weight:700;">${esc(i.number)}</td><td>${esc(cleanText(i.customerName||''))}</td><td>${fmtD(i.date)}</td><td style="color:${i.dueDate&&new Date(i.dueDate)<now?'var(--ink-red)':'inherit'};">${fmtD(i.dueDate)}</td><td style="font-weight:700;color:var(--ink-red);">${fmtDoc(i)}</td></tr>`).join('')}</tbody></table></div>`}</div></div>`;}

// ═══ AUDIT LOG PAGE ═══
function renderAudit(){
  const log=getAuditLog();
  return`<div class="page">
    <div class="ph">
      <div><div class="pt">📋 Audit Log</div><div class="ps">${log.length} activities recorded on this device</div></div>
      <div style="display:flex;gap:6px;">
        <button class="btn bo bs" onclick="exportBackup()">📥 Backup Data</button>
        ${isAdmin()?`<button class="btn bo bs" onclick="openImportModal()">📊 Import Excel/CSV</button>`:''}
        ${isAdmin()?`<button class="btn bd bs" onclick="if(confirm('Clear audit log?')){localStorage.removeItem(mkKey('mk_audit'));renderApp();}">🗑️ Clear Log</button>`:''}
      </div>
    </div>
    <div class="card" style="padding:0;overflow:hidden;">
    ${log.length===0?`<div class="empty"><div class="ei">📋</div><p>No activity recorded yet.</p></div>`:`
    <div class="tw"><table>
      <thead><tr><th>DATE & TIME</th><th>USER</th><th>ROLE</th><th>ACTION</th><th>DOCUMENT</th><th>DETAILS</th></tr></thead>
      <tbody>${log.map(l=>`<tr>
        <td style="font-size:11px;white-space:nowrap;">${fmtD(l.ts.slice(0,10))} ${l.ts.slice(11,16)}</td>
        <td style="font-weight:700;">${esc(l.user)}</td>
        <td><span class="bdg ${l.role==='admin'||l.role==='owner'?'bg-green':'bg-blue'}">${esc(l.role)}</span></td>
        <td><span class="bdg ${l.action==='DELETE'?'bg-red':l.action==='CREATE'?'bg-green':l.action==='EXPORT'?'bg-blue':'bg-yellow'}">${esc(l.action)}</span></td>
        <td style="font-weight:700;color:var(--ink);">${esc(l.doc||'—')}</td>
        <td style="font-size:11px;color:var(--muted);">${esc(l.extra||'—')}</td>
      </tr>`).join('')}
      </tbody>
    </table></div>`}
    </div>
    ${isAdmin()?renderServerAuditSection():''}
  </div>`;
}

function renderServerAuditSection(){
  if(!window.SERVER_AUDIT){ window.loadServerLogs?.(); return `<div class="card" style="text-align:center;padding:24px;color:var(--muted);">Loading company-wide activity & error logs…</div>`; }
  const audit=window.SERVER_AUDIT||[], errs=window.SERVER_ERRORS||[];
  return `
  <div class="card" style="margin-top:14px;">
    <div class="ct">🌐 Company-Wide Activity (all devices, last ${audit.length})</div>
    ${audit.length===0?`<p style="font-size:13px;color:var(--muted);">No server-side activity recorded yet — this fills in as your team uses the app.</p>`:
    `<div class="tw"><table><thead><tr><th>TIME</th><th>USER</th><th>ROLE</th><th>ACTION</th><th>DOC</th></tr></thead>
    <tbody>${audit.map(l=>`<tr><td style="font-size:11px;">${fmtD((l.ts||'').slice(0,10))} ${(l.ts||'').slice(11,16)}</td><td style="font-weight:700;">${esc(l.user||'')}</td><td>${esc(l.role||'')}</td><td>${esc(l.action||'')}</td><td>${esc(l.doc||'—')}</td></tr>`).join('')}</tbody></table></div>`}
  </div>
  <div class="card" style="margin-top:14px;">
    <div class="ct">🐞 Recent Errors (last ${errs.length})</div>
    ${errs.length===0?`<p style="font-size:13px;color:var(--ink-green);">✅ No errors reported recently.</p>`:
    `<div class="tw"><table><thead><tr><th>TIME</th><th>USER</th><th>PAGE</th><th>MESSAGE</th></tr></thead>
    <tbody>${errs.map(l=>`<tr><td style="font-size:11px;white-space:nowrap;">${fmtD((l.createdAt||'').slice(0,10))} ${(l.createdAt||'').slice(11,16)}</td><td>${esc(l.user||'')}</td><td>${esc(l.page||'')}</td><td style="font-size:11px;color:var(--ink-red);">${esc(l.message||'')}</td></tr>`).join('')}</tbody></table></div>`}
  </div>`;
}


// ═══════════════════════════════════════════════
// SUPER ADMIN — SaaS CONTROL PANEL PAGES
// Only reachable if window.IS_SUPER_ADMIN is true (see renderSuperAdminPage),
// and every underlying read/write is independently re-verified by
// firestore.rules' isSuperAdmin() check — this UI layer is convenience, not
// the actual security boundary.
// ═══════════════════════════════════════════════
const SA_STATUS_COLOR={trial:'var(--gold)',active:'var(--green)',expired:'var(--red)',suspended:'var(--red)',pending:'var(--gold)',archived:'var(--muted)'};

function saPageHeader(icon,title,sub){
  return `<div class="ph"><div><div class="pt">${icon} ${title}</div><div class="ps">${sub}</div></div></div>`;
}

// wa.me deep links need the full international number — country code, no
// leading 0, no +, no spaces/dashes — or WhatsApp opens the wrong chat (or
// none at all). Phone numbers here are typically entered in local Pakistani
// format (e.g. "0300-1234567"), so normalize: a number already given with a
// leading + is assumed to already carry its own country code; a bare local
// number starting with 0 gets its 0 swapped for Pakistan's 92 (the app's
// primary market — PKR currency, NTN/STRN tax fields); anything else is
// passed through as-is (best effort for numbers already in intl format).
function waPhoneFmt(phone){
  const raw=(phone||'').trim();
  const digits=raw.replace(/\D/g,'');
  if(!digits)return '';
  if(raw.startsWith('+'))return digits;
  if(digits.startsWith('92'))return digits;
  if(digits.startsWith('0'))return '92'+digits.slice(1);
  return digits;
}

// Pre-filled WhatsApp message for the Companies tab's contact button — the
// actual wording the Super Admin would otherwise have to type by hand each
// time, tailored to why they'd likely be reaching out for this company's
// current status (chase a suspended renewal, a trial about to lapse, or just
// a general check-in). The person on the Super Admin side can still edit it
// in WhatsApp before hitting send — this only pre-fills the first draft.
function saContactMsg(c){
  const name=c.name||'there';
  if(c.status==='suspended'){
    return `Hi ${name} team, this is from the Mobile Khata team. We noticed your subscription is currently suspended — would you like to continue your plan? Let us know if you'd like help reactivating it or have any questions about payment.`;
  }
  if(c.status==='trial'){
    const endsTxt=c.trialEndsAt?` on ${fmtD(c.trialEndsAt.slice(0,10))}`:' soon';
    return `Hi ${name} team, this is from the Mobile Khata team. Just checking in — your free trial ends${endsTxt}. Would you like to continue with a paid plan? Happy to help with any questions.`;
  }
  return `Hi ${name} team, this is from the Mobile Khata team. Just checking in on your account and payment status — let us know if you have any questions or need anything.`;
}
function renderSACompanies(){
  if(!window.SA_COMPANIES){window.loadSACompanies();return `<div class="page">${saPageHeader('🏬','Companies','All companies on the platform')}<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading companies…</div></div>`;}
  const list=window.SA_COMPANIES;
  return `<div class="page">
    ${saPageHeader('🏬','Companies',`${list.length} companies`)}
    <div class="card" style="padding:0;overflow:hidden;">
    ${list.length===0?`<div class="empty"><div class="ei">🏬</div><p>No companies yet.</p></div>`:`
    <div class="tw"><table><thead><tr><th>COMPANY</th><th>CONTACT</th><th>PLAN</th><th>STATUS</th><th>TRIAL ENDS</th><th>CREATED</th><th>ACTIONS</th></tr></thead>
    <tbody>${list.map(c=>{
      const waNum=waPhoneFmt(c.phone);
      return `<tr>
      <td style="font-weight:700;">${esc(c.name||c.id)}</td>
      <td style="font-size:11px;white-space:nowrap;">${c.phone?`<a href="tel:${esc(c.phone)}" style="color:var(--ink);text-decoration:none;font-weight:600;">📞 ${esc(c.phone)}</a>${waNum?`<br><a href="https://wa.me/${waNum}?text=${encodeURIComponent(saContactMsg(c))}" target="_blank" rel="noopener" style="color:#1E7A4C;text-decoration:none;">💬 WhatsApp</a>`:''}`:`<span style="color:var(--muted);">—</span>`}</td>
      <td>${esc(PLAN_LABELS[c.plan]||c.plan||'—')}</td>
      <td><span class="bdg" style="background:${SA_STATUS_COLOR[c.status]||'var(--muted)'};color:var(--on-primary);">${esc(c.status||'—')}</span></td>
      <td style="font-size:11px;">${c.trialEndsAt?fmtD(c.trialEndsAt.slice(0,10)):'—'}</td>
      <td style="font-size:11px;">${c.createdAt?fmtD(c.createdAt.slice(0,10)):'—'}</td>
      <td style="display:flex;gap:4px;flex-wrap:wrap;">
        ${c.status!=='active'?`<button class="btn bp bs" onclick="saSetCompanyStatus('${c.id}','active')">Activate</button>`:''}
        ${c.status!=='suspended'?`<button class="btn bd bs" onclick="saSetCompanyStatus('${c.id}','suspended')">Suspend</button>`:''}
        ${c.status!=='archived'?`<button class="btn bg bs" onclick="saSetCompanyStatus('${c.id}','archived')">Archive</button>`:''}
        <button class="btn bo bs" onclick="saExtendTrial('${c.id}',14)">+14d Trial</button>
      </td>
    </tr>`;}).join('')}</tbody></table></div>`}
    </div>
  </div>`;
}

function renderSAUsers(){
  if(!window.SA_MEMBERS){window.loadSAMembers();return `<div class="page">${saPageHeader('🧑‍🤝‍🧑','Platform Users','Everyone with access to any company')}<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading users…</div></div>`;}
  const list=window.SA_MEMBERS;
  return `<div class="page">
    ${saPageHeader('🧑‍🤝‍🧑','Platform Users',`${list.length} user memberships across all companies`)}
    <div class="card" style="padding:0;overflow:hidden;">
    ${list.length===0?`<div class="empty"><div class="ei">🧑‍🤝‍🧑</div><p>No users yet.</p></div>`:`
    <div class="tw"><table><thead><tr><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>COMPANY ID</th><th>STATUS</th></tr></thead>
    <tbody>${list.map(m=>`<tr>
      <td style="font-weight:700;">${esc(m.name||'—')}</td>
      <td>${esc(m.email||'')}</td>
      <td>${esc(ROLE_LABELS[m.role]||m.role||'')}</td>
      <td style="font-size:11px;color:var(--muted);">${esc(m.companyId||'')}</td>
      <td><span class="bdg bg-${m.status==='active'?'green':'red'}">${esc(m.status||'')}</span></td>
    </tr>`).join('')}</tbody></table></div>`}
    </div>
  </div>`;
}

function renderSAPayments(){
  if(!window.SA_PAYMENTS){window.loadSAPayments();return `<div class="page">${saPageHeader('💵','Payments','Manual payment submissions awaiting review')}<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading payments…</div></div>`;}
  const list=window.SA_PAYMENTS;
  const pending=list.filter(p=>p.status==='pending');
  return `<div class="page">
    ${saPageHeader('💵','Payments',`${pending.length} pending, ${list.length} total`)}
    ${list.length===0?`<div class="card" style="text-align:center;padding:40px 20px;">
      <div style="font-size:32px;margin-bottom:8px;">📭</div>
      <div style="font-weight:700;color:var(--ink);margin-bottom:6px;">No payment submissions yet</div>
      <p style="font-size:12px;color:var(--muted);max-width:480px;margin:0 auto;">This page reviews and approves manual payments (EasyPaisa/Bank Transfer) once a company submits one. Companies submit payments from Company Settings → Billing — this is the review side, ready for when it is.</p>
    </div>`:`
    <div class="card" style="padding:0;overflow:hidden;">
    <div class="tw"><table><thead><tr><th>COMPANY</th><th>AMOUNT</th><th>METHOD</th><th>TXN ID</th><th>DATE</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
    <tbody>${list.map(p=>`<tr>
      <td style="font-weight:700;">${esc(p.companyName||p.companyId||'')}<div style="font-size:10px;color:var(--muted);font-weight:400;">${esc(p.plan||'')} · ${esc(p.submittedByEmail||'')}${p.note?' · '+esc(p.note):''}</div></td>
      <td>${fmt(p.amount||0)}</td>
      <td>${esc(p.method||'')}</td>
      <td style="font-size:11px;">${esc(p.transactionId||'')}</td>
      <td style="font-size:11px;">${(p.paymentDate||p.createdAt)?fmtD(String(p.paymentDate||p.createdAt).slice(0,10)):'—'}</td>
      <td><span class="bdg" style="background:${SA_STATUS_COLOR[p.status]||'var(--muted)'};color:var(--on-primary);">${esc(p.status||'')}</span></td>
      <td>${p.status==='pending'?`<button class="btn bp bs" onclick="saApprovePayment('${p.id}')">Approve</button> <button class="btn bd bs" onclick="saRejectPayment('${p.id}')">Reject</button>`:'—'}</td>
    </tr>`).join('')}</tbody></table></div>
    </div>`}
  </div>`;
}

function renderSASubscriptions(){
  if(!window.SA_COMPANIES){window.loadSACompanies();return `<div class="page">${saPageHeader('📦','Subscriptions','Plan & status for every company')}<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading…</div></div>`;}
  const list=window.SA_COMPANIES;
  const byPlan={};list.forEach(c=>{byPlan[c.plan||'—']=(byPlan[c.plan||'—']||0)+1;});
  return `<div class="page">
    ${saPageHeader('📦','Subscriptions',`${list.length} companies`)}
    <div class="g4" style="margin-bottom:14px;">
      ${Object.entries(byPlan).map(([plan,n])=>`<div class="stat" style="background:var(--navy);"><div class="sn">${n}</div><div class="sl">${esc(PLAN_LABELS[plan]||plan)}</div></div>`).join('')}
    </div>
    <div class="card" style="padding:0;overflow:hidden;">
    <div class="tw"><table><thead><tr><th>COMPANY</th><th>PLAN</th><th>STATUS</th><th>CHANGE PLAN</th></tr></thead>
    <tbody>${list.map(c=>`<tr>
      <td style="font-weight:700;">${esc(c.name||c.id)}</td>
      <td>${esc(PLAN_LABELS[c.plan]||c.plan||'—')}</td>
      <td><span class="bdg" style="background:${SA_STATUS_COLOR[c.status]||'var(--muted)'};color:var(--on-primary);">${esc(c.status||'—')}</span></td>
      <td><select class="inp" style="font-size:12px;padding:4px 8px;" onchange="saSetCompanyPlan('${c.id}',this.value)">
        ${Object.entries(PLAN_LABELS).map(([v,l])=>`<option value="${v}" ${c.plan===v?'selected':''}>${l}</option>`).join('')}
      </select></td>
    </tr>`).join('')}</tbody></table></div>
    </div>
  </div>`;
}

function renderSARevenue(){
  if(!window.SA_COMPANIES){window.loadSACompanies();return `<div class="page">${saPageHeader('📈','Revenue','Platform revenue overview')}<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading…</div></div>`;}
  const list=window.SA_COMPANIES;
  // Example prices — the platform owner should set these to their real pricing.
  const PLAN_PRICES={trial:0,starter:2000,business:5000};
  const active=list.filter(c=>c.status==='active');
  const mrr=active.reduce((s,c)=>s+(PLAN_PRICES[c.plan]||0),0);
  const byPlan={};active.forEach(c=>{byPlan[c.plan||'—']=(byPlan[c.plan||'—']||0)+1;});
  return `<div class="page">
    ${saPageHeader('📈','Revenue','Estimated — based on example prices below; edit PLAN_PRICES in the code to match your real pricing')}
    <div class="g4" style="margin-bottom:14px;">
      <div class="stat" style="background:var(--green);"><div class="sn">${fmt(mrr)}</div><div class="sl">Est. Monthly Revenue</div></div>
      <div class="stat" style="background:var(--navy);"><div class="sn">${active.length}</div><div class="sl">Paying Companies</div></div>
      <div class="stat" style="background:var(--gold);"><div class="sn">${list.filter(c=>c.status==='trial').length}</div><div class="sl">On Trial</div></div>
      <div class="stat" style="background:var(--red);"><div class="sn">${list.filter(c=>c.status==='suspended'||c.status==='expired').length}</div><div class="sl">Suspended/Expired</div></div>
    </div>
    <div class="card">
      <div class="ct">By Plan</div>
      <div class="tw"><table><thead><tr><th>PLAN</th><th>PRICE</th><th>ACTIVE COMPANIES</th><th>SUBTOTAL</th></tr></thead>
      <tbody>${Object.entries(PLAN_PRICES).map(([plan,price])=>`<tr><td>${esc(PLAN_LABELS[plan]||plan)}</td><td>${fmt(price)}</td><td>${byPlan[plan]||0}</td><td style="font-weight:700;">${fmt((byPlan[plan]||0)*price)}</td></tr>`).join('')}</tbody></table></div>
    </div>
  </div>`;
}

function renderSATickets(){
  return `<div class="page">
    ${saPageHeader('🎫','Support Tickets','Customer support requests')}
    <div class="card" style="text-align:center;padding:40px 20px;">
      <div style="font-size:32px;margin-bottom:8px;">🚧</div>
      <div style="font-weight:700;color:var(--ink);margin-bottom:6px;">Not built yet</div>
      <p style="font-size:12px;color:var(--muted);max-width:480px;margin:0 auto;">There's no in-app ticketing system in this version — support currently happens via the WhatsApp help link on the login page. A real ticket queue here is a good next feature if WhatsApp volume becomes hard to track.</p>
    </div>
  </div>`;
}

function renderSAHealth(){
  if(!window.SA_COMPANIES||!window.SA_MEMBERS){window.loadSACompanies();window.loadSAMembers();return `<div class="page">${saPageHeader('💓','Platform Health','')}<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading…</div></div>`;}
  const companies=window.SA_COMPANIES, members=window.SA_MEMBERS;
  const byStatus={};companies.forEach(c=>{byStatus[c.status||'—']=(byStatus[c.status||'—']||0)+1;});
  return `<div class="page">
    ${saPageHeader('💓','Platform Health',`Snapshot as of ${fmtD(today())}`)}
    <div class="g4" style="margin-bottom:14px;">
      <div class="stat" style="background:var(--navy);"><div class="sn">${companies.length}</div><div class="sl">Total Companies</div></div>
      <div class="stat" style="background:var(--navy2);"><div class="sn">${members.length}</div><div class="sl">Total Users</div></div>
      <div class="stat" style="background:var(--green);"><div class="sn">${byStatus.active||0}</div><div class="sl">Active</div></div>
      <div class="stat" style="background:var(--gold);"><div class="sn">${byStatus.trial||0}</div><div class="sl">On Trial</div></div>
    </div>
    <div class="card">
      <div class="ct">Companies by Status</div>
      <div class="tw"><table><thead><tr><th>STATUS</th><th>COUNT</th></tr></thead>
      <tbody>${Object.entries(byStatus).map(([s,n])=>`<tr><td><span class="bdg" style="background:${SA_STATUS_COLOR[s]||'var(--muted)'};color:var(--on-primary);">${esc(s)}</span></td><td style="font-weight:700;">${n}</td></tr>`).join('')}</tbody></table></div>
    </div>
    <p style="font-size:11px;color:var(--muted);margin-top:10px;">This is a snapshot from the data already loaded — for true uptime/error-rate monitoring, connect a real monitoring service (e.g. Google Cloud Monitoring on this Firebase project) in addition to this view.</p>
  </div>`;
}

function renderSAAuditLog(){
  if(!window.SA_AUDITLOG){window.loadSAAuditLog();return `<div class="page">${saPageHeader('📜','Audit Logs','Super Admin actions across the platform')}<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading…</div></div>`;}
  const log=window.SA_AUDITLOG;
  return `<div class="page">
    ${saPageHeader('📜','Audit Logs',`${log.length} platform-level actions (company-level activity is on each company's own Audit Log page)`)}
    <div class="card" style="padding:0;overflow:hidden;">
    ${log.length===0?`<div class="empty"><div class="ei">📜</div><p>No Super Admin actions recorded yet.</p></div>`:`
    <div class="tw"><table><thead><tr><th>TIME</th><th>BY</th><th>ACTION</th><th>DETAILS</th></tr></thead>
    <tbody>${log.map(l=>`<tr><td style="font-size:11px;white-space:nowrap;">${fmtD((l.ts||'').slice(0,10))} ${(l.ts||'').slice(11,16)}</td><td>${esc(l.byEmail||l.by||'')}</td><td style="font-weight:700;">${esc(l.action||'')}</td><td style="font-size:11px;color:var(--muted);">${esc(l.details||'')}</td></tr>`).join('')}</tbody></table></div>`}
    </div>
  </div>`;
}

function renderSASystemSettings(){
  if(!window.SA_CONFIG){window.loadSASystemSettings();return `<div class="page">${saPageHeader('🛠️','System Settings','Platform-wide configuration')}<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading…</div></div>`;}
  const cfg=window.SA_CONFIG;
  return `<div class="page">
    ${saPageHeader('🛠️','System Settings','Applies to every company on the platform')}
    <div class="card">
      <div class="ct">Registration</div>
      <div class="fld"><label class="lbl">Free Trial Length (days)</label><input class="inp" id="sysTrialDays" type="number" min="1" value="${cfg.trialDays||14}" style="max-width:160px;"></div>
      <p style="font-size:11px;color:var(--muted);margin-bottom:14px;">Applies to companies registering from now on — doesn't change existing companies' trial dates.</p>
      <div class="ct">Subscription pricing (PKR / month)</div>
      <div class="g2">
        <div class="fld"><label class="lbl">Starter</label><input class="inp" id="sysPriceStarter" type="number" min="0" value="${cfg.starterPrice||2000}"></div>
        <div class="fld"><label class="lbl">Business</label><input class="inp" id="sysPriceBusiness" type="number" min="0" value="${cfg.businessPrice||5000}"></div>
      </div>
      <div class="ct">Where customers send payment</div>
      <div class="fld"><label class="lbl">EasyPaisa number / account title</label><input class="inp" id="sysEasypaisa" value="${esc(cfg.easypaisaDetails||'')}" placeholder="e.g. 03xx-xxxxxxx — Account title"></div>
      <div class="fld"><label class="lbl">JazzCash number / account title</label><input class="inp" id="sysJazzcash" value="${esc(cfg.jazzcashDetails||'')}" placeholder="e.g. 03xx-xxxxxxx — Account title"></div>
      <div class="fld"><label class="lbl">Bank account details</label><textarea class="inp" id="sysBank" placeholder="Bank, account title, IBAN">${esc(cfg.bankDetails||'')}</textarea></div>
      <div class="ct">Support</div>
      <div class="fld"><label class="lbl">Support WhatsApp Number</label><input class="inp" id="sysSupportWa" value="${esc(cfg.supportWhatsapp||SUPPORT_WHATSAPP_NUMBER)}" placeholder="Country code + number, no + or spaces" style="max-width:280px;"></div>
      <button class="btn bp" onclick="saSaveSystemSettings()">💾 Save System Settings</button>
    </div>
    <p style="font-size:11px;color:var(--muted);margin-top:10px;">This number is used by the 💬 WhatsApp Help link on the login screen and throughout the app. Changes apply within a few seconds for anyone with the app already open.</p>
  </div>`;
}

// WHATSAPP SHARE — works on mobile + laptop (WhatsApp Web)
function shareOnWhatsApp(doc2, type) {
  const b = BRAND();
  const url = b.website || '';
  const msg = '*' + type.toUpperCase() + '*\n' +
    'No: ' + doc2.number + '\n' +
    'Date: ' + doc2.date + '\n' +
    'Customer: ' + (doc2.customerName || doc2.supplierName || '') + '\n' +
    'Amount: ' + fmtDoc(doc2) + '\n' +
    'Status: ' + doc2.status + '\n\n' +
    b.name + (url?(':\n' + url):'');

  const encoded = encodeURIComponent(msg);
  const waUrl = 'https://wa.me/?text=' + encoded;

  // Try to open WhatsApp
  const win = window.open(waUrl, '_blank');

  // If blocked, show modal with copy option
  if(!win || win.closed || typeof win.closed === 'undefined') {
    openMod(`<div class="mh"><div class="mt">💬 Share via WhatsApp</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
    <p style="font-size:13px;color:var(--muted);margin-bottom:14px;">Copy this message and paste in WhatsApp:</p>
    <textarea class="inp" id="waMsg" style="min-height:160px;font-size:12px;">${msg.replace(/</g,'&lt;')}</textarea>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
      <button class="btn bp" onclick="navigator.clipboard.writeText(document.getElementById('waMsg').value);toast('✅ Copied! Paste in WhatsApp.');">📋 Copy Message</button>
      <a href="${waUrl}" target="_blank" class="btn bp" style="text-decoration:none;">🔗 Open WhatsApp Web</a>
    </div>`);
  } else {
    toast('💬 Opening WhatsApp...');
  }
}

// EXPENSE TRACKING
function renderExpenses() {
  const db = window.DB || STATE;
  const expenses = db.expenses || [];
  const total = expenses.reduce((s,e) => s + (+e.amount||0), 0);
  const cats = [...new Set(expenses.map(e=>e.category))];
  return `<div class="page">
    <div class="ph">
      <div><div class="pt">💸 Expenses</div><div class="ps">${expenses.length} records | Total: ${fmt(total)}</div></div>
      ${canWrite('expenses')?`<button class="btn bp bl" onclick="openExpenseForm()">+ Add Expense</button>`:''}
    </div>
    <div class="card" style="padding:0;overflow:hidden;">
    ${expenses.length===0?`<div class="empty"><div class="ei">💸</div><p>No expenses yet.</p></div>`:`
    <div class="tw"><table><thead><tr><th>DATE</th><th>CATEGORY</th><th>DESCRIPTION</th><th>PAID TO</th><th>METHOD</th><th>AMOUNT</th><th></th></tr></thead>
    <tbody>${[...expenses].sort((a,b)=>new Date(b.date)-new Date(a.date)).map(e=>`<tr>
      <td>${fmtD(e.date)}</td>
      <td><span class="bdg bg-yellow">${esc(e.category||'General')}</span></td>
      <td style="font-weight:700;">${esc(e.description||'')}</td>
      <td>${esc(e.paidTo||'')}</td>
      <td>${esc(e.method||'Cash')}</td>
      <td style="font-weight:700;color:var(--ink-red);">${fmt(e.amount||0)}</td>
      <td><button class="btn bd bs" onclick="if(confirm('Delete?')){if(!canDelete()){toast('⛔ Only Owner/Admin can delete');return;}window.FDEL('expenses','${e.id}');renderApp();}">🗑️</button></td>
    </tr>`).join('')}
    </tbody></table></div>`}
    </div>
  </div>`;
}

function openExpenseForm(ex) {
  const isN = !ex;
  const d = ex || {id:genId('EXP'),date:today(),category:'',description:'',paidTo:'',amount:0,method:'Cash',notes:''};
  const cats = ['Rent','Utilities','Salaries','Transport','Office Supplies','Marketing','Maintenance','Purchases','Other'];
  openMod(`<div class="mh"><div class="mt">${isN?'Add':'Edit'} Expense</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  <input type="hidden" id="expId" value="${esc(d.id)}">
  <div class="g2">
    <div class="fld"><label class="lbl">Date *</label><input type="date" class="inp" id="expDate" value="${esc(d.date)}"></div>
    <div class="fld"><label class="lbl">Amount (PKR) *</label><input type="number" class="inp" id="expAmt" value="${d.amount||0}" min="0"><div class="err" id="eExpAmt">Enter amount.</div></div>
    <div class="fld"><label class="lbl">Category</label><select class="inp" id="expCat">${cats.map(c=>`<option${d.category===c?' selected':''}>${c}</option>`).join('')}</select></div>
    <div class="fld"><label class="lbl">Payment Method</label><select class="inp" id="expMethod">${['Cash','Bank Transfer','Cheque','Online'].map(m=>`<option${d.method===m?' selected':''}>${m}</option>`).join('')}</select></div>
  </div>
  <div class="fld"><label class="lbl">Description *</label><input class="inp" id="expDesc" value="${esc(d.description||'')}"><div class="err" id="eExpDesc">Required.</div></div>
  <div class="fld"><label class="lbl">Paid To</label><input class="inp" id="expPaidTo" value="${esc(d.paidTo||'')}"></div>
  <div class="fld"><label class="lbl">Notes</label><textarea class="inp" id="expNotes">${esc(d.notes||'')}</textarea></div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
    <button class="btn bg" onclick="closeMod()">Cancel</button>
    <button class="btn bp" onclick="saveExpense()">💾 Save</button>
  </div>`);
}

async function saveExpense() {
  if(!requirePerm('expenses','write')) return;
  const amt = parseFloat(document.getElementById('expAmt')?.value)||0;
  const desc = document.getElementById('expDesc')?.value?.trim()||'';
  if(amt<=0){document.getElementById('expAmt')?.classList.add('invalid');document.getElementById('eExpAmt')?.classList.add('show');return toast('⚠️ Enter amount!');}
  if(!desc){document.getElementById('expDesc')?.classList.add('invalid');document.getElementById('eExpDesc')?.classList.add('show');return toast('⚠️ Enter description!');}
  const g = id => document.getElementById(id)?.value||'';
  const e = {id:g('expId'),date:g('expDate'),category:g('expCat'),description:cleanText(desc),paidTo:cleanText(g('expPaidTo')),amount:amt,method:g('expMethod'),notes:cleanText(g('expNotes')),updatedAt:new Date().toISOString()};
  const db = window.DB||STATE;
  if(!db.expenses) db.expenses=[];
  const ok=await window.FSAVE('expenses',e);
  if(!ok)return;
  addAudit('SAVE','expenses',e.description,fmt(amt));
  toast('✅ Expense saved!'); closeMod(); renderApp();
}

// CUSTOMER LEDGER
function renderLedger() {
  const db = window.DB || STATE;
  const customers = db.customers || [];
  return `<div class="page">
    <div class="ph"><div><div class="pt">📒 Customer Ledger</div></div></div>
    <div class="card" style="padding:0;overflow:hidden;">
    ${customers.length===0?`<div class="empty"><div class="ei">📒</div><p>No customers yet.</p></div>`:`
    <div class="tw"><table><thead><tr><th>CUSTOMER</th><th>TOTAL INVOICED</th><th>TOTAL PAID</th><th>BALANCE DUE</th><th></th></tr></thead>
    <tbody>${customers.map(c=>{
      const invs = (db.invoices||[]).filter(i=>i.customerName===c.name);
      const totalInv = invs.reduce((s,i)=>s+docBase(i),0);
      const totalPaid = (db.payments||[]).filter(p=>p.partyName===c.name&&p.type==='received').reduce((s,p)=>s+(+p.amount||0),0);
      const balance = totalInv - totalPaid;
      return `<tr>
        <td style="font-weight:700;">${esc(c.name)}</td>
        <td>${fmt(totalInv)}</td>
        <td style="color:var(--ink-green);font-weight:700;">${fmt(totalPaid)}</td>
        <td style="color:${balance>0?'var(--ink-red)':'var(--ink-green)'};font-weight:700;">${fmt(balance)}</td>
        <td><button class="btn bo bs" onclick="openLedgerDetail('${c.id}')">View →</button></td>
      </tr>`;
    }).join('')}
    </tbody></table></div>`}
    </div>
  </div>`;
}

function openLedgerDetail(custId) {
  const db = window.DB||STATE;
  const c = db.customers.find(x=>x.id===custId);
  if(!c) return;
  const invs = (db.invoices||[]).filter(i=>i.customerName===c.name);
  const pmts = (db.payments||[]).filter(p=>p.partyName===c.name&&p.type==='received');
  const totalInv = invs.reduce((s,i)=>s+docBase(i),0);
  const totalPaid = pmts.reduce((s,p)=>s+(+p.amount||0),0);
  const balance = totalInv - totalPaid;
  openMod(`<div class="mh"><div class="mt">📒 ${esc(c.name)} — Ledger</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  <div class="g2" style="margin-bottom:14px;">
    <div class="stat" style="background:var(--navy);"><div class="sn" style="font-size:16px;">${fmt(totalInv)}</div><div class="sl">Total Invoiced</div></div>
    <div class="stat" style="background:${balance>0?'var(--red)':'var(--green)'};"><div class="sn" style="font-size:16px;">${fmt(balance)}</div><div class="sl">Balance Due</div></div>
  </div>
  <div class="ct">📄 Invoices</div>
  <div class="tw"><table><thead><tr><th>NO</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead>
  <tbody>${invs.map(i=>`<tr><td style="font-weight:700;">${esc(i.number)}</td><td>${fmtD(i.date)}</td><td>${fmtDoc(i)}</td><td><span class="bdg bg-${bColor(i.status)}">${esc(i.status)}</span></td></tr>`).join('')||'<tr><td colspan="4" style="text-align:center;color:var(--muted);">No invoices</td></tr>'}
  </tbody></table></div>
  <div class="ct" style="margin-top:14px;">💰 Payments Received</div>
  <div class="tw"><table><thead><tr><th>DATE</th><th>METHOD</th><th>AMOUNT</th></tr></thead>
  <tbody>${pmts.map(p=>`<tr><td>${fmtD(p.date)}</td><td>${esc(p.method)}</td><td style="color:var(--ink-green);font-weight:700;">${fmt(p.amount||0)}</td></tr>`).join('')||'<tr><td colspan="3" style="text-align:center;color:var(--muted);">No payments</td></tr>'}
  </tbody></table></div>`);
}

// BANK ACCOUNTS
function renderBankAccounts() {
  const db = window.DB || STATE;
  const accounts = db.bankaccounts || [];
  const totalBal = accounts.reduce((s,a)=>s+(+a.balance||0),0);
  return `<div class="page">
    <div class="ph">
      <div><div class="pt">🏦 Bank Accounts</div><div class="ps">Total Balance: ${fmt(totalBal)}</div></div>
      <button class="btn bp bl" onclick="openBankForm()">+ Add Account</button>
    </div>
    <div class="g4" style="margin-bottom:14px;">
      ${accounts.map(a=>`<div class="stat" style="background:var(--navy);">
        <div class="sn" style="font-size:16px;">${fmt(a.balance||0)}</div>
        <div class="sl">${esc(a.name)}</div>
      </div>`).join('')}
    </div>
    <div class="card" style="padding:0;overflow:hidden;">
    ${accounts.length===0?`<div class="empty"><div class="ei">🏦</div><p>No bank accounts yet.</p></div>`:`
    <div class="tw"><table><thead><tr><th>ACCOUNT NAME</th><th>BANK</th><th>ACCOUNT NO</th><th>BALANCE</th><th></th></tr></thead>
    <tbody>${accounts.map(a=>`<tr>
      <td style="font-weight:700;">${esc(a.name)}</td>
      <td>${esc(a.bank||'')}</td>
      <td>${esc(a.accountNo||'')}</td>
      <td style="font-weight:700;color:${(+a.balance||0)>=0?'var(--ink-green)':'var(--ink-red)'};">${fmt(a.balance||0)}</td>
      <td style="display:flex;gap:5px;">
        <button class="btn bo bs" onclick='openBankForm(${JSON.stringify(a).replace(/'"'"'/g,"&#39;")})'>✏️</button>
        <button class="btn bd bs" onclick="if(confirm('Delete?')){if(!canDelete()){toast('⛔ Only Owner/Admin can delete');return;}window.FDEL('bankaccounts','${a.id}');renderApp();}">🗑️</button>
      </td>
    </tr>`).join('')}
    </tbody></table></div>`}
    </div>
  </div>`;
}

function openBankForm(ex) {
  const d = ex||{id:genId('BNK'),name:'',bank:'',accountNo:'',balance:0,notes:''};
  openMod(`<div class="mh"><div class="mt">${!ex?'Add':'Edit'} Bank Account</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  <input type="hidden" id="bnkId" value="${esc(d.id)}">
  <div class="g2">
    <div class="fld"><label class="lbl">Account Name *</label><input class="inp" id="bnkName" value="${esc(d.name||'')}"></div>
    <div class="fld"><label class="lbl">Bank Name</label><input class="inp" id="bnkBank" value="${esc(d.bank||'')}"></div>
    <div class="fld"><label class="lbl">Account Number</label><input class="inp" id="bnkNo" value="${esc(d.accountNo||'')}"></div>
    <div class="fld"><label class="lbl">Current Balance</label><input type="number" class="inp" id="bnkBal" value="${d.balance||0}"></div>
  </div>
  <div class="fld"><label class="lbl">Notes</label><textarea class="inp" id="bnkNotes">${esc(d.notes||'')}</textarea></div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
    <button class="btn bg" onclick="closeMod()">Cancel</button>
    <button class="btn bp" onclick="saveBankAccount()">💾 Save</button>
  </div>`);
}

async function saveBankAccount() {
  if(!requirePerm('bank','write')) return;
  const g = id=>document.getElementById(id)?.value||'';
  const name = g('bnkName').trim();
  if(!name) return toast('⚠️ Account name required!');
  const a = {id:g('bnkId'),name:cleanText(name),bank:cleanText(g('bnkBank')),accountNo:cleanText(g('bnkNo')),balance:parseFloat(g('bnkBal'))||0,notes:cleanText(g('bnkNotes')),updatedAt:new Date().toISOString()};
  const db=window.DB||STATE; if(!db.bankaccounts)db.bankaccounts=[];
  const ok=await window.FSAVE('bankaccounts',a);
  if(!ok)return;
  toast('✅ Saved!'); closeMod(); renderApp();
}

// ═══ COMPANY SETTINGS (Branding + Theme) ═══
let _setTab='info';
let _logoDraft=null,_stampDraft=null,_sigDraft=null,_settingsDraftsLoaded=false; // pending uploads not yet saved

const CURRENCIES=['PKR','USD','EUR','GBP','AED','SAR','INR','CNY','JPY','CAD','AUD'];
const TIMEZONES=['Asia/Karachi','Asia/Dubai','Asia/Riyadh','Asia/Kolkata','Asia/Dhaka','Asia/Shanghai','Europe/London','Europe/Berlin','America/New_York','America/Los_Angeles','Australia/Sydney','UTC'];
const DATE_FORMATS=[['DD-MMM-YYYY','21-Jul-2026'],['DD/MM/YYYY','21/07/2026'],['MM/DD/YYYY','07/21/2026'],['YYYY-MM-DD','2026-07-21']];
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
window.populateRegisterDropdowns=function(){
  const cSel=document.getElementById('rgCurrency'), tSel=document.getElementById('rgTimezone');
  if(cSel&&!cSel.options.length)cSel.innerHTML=CURRENCIES.map(c=>`<option ${c==='PKR'?'selected':''}>${c}</option>`).join('');
  if(tSel&&!tSel.options.length)tSel.innerHTML=TIMEZONES.map(t=>`<option ${t==='Asia/Karachi'?'selected':''}>${t}</option>`).join('');
};

function renderCompanySettings(){
  if(!isAdmin()){
    return`<div class="page">
      <div class="ph"><div><div class="pt">⚙️ Company Settings</div><div class="ps">Owner/Admin only</div></div></div>
      <div class="card" style="text-align:center;padding:40px 20px;">
        <div style="font-size:36px;margin-bottom:10px;">🔒</div>
        <div style="font-weight:700;color:var(--ink);margin-bottom:6px;">${ROLE_LABELS[myRole()]||myRole()} accounts can't edit Company Settings</div>
        <p style="font-size:13px;color:var(--muted);margin-bottom:16px;">Ask your company's Owner or Admin to make branding, theme, or team changes.</p>
        <button class="btn bo" onclick="openRoleSettings()">👤 View My Access</button>
      </div>
    </div>`;
  }
  const b=getBrand();
  if(!_settingsDraftsLoaded){_logoDraft=b.logo; _stampDraft=b.stamp; _sigDraft=b.signature; _settingsDraftsLoaded=true;}
  return`<div class="page">
    <div class="ph">
      <div><div class="pt">⚙️ Administration</div><div class="ps">Manage your own company — nothing here is shared with other companies</div></div>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
      <button class="btn ${_setTab==='team'?'bp':'bo'}" onclick="_setTab='team';renderApp();">👥 Users</button>
      <button class="btn ${_setTab==='roles'?'bp':'bo'}" onclick="_setTab='roles';renderApp();">🔑 Roles</button>
      <button class="btn ${_setTab==='info'?'bp':'bo'}" onclick="_setTab='info';renderApp();">🏢 Company Info</button>
      <button class="btn ${_setTab==='theme'?'bp':'bo'}" onclick="_setTab='theme';renderApp();">🎨 Theme Customization</button>
      <button class="btn ${_setTab==='billing'?'bp':'bo'}" onclick="_setTab='billing';renderApp();">💳 Billing</button>
    </div>
    ${_setTab==='info'?renderCompanyInfoTab(b):_setTab==='theme'?renderThemeTab(getTheme()):_setTab==='roles'?renderRolesTab():_setTab==='billing'?renderBillingTab():renderTeamTab()}
  </div>`;
}

function imgUploadBox(id,label,hint,dataUrl,onUpload,onRemove){
  return`<div class="card" style="margin-bottom:14px;padding:14px;">
    <div class="ct" style="margin-bottom:6px;">${label}</div>
    ${hint?`<p style="font-size:12px;color:var(--muted);margin-bottom:12px;">${hint}</p>`:''}
    <div class="stamp-upload-area" id="${id}Area" onclick="document.getElementById('${id}File').click()">
      ${dataUrl?`<img src="${dataUrl}" class="stamp-preview" id="${id}Prev"><br><span style="font-size:12px;color:var(--muted);">Click to change</span>`:`<div style="font-size:32px;margin-bottom:8px;">🖼️</div><div style="font-weight:700;color:var(--ink);font-size:13px;">Click to upload</div><div style="font-size:11px;color:var(--muted);margin-top:4px;">PNG with transparent background works best</div>`}
    </div>
    <input type="file" id="${id}File" accept="image/*" style="display:none;" onchange="${onUpload}(this)">
    ${dataUrl?`<div style="margin-top:12px;text-align:center;"><button class="btn bd bs" onclick="${onRemove}()">🗑️ Remove</button></div>`:''}
  </div>`;
}

function renderCompanyInfoTab(b){
  return`
  ${imgUploadBox('cfLogo','🖼️ Company Logo','Shown on the login screen, sidebar, header, and every printed document / PDF export.',_logoDraft,'uploadLogoDraft','removeLogoDraft')}
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">🏢 Business Identity</div>
    <div class="g2">
      <div class="fld"><label class="lbl">Company Name</label><input class="inp" id="cfName" value="${esc(b.name)}" placeholder="Business Workspace"></div>
      <div class="fld"><label class="lbl">Tagline / Motto</label><input class="inp" id="cfTagline" value="${esc(b.tagline)}" placeholder="e.g. Quality you can trust"></div>
    </div>
    <div class="fld"><label class="lbl">Business Description</label><textarea class="inp" id="cfDesc" placeholder="What your business does">${esc(b.description)}</textarea></div>
  </div>
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">🧾 Tax & Registration</div>
    <div class="g2">
      <div class="fld"><label class="lbl">NTN</label><input class="inp" id="cfNTN" value="${esc(b.ntn)}"></div>
      <div class="fld"><label class="lbl">STRN / GST / Tax Reg. No.</label><input class="inp" id="cfSTRN" value="${esc(b.strn)}"></div>
    </div>
    <div class="fld"><label class="lbl">Business Registration Number</label><input class="inp" id="cfRegNo" value="${esc(b.regNo)}"></div>
  </div>
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">📍 Address</div>
    <div class="fld"><label class="lbl">Address</label><input class="inp" id="cfAddress" value="${esc(b.address)}"></div>
    <div class="g4">
      <div class="fld"><label class="lbl">City</label><input class="inp" id="cfCity" value="${esc(b.city)}"></div>
      <div class="fld"><label class="lbl">Country</label><input class="inp" id="cfCountry" value="${esc(b.country)}"></div>
      <div class="fld"><label class="lbl">Postal Code</label><input class="inp" id="cfPostal" value="${esc(b.postalCode)}"></div>
    </div>
  </div>
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">📞 Contact</div>
    <div class="g2">
      <div class="fld"><label class="lbl">Phone Number(s)</label><input class="inp" id="cfPhone" value="${esc(b.phone)}"></div>
      <div class="fld"><label class="lbl">WhatsApp Number</label><input class="inp" id="cfWhatsapp" value="${esc(b.whatsapp)}"></div>
      <div class="fld"><label class="lbl">Email Address</label><input type="email" class="inp" id="cfEmail" value="${esc(b.email)}"></div>
      <div class="fld"><label class="lbl">Website</label><input class="inp" id="cfWebsite" value="${esc(b.website)}" placeholder="https://"></div>
    </div>
  </div>
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">🌍 Localization</div>
    <div class="g4">
      <div class="fld"><label class="lbl">Currency</label><select class="inp" id="cfCurrency">${CURRENCIES.map(c=>`<option ${b.currency===c?'selected':''}>${c}</option>`).join('')}</select></div>
      <div class="fld"><label class="lbl">Timezone</label><select class="inp" id="cfTimezone">${TIMEZONES.map(t=>`<option ${b.timezone===t?'selected':''}>${t}</option>`).join('')}</select></div>
      <div class="fld"><label class="lbl">Date Format</label><select class="inp" id="cfDateFormat">${DATE_FORMATS.map(([v,ex])=>`<option value="${v}" ${b.dateFormat===v?'selected':''}>${v} (${ex})</option>`).join('')}</select></div>
      <div class="fld"><label class="lbl">Financial Year Starts</label><select class="inp" id="cfFYStart">${MONTHS.map((m,i)=>{const v=String(i+1).padStart(2,'0')+'-01';return`<option value="${v}" ${b.financialYearStart===v?'selected':''}>${m}</option>`;}).join('')}</select></div>
    </div>
    <div class="fld" style="margin-top:10px;">
      <label class="lbl">Document Number Prefix (optional)</label>
      <input class="inp" id="cfDocPrefix" value="${esc(b.docPrefix)}" placeholder="Leave blank to use QT/DC/INV/STI/CB/PO per document type" style="max-width:420px;">
      <p style="font-size:11px;color:var(--muted);margin-top:4px;">If set (e.g. <strong>${esc((b.name||'ABC').replace(/[^a-zA-Z]/g,'').slice(0,3).toUpperCase()||'ABC')}</strong>), every document number becomes <strong>${esc((b.docPrefix||'ABC').toUpperCase())}-1001-${String(new Date().getFullYear()).slice(-2)}</strong> instead of type-specific prefixes.</p>
    </div>
  </div>
  ${imgUploadBox('cfStamp','🖋️ Company Stamp','Appears in the "Company Stamp" box on printed documents.',_stampDraft,'uploadStampDraft','removeStampDraft')}
  ${imgUploadBox('cfSig','✍️ Authorized Signature','Appears in the "Authorized Signatory" box on printed documents.',_sigDraft,'uploadSigDraft','removeSigDraft')}
  ${myRole()==='owner'?`
  <div class="card" style="margin-top:14px;border:2px solid var(--red);">
    <div class="ct" style="color:var(--ink-red);">⚠️ Danger Zone</div>
    <p style="font-size:13px;color:var(--muted);margin-bottom:12px;">Permanently erases every Quotation, Challan, Invoice, Sales Tax Invoice, Commercial Bill, Purchase Order, Customer, Supplier, Product, Payment, Expense and Bank Account — as if this were a brand new company. Your login, company name, branding, theme, and team stay exactly as they are. Audit Log entries are never deleted (kept for accountability) — this action itself will be logged there too. <strong>This cannot be undone.</strong></p>
    <button class="btn bd" onclick="openResetCompanyModal()">🗑️ Reset All Company Data</button>
  </div>`:''}
  <div style="display:flex;gap:8px;justify-content:flex-end;">
    <button class="btn bp bl" onclick="saveCompanyInfo()">💾 Save Company Settings</button>
  </div>`;
}

function readFileAsDataURL(input,cb,preserveTransparency){
  const f=input.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=e=>{
    // Resize/compress before storing — raw phone photos are often several MB,
    // which is well over Firestore's ~1MB document limit and made saving silently fail.
    // Logo, Stamp AND Signature all live in the SAME Firestore document, so each one
    // must stay small even on its own — three images near the old cap could together
    // blow the 1MB document limit even though each individually looked fine.
    const img=new Image();
    img.onload=()=>{
      const maxDim=360;
      let w=img.width,h=img.height;
      if(w>maxDim||h>maxDim){const scale=maxDim/Math.max(w,h);w=Math.round(w*scale);h=Math.round(h*scale);}
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');
      if(!preserveTransparency){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);} // flatten onto white — fine for Stamp/Signature, which are always shown on a white box
      ctx.drawImage(img,0,0,w,h);
      let out=preserveTransparency?canvas.toDataURL('image/png'):canvas.toDataURL('image/jpeg',0.7);
      // PNG (logo, for transparency) can't be quality-adjusted like JPEG — if it's
      // still too big at this size, shrink further before giving up.
      if(preserveTransparency&&out.length>220000){
        const scale2=0.7; const w2=Math.round(w*scale2),h2=Math.round(h*scale2);
        const canvas2=document.createElement('canvas');canvas2.width=w2;canvas2.height=h2;
        canvas2.getContext('2d').drawImage(canvas,0,0,w2,h2);
        out=canvas2.toDataURL('image/png');
      }
      if(out.length>220000){toast('⚠️ Image is still too large after compression — try a simpler/smaller photo (a plain logo/signature on white works best).');return;}
      cb(out);
    };
    img.onerror=()=>toast('⚠️ Could not read that image file.');
    img.src=e.target.result;
  };
  r.onerror=()=>toast('⚠️ Could not read that file.');
  r.readAsDataURL(f);
}
function uploadLogoDraft(input){readFileAsDataURL(input,url=>{_logoDraft=url;renderApp();},true);}
function removeLogoDraft(){_logoDraft='';renderApp();}
function uploadStampDraft(input){readFileAsDataURL(input,url=>{_stampDraft=url;renderApp();});}
function removeStampDraft(){_stampDraft='';renderApp();}
function uploadSigDraft(input){readFileAsDataURL(input,url=>{_sigDraft=url;renderApp();});}
function removeSigDraft(){_sigDraft='';renderApp();}

// ═══ RESET COMPANY DATA (Owner only, Danger Zone) ═══
// Every collection wiped by a reset. Deliberately excludes: settings
// (branding/theme — company identity stays), auditlogs/errorlogs (immutable
// by design, kept for accountability — see firestore.rules), and anything
// about the company doc itself, members, or invites (login/team stay intact).
const RESET_COLLECTIONS=['quotations','challans','invoices','salestaxinvoices','commercialbills','purchases','customers','suppliers','products','payments','expenses','bankaccounts'];
function openResetCompanyModal(){
  const b=getBrand();
  openMod(`<div class="mh"><div class="mt" style="color:var(--ink-red);">⚠️ Reset All Company Data</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  <p style="font-size:13px;color:var(--muted);margin-bottom:10px;">This permanently deletes every Quotation, Challan, Invoice, Sales Tax Invoice, Commercial Bill, Purchase Order, Customer, Supplier, Product, Payment, Expense and Bank Account. Your login, branding, theme, and team are kept. <strong>This cannot be undone.</strong></p>
  <div class="fld"><label class="lbl">Type your company name (<strong>${esc(b.name)}</strong>) to confirm</label>
    <input class="inp" id="resetConfirmName" placeholder="${esc(b.name)}" oninput="document.getElementById('resetConfirmBtn').disabled=(this.value.trim()!=='${esc(b.name).replace(/'/g,"\\'")}');">
  </div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;">
    <button class="btn bg" onclick="closeMod()">Cancel</button>
    <button class="btn bd" id="resetConfirmBtn" disabled onclick="runResetCompanyData()">🗑️ Permanently Delete Everything</button>
  </div>`);
}
async function runResetCompanyData(){
  if(myRole()!=='owner'){toast('⛔ Only the Owner can reset company data');return;}
  closeMod();
  toast('🗑️ Resetting company data — this may take a moment…');
  // Log the action FIRST — audit entries can't be deleted, so this is the one
  // record of the reset that will always survive it.
  addAudit('RESET','company',getBrand().name,`Full company data reset by ${(window.CURRENT_MEMBER&&window.CURRENT_MEMBER.name)||'owner'}`);
  let totalDeleted=0;
  for(const col of RESET_COLLECTIONS){
    const ids=window.fetchAllIdsInCollection?await window.fetchAllIdsInCollection(col):((window.DB||STATE)[col]||[]).map(d=>d.id);
    const CHUNK=15;
    for(let i=0;i<ids.length;i+=CHUNK){
      const results=await Promise.all(ids.slice(i,i+CHUNK).map(id=>window.FDEL(col,id)));
      totalDeleted+=results.filter(Boolean).length;
    }
  }
  toast(`✅ Company data reset — ${totalDeleted} records deleted.`);
  go('dashboard');
}

async function saveCompanyInfo(){
  if(!requireAdmin('save company settings'))return;
  const g=id=>document.getElementById(id)?.value||'';
  const result=await saveBrand({
    logo:_logoDraft||'', name:cleanText(g('cfName')), tagline:cleanText(g('cfTagline')), description:cleanText(g('cfDesc')),
    ntn:cleanText(g('cfNTN')), strn:cleanText(g('cfSTRN')), regNo:cleanText(g('cfRegNo')),
    address:cleanText(g('cfAddress')), city:cleanText(g('cfCity')), country:cleanText(g('cfCountry')), postalCode:cleanText(g('cfPostal')),
    phone:cleanText(g('cfPhone')), whatsapp:cleanText(g('cfWhatsapp')), email:cleanText(g('cfEmail')), website:cleanText(g('cfWebsite')),
    currency:g('cfCurrency'), timezone:g('cfTimezone'), dateFormat:g('cfDateFormat'), financialYearStart:g('cfFYStart'),
    docPrefix:cleanText(g('cfDocPrefix')).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6),
    stamp:_stampDraft||'', signature:_sigDraft||''
  });
  if(!result)return;
  addAudit('SAVE','settings','branding','Company settings updated');
  // Mirror the contact phone onto the top-level company doc too, so the
  // Super Admin Companies tab can show it directly (it already has read
  // access to that doc for every company) without a separate cross-company
  // lookup into each company's settings subcollection.
  await window.mirrorCompanyPhone(CURRENT_COMPANY_ID,result.phone);
  toast('✅ Company settings saved!'); renderApp();
}

// ── Theme tab ──
let _themeDraft=null;
function renderRolesTab(){
  const rows=Object.entries(ROLE_PERMS).map(([role,perms])=>{
    const label=ROLE_LABELS[role]||role;
    const access=perms['*']==='w'?'Full access to everything':
      Object.entries(perms).map(([k,v])=>`${k} (${v==='w'?'edit':'view'})`).join(', ')||'—';
    const canDel=role==='owner'||role==='admin'?'Yes':'No';
    return `<tr><td style="font-weight:700;">${esc(label)}</td><td style="font-size:12px;">${esc(access)}</td><td>${canDel}</td></tr>`;
  }).join('');
  return `
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">🔑 Role Reference</div>
    <p style="font-size:12px;color:var(--muted);margin-bottom:14px;">This is a read-only reference of what each role can do. To change a specific person's role, go to <strong>Users</strong> and use the role dropdown next to their name.</p>
    <div class="tw"><table><thead><tr><th>ROLE</th><th>CAN EDIT</th><th>CAN DELETE</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
  </div>
  <div class="card">
    <div class="ct">ℹ️ How roles work</div>
    <p style="font-size:12px;color:var(--muted);line-height:1.7;">
      Every role's permissions are enforced on the server (Firestore Security Rules) — not just hidden in this screen — so what you see above is what's actually possible for that role, not a suggestion.<br><br>
      <strong>Owner</strong> and <strong>Admin</strong> can do everything, including deleting records and changing Company Settings. <strong>Viewer</strong> can only look, never edit or delete. The other roles (Sales, Accounts, Warehouse) each get exactly the modules their job needs.
    </p>
  </div>`;
}

const PLAN_LABELS={trial:'Free Trial',starter:'Starter',business:'Business'};
function planLabel(plan){ return PLAN_LABELS[plan]||plan; }
// GENERATED — DO NOT HAND-EDIT. Source of truth is role-permissions.json (planLimits section).
// Run `node generate-rules.js` after changing that file to regenerate this
// block (and the matching planAllowsModule()/memberLimit() in firestore.rules).
/* PLAN_LIMITS:START */
const PLAN_LIMITS={
  trial:{maxMembers:10,blockedModules:[]},
  starter:{maxMembers:3,blockedModules:['salestax','commercial','bank']},
  business:{maxMembers:10,blockedModules:[]}
};
/* PLAN_LIMITS:END */
function myPlan(){ return (window.COMPANY_ACCOUNT&&window.COMPANY_ACCOUNT.plan)||'trial'; }
function planLimits(){ return PLAN_LIMITS[myPlan()]||PLAN_LIMITS.business; }
function planBlocksModule(moduleKey){ return planLimits().blockedModules.includes(moduleKey); }
function renderBillingTab(){
  const c=window.COMPANY_ACCOUNT;
  if(!window.TEAM_MEMBERS)window.loadTeamData?.();
  if(!c)return `<div class="card" style="text-align:center;padding:30px;color:var(--muted);">Loading billing info…</div>`;
  const days=c.trialEndsAt?Math.ceil((new Date(c.trialEndsAt)-new Date())/86400000):null;
  const statusColor={trial:'var(--ink-gold)',active:'var(--ink-green)',expired:'var(--ink-red)',suspended:'var(--ink-red)',pending:'var(--ink-gold)'}[c.status]||'var(--muted)';
  return `
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">💳 Current Plan</div>
    <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-top:10px;">
      <div style="background:var(--light);border-radius:12px;padding:16px 20px;text-align:center;min-width:140px;">
        <div style="font-size:11px;color:var(--muted);font-weight:700;">PLAN</div>
        <div style="font-size:18px;font-weight:800;color:var(--ink);">${esc(PLAN_LABELS[c.plan]||c.plan||'—')}</div>
      </div>
      <div style="background:var(--light);border-radius:12px;padding:16px 20px;text-align:center;min-width:140px;">
        <div style="font-size:11px;color:var(--muted);font-weight:700;">STATUS</div>
        <div style="font-size:18px;font-weight:800;color:${statusColor};text-transform:capitalize;">${esc(c.status||'—')}</div>
      </div>
      ${days!==null&&c.status==='trial'?`<div style="background:var(--light);border-radius:12px;padding:16px 20px;text-align:center;min-width:140px;">
        <div style="font-size:11px;color:var(--muted);font-weight:700;">TRIAL ENDS IN</div>
        <div style="font-size:18px;font-weight:800;color:${days>3?'var(--ink)':'var(--ink-red)'};">${days>0?days+' day'+(days===1?'':'s'):'Expired'}</div>
      </div>`:''}
    </div>
  </div>
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">📦 What's included</div>
    <div style="font-size:13px;color:var(--muted);line-height:1.8;">
      <div>👥 Team members: <strong style="color:var(--ink);">${(window.TEAM_MEMBERS||[]).length} / ${planLimits().maxMembers}</strong> used</div>
      <div>${planLimits().blockedModules.length===0?'✅ All modules included (Sales Tax, Commercial Bill, Bank)':`🔒 Not included: ${planLimits().blockedModules.map(m=>({salestax:'Sales Tax Invoice',commercial:'Commercial Bill',bank:'Bank Accounts'}[m]||m)).join(', ')} — upgrade to unlock`}</div>
    </div>
  </div>
  ${renderPaymentSubmitCard()}`;
}

// ── Self-service subscription payment (manual EasyPaisa / JazzCash / bank) ──
function renderPaymentSubmitCard(){
  if(window.MY_PAYMENTS===undefined){window.MY_PAYMENTS=null;window.loadMyPayments&&window.loadMyPayments();}
  const cfg=window.BILLING_CFG||window.PLATFORM_CONFIG||{};
  const price={starter:cfg.starterPrice||2000,business:cfg.businessPrice||5000};
  const canPay=['owner','admin'].includes(myRole());
  const how=[cfg.easypaisaDetails&&`<div>📱 <strong>EasyPaisa:</strong> ${esc(cfg.easypaisaDetails)}</div>`,cfg.jazzcashDetails&&`<div>📱 <strong>JazzCash:</strong> ${esc(cfg.jazzcashDetails)}</div>`,cfg.bankDetails&&`<div>🏦 <strong>Bank:</strong> ${esc(cfg.bankDetails)}</div>`].filter(Boolean).join('');
  const hist=(window.MY_PAYMENTS||[]);
  const stColor={pending:'var(--ink-gold)',approved:'var(--ink-green)',rejected:'var(--ink-red)'};
  return `<div class="card">
    <div class="ct">📈 Upgrade / Pay for Subscription</div>
    ${how?`<div style="background:var(--light);border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.7;margin-bottom:12px;">
      <div style="font-weight:700;margin-bottom:4px;">1. Send the payment to:</div>${how}</div>`
      :`<p style="font-size:13px;color:var(--muted);margin-bottom:12px;">Payment details are not set up yet. Please contact support to get them.</p>`}
    ${canPay?`<div style="font-weight:700;font-size:13px;margin-bottom:6px;">2. Then submit the transaction ID here:</div>
    <div class="g2">
      <div class="fld"><label class="lbl">Plan</label><select class="inp" id="payPlan" onchange="document.getElementById('payAmt').value=({starter:${price.starter},business:${price.business}})[this.value]">
        <option value="starter">Starter — PKR ${fmt(price.starter)}/month</option><option value="business">Business — PKR ${fmt(price.business)}/month</option></select></div>
      <div class="fld"><label class="lbl">Amount paid (PKR)</label><input class="inp" id="payAmt" type="number" min="1" value="${price.starter}"></div>
      <div class="fld"><label class="lbl">Paid via</label><select class="inp" id="payMethod"><option>EasyPaisa</option><option>JazzCash</option><option>Bank Transfer</option></select></div>
      <div class="fld"><label class="lbl">Transaction ID *</label><input class="inp" id="payTxn" placeholder="From the payment SMS / receipt"></div>
    </div>
    <div class="fld"><label class="lbl">Note (optional)</label><input class="inp" id="payNote" maxlength="300" placeholder="Sender name or number"></div>
    <button class="btn bp" id="payBtn" onclick="submitPayment()">📤 Submit Payment</button>
    <p style="font-size:11px;color:var(--muted);margin-top:8px;">Your plan is activated after the payment is checked (usually within one working day). Each transaction ID can be submitted only once.</p>`
    :`<p style="font-size:13px;color:var(--muted);">Only the company Owner or Admin can submit a payment.</p>`}
    ${hist.length?`<div style="font-weight:700;font-size:13px;margin:16px 0 6px;">Your payment history</div>
    <div class="tw"><table><thead><tr><th>DATE</th><th>PLAN</th><th>AMOUNT</th><th>TXN ID</th><th>STATUS</th></tr></thead><tbody>${hist.map(p=>`<tr>
      <td style="font-size:11px;">${fmtD(String(p.createdAt||'').slice(0,10))}</td><td>${esc(PLAN_LABELS[p.plan]||p.plan||'')}</td><td>${fmt(p.amount||0)}</td>
      <td style="font-size:11px;">${esc(p.transactionId||'')}</td>
      <td><span style="font-weight:700;color:${stColor[p.status]||'var(--muted)'};text-transform:capitalize;">${esc(p.status||'')}</span>${p.status==='rejected'&&p.rejectionReason?`<div style="font-size:10px;color:var(--muted);">${esc(p.rejectionReason)}</div>`:''}</td></tr>`).join('')}</tbody></table></div>`:''}
    <button class="btn bg" style="margin-top:12px;" onclick="openWhatsAppHelp()">💬 Need help? Contact Support</button>
  </div>`;
}
async function submitPayment(){
  if(!['owner','admin'].includes(myRole()))return toast('⛔ Only Owner/Admin can submit a payment');
  const g=id=>document.getElementById(id)?.value||'';
  const amount=parseFloat(g('payAmt'))||0, txn=g('payTxn').trim();
  if(amount<=0)return toast('⚠️ Enter the amount you paid');
  if(txn.replace(/[^a-zA-Z0-9]/g,'').length<6)return toast('⚠️ Enter the transaction ID (at least 6 letters/numbers)');
  const btn=document.getElementById('payBtn');if(btn){btn.disabled=true;btn.textContent='Submitting…';}
  const r=await window.submitPaymentProof({plan:g('payPlan'),amount,method:g('payMethod'),transactionId:txn,note:cleanText(g('payNote'))});
  if(btn){btn.disabled=false;btn.textContent='📤 Submit Payment';}
  if(!r.ok)return toast('❌ '+r.error);
  toast('✅ Payment submitted — we will activate your plan after checking it');
  window.MY_PAYMENTS=undefined;renderApp();
}

function renderTeamTab(){
  if(!window.TEAM_MEMBERS){
    window.loadTeamData?.();
    return `<div class="card" style="text-align:center;padding:40px;color:var(--muted);">Loading team…</div>`;
  }
  if(window.TEAM_ERROR){
    return `<div class="card" style="text-align:center;padding:32px 20px;">
      <div style="font-size:32px;margin-bottom:8px;">⚠️</div>
      <div style="font-weight:700;color:var(--ink-red);margin-bottom:6px;">Couldn't load team data</div>
      <p style="font-size:12px;color:var(--muted);margin-bottom:16px;word-break:break-word;">${esc(window.TEAM_ERROR)}</p>
      <button class="btn bp" onclick="window.TEAM_MEMBERS=null;window.TEAM_ERROR=null;renderApp();">🔄 Try Again</button>
    </div>`;
  }
  const members=window.TEAM_MEMBERS||[];
  const invites=window.TEAM_INVITES||[];
  const iAmOwner=myRole()==='owner';
  return `
  <div class="card" style="margin-bottom:14px;">
    <div class="ct">🔑 Your Company Code</div>
    <p style="font-size:12px;color:var(--muted);margin-bottom:10px;">Invite a teammate below, then share this code with them — they'll enter it on the "Join your company" screen.</p>
    <div style="display:flex;gap:8px;align-items:center;">
      <code style="background:var(--light);padding:8px 12px;border-radius:8px;font-size:13px;font-weight:700;flex:1;">${esc(CURRENT_COMPANY_ID||'')}</code>
      <button class="btn bo bs" onclick="navigator.clipboard.writeText('${esc(CURRENT_COMPANY_ID||'')}').then(()=>toast('✅ Copied!'))">📋 Copy</button>
    </div>
  </div>

  <div class="card" style="margin-bottom:14px;">
    <div class="ct">➕ Invite a Teammate</div>
    <div class="g2">
      <div class="fld"><label class="lbl">Email</label><input class="inp" id="invEmail" placeholder="teammate@email.com"></div>
      <div class="fld"><label class="lbl">Role</label><select class="inp" id="invRole">
        <option value="admin">Admin</option>
        <option value="sales" selected>Sales</option>
        <option value="accounts">Accounts</option>
        <option value="warehouse">Warehouse</option>
        <option value="viewer">Viewer</option>
      </select></div>
    </div>
    <button class="btn bp" onclick="inviteTeamMember(document.getElementById('invEmail').value,document.getElementById('invRole').value)">✉️ Send Invite</button>
  </div>

  ${invites.length?`<div class="card" style="margin-bottom:14px;padding:0;overflow:hidden;">
    <div class="ct" style="padding:14px 14px 0;">⏳ Pending Invites</div>
    <div class="tw"><table><thead><tr><th>EMAIL</th><th>ROLE</th><th></th></tr></thead>
    <tbody>${invites.map(i=>`<tr><td>${esc(i.email)}</td><td>${esc(ROLE_LABELS[i.role]||i.role)}</td><td><button class="btn bd bs" onclick="cancelInvite('${esc(i.email)}')">Cancel</button></td></tr>`).join('')}</tbody>
    </table></div>
  </div>`:''}

  <div class="card" style="padding:0;overflow:hidden;">
    <div class="ct" style="padding:14px 14px 0;">👥 Team Members</div>
    <div class="tw"><table><thead><tr><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th></th></tr></thead>
    <tbody>${members.map(m=>`<tr>
      <td style="font-weight:700;">${esc(m.name||'—')}</td>
      <td>${esc(m.email||'')}</td>
      <td>${m.role==='owner'?`<span class="bdg bg-blue">Owner</span>`:`<select class="inp" style="font-size:12px;padding:4px 8px;" onchange="changeMemberRole('${m.id}',this.value)">
        ${['admin','sales','accounts','warehouse','viewer'].map(r=>`<option value="${r}" ${m.role===r?'selected':''}>${ROLE_LABELS[r]}</option>`).join('')}
      </select>`}</td>
      <td><span class="bdg bg-${m.status==='active'?'green':'red'}">${esc(m.status||'active')}</span></td>
      <td>${(iAmOwner&&m.role!=='owner')?`<button class="btn bd bs" onclick="removeMember('${m.id}')">Remove</button>`:''}</td>
    </tr>`).join('')}</tbody>
    </table></div>
  </div>`;
}

function renderThemeTab(t){
  _themeDraft={...t};
  const colorField=(id,label,val)=>`<div class="fld"><label class="lbl">${label}</label><div style="display:flex;align-items:center;gap:8px;">
    <input type="color" id="${id}" value="${val}" oninput="updateThemeDraft()" style="width:44px;height:36px;border:1.5px solid var(--border);border-radius:8px;padding:2px;cursor:pointer;">
    <input class="inp" value="${val}" oninput="document.getElementById('${id}').value=this.value;updateThemeDraft();" style="flex:1;">
  </div></div>`;
  return`
  <div class="g2" style="align-items:start;">
    <div>
      <div class="card" style="margin-bottom:14px;">
        <div class="ct">🎨 Colors</div>
        <div class="g2">
          ${colorField('thPrimary','Primary Color',t.primary)}
          ${colorField('thSecondary','Secondary Color',t.secondary)}
          ${colorField('thAccent','Accent Color',t.accent)}
          ${colorField('thSidebar','Sidebar Color',t.sidebar)}
          ${colorField('thHeader','Header Color',t.header)}
          ${colorField('thBg','Background Color',t.background)}
          ${colorField('thCard','Card Color',t.card)}
        </div>
      </div>
      <div class="card" style="margin-bottom:14px;">
        <div class="ct">🔘 Buttons & Shape</div>
        <div class="g2">
          <div class="fld"><label class="lbl">Button Style</label><select class="inp" id="thButtonStyle" oninput="updateThemeDraft()">
            <option value="solid" ${t.buttonStyle==='solid'?'selected':''}>Solid</option>
            <option value="outline" ${t.buttonStyle==='outline'?'selected':''}>Outline</option>
            <option value="soft" ${t.buttonStyle==='soft'?'selected':''}>Soft</option>
          </select></div>
          <div class="fld"><label class="lbl">Border Radius</label><select class="inp" id="thRadius" oninput="updateThemeDraft()">
            <option value="rounded" ${t.radius==='rounded'?'selected':''}>Rounded</option>
            <option value="square" ${t.radius==='square'?'selected':''}>Square</option>
          </select></div>
          <div class="fld"><label class="lbl">Font Family</label><select class="inp" id="thFont" oninput="updateThemeDraft()">
            <option value="system" ${t.fontFamily==='system'?'selected':''}>System (default)</option>
            <option value="serif" ${t.fontFamily==='serif'?'selected':''}>Serif</option>
            <option value="mono" ${t.fontFamily==='mono'?'selected':''}>Monospace</option>
          </select></div>
        </div>
      </div>
      <div class="card" style="margin-bottom:14px;">
        <div class="ct">🌗 Mode</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <button class="btn ${t.mode==='light'?'bp':'bo'} bs" id="thModeLight" onclick="setThemeMode('light')">☀️ Light Mode</button>
          <button class="btn ${t.mode==='dark'?'bp':'bo'} bs" id="thModeDark" onclick="setThemeMode('dark')">🌙 Dark Mode</button>
        </div>
        <label style="display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;cursor:pointer;">
          <input type="checkbox" id="thCompact" ${t.compact?'checked':''} onchange="updateThemeDraft()" style="width:18px;height:18px;">
          📏 Compact Mode (tighter spacing)
        </label>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button class="btn bg" onclick="_setTab='theme';applyTheme();renderApp();">↩️ Reset to Saved</button>
        <button class="btn bp bl" onclick="saveThemeFromForm()">💾 Save Theme</button>
      </div>
    </div>
    <div>
      <div class="card" style="position:sticky;top:80px;">
        <div class="ct">👁️ Live Preview</div>
        <div id="themePreview"></div>
      </div>
    </div>
  </div>`;
}

function collectThemeDraft(){
  const g=id=>document.getElementById(id)?.value;
  return{
    primary:g('thPrimary')||_themeDraft.primary, secondary:g('thSecondary')||_themeDraft.secondary, accent:g('thAccent')||_themeDraft.accent,
    sidebar:g('thSidebar')||_themeDraft.sidebar, header:g('thHeader')||_themeDraft.header, background:g('thBg')||_themeDraft.background, card:g('thCard')||_themeDraft.card,
    buttonStyle:g('thButtonStyle')||_themeDraft.buttonStyle, radius:g('thRadius')||_themeDraft.radius, fontFamily:g('thFont')||_themeDraft.fontFamily,
    mode:_themeDraft.mode, compact:!!document.getElementById('thCompact')?.checked
  };
}
function setThemeMode(m){_themeDraft.mode=m;updateThemeDraft(true);}
function updateThemeDraft(rerender){
  _themeDraft=collectThemeDraft();
  if(rerender){renderApp();return;}
  renderThemePreview(_themeDraft);
}
function renderThemePreview(t){
  const el=document.getElementById('themePreview'); if(!el)return;
  const dark=t.mode==='dark';
  const bg=dark?'#101826':t.background, card=dark?'#182338':t.card, text=dark?'#EAF0FF':'#3B3452', border=dark?'#2A3650':'#D5DCE8';
  const radius=t.radius==='square'?'4px':'9px';
  const font=FONT_STACKS[t.fontFamily]||FONT_STACKS.system;
  const btnBg=t.buttonStyle==='solid'?t.primary:t.buttonStyle==='soft'?(t.primary+'22'):'transparent';
  const btnColor=t.buttonStyle==='solid'?onColor(t.primary):'#3B3452';
  const btnBorder=t.buttonStyle==='outline'?`1.5px solid ${t.primary}`:'none';
  el.innerHTML=`
    <div style="border-radius:10px;overflow:hidden;border:1px solid ${border};font-family:${font};">
      <div style="background:${t.sidebar};color:var(--on-primary);padding:10px 14px;font-weight:800;font-size:13px;">${esc(getBrand().name||'Business Workspace')}</div>
      <div style="background:${bg};padding:14px;${t.compact?'padding:8px;':''}">
        <div style="background:${card};border:1px solid ${border};border-radius:${radius==='4px'?'6px':'12px'};padding:${t.compact?'10px':'14px'};margin-bottom:10px;">
          <div style="font-size:11px;color:${dark?'#93A2C2':'#675F80'};font-weight:700;margin-bottom:6px;">SAMPLE CARD</div>
          <div style="color:${text};font-size:13px;margin-bottom:10px;">This is how cards, text and buttons will look.</div>
          <button style="background:${btnBg};color:${btnColor};border:${btnBorder};border-radius:${radius};padding:8px 16px;font-weight:700;font-size:12px;">Primary Button</button>
          <span style="display:inline-block;margin-left:8px;background:${t.accent};color:var(--on-primary);border-radius:20px;padding:3px 10px;font-size:10px;font-weight:700;">Badge</span>
        </div>
      </div>
    </div>`;
}
async function saveThemeFromForm(){
  if(!requireAdmin('save theme'))return;
  const t=collectThemeDraft();
  const result=await saveTheme(t);
  if(!result)return;
  addAudit('SAVE','settings','theme','Theme customization updated');
  toast('✅ Theme saved!'); renderApp();
}


function renderApp(){
  renderNav();
  const app=document.getElementById('app');if(!app)return;
  if(NAVS.some(n=>n.k===_view) && !canView(_view)){
    app.innerHTML=`<div class="page"><div class="card" style="text-align:center;padding:50px 20px;">
      <div style="font-size:36px;margin-bottom:10px;">${planBlocksModule(_view)?'🔒':'⛔'}</div>
      <div style="font-weight:800;font-size:16px;color:var(--ink);margin-bottom:6px;">${planBlocksModule(_view)?'Not available on your plan':"You don't have access to this"}</div>
      <p style="font-size:13px;color:var(--muted);margin-bottom:16px;">${planBlocksModule(_view)?`This feature needs the <strong>Business</strong> plan or higher. You're currently on <strong>${esc(PLAN_LABELS[myPlan()]||myPlan())}</strong>.`:"Ask your company's Owner/Admin for access."}</p>
      ${planBlocksModule(_view)?`<button class="btn bp" onclick="_setTab='billing';go('settings')">💳 View Billing</button>`:''}
    </div></div>`;
    return;
  }
  if(_view==='dashboard')      app.innerHTML=renderDash();
  else if(_view==='quotations') app.innerHTML=docList('Quotation');
  else if(_view==='challans')   app.innerHTML=docList('Challan');
  else if(_view==='invoices')   app.innerHTML=docList('Invoice');
  else if(_view==='purchases')  app.innerHTML=docList('Purchase');
  else if(_view==='parties')    app.innerHTML=renderParties();
  else if(_view==='products')   app.innerHTML=renderProducts();
  else if(_view==='payments')   app.innerHTML=renderPayments();
  else if(_view==='reports')    app.innerHTML=renderReports();
  else if(_view==='salestax')   app.innerHTML=docList('SalesTaxInvoice');
  else if(_view==='commercial') app.innerHTML=docList('CommercialBill');
  else if(_view==='expenses')    app.innerHTML=renderExpenses();
  else if(_view==='ledger')      app.innerHTML=renderLedger();
  else if(_view==='bank')        app.innerHTML=renderBankAccounts();
  else if(_view==='audit')       app.innerHTML=renderAudit();
  else if(_view==='settings'){app.innerHTML=renderCompanySettings(); if(_setTab==='theme'&&_themeDraft)renderThemePreview(_themeDraft);}
  else if(_view.startsWith('sa_')) app.innerHTML=renderSuperAdminPage(_view);
}

// ═══ SUPER ADMIN — SaaS CONTROL PANEL ═══
// Every page here is gated client-side by window.IS_SUPER_ADMIN for UX, but
// the REAL gate is firestore.rules (isSuperAdmin() — checks for a document at
// superadmins/{uid}, which only the platform owner can create, from the
// Firebase Console, never from this app). A determined user editing this
// client-side check gains nothing: every read/write below still goes through
// Firestore, which independently re-checks isSuperAdmin() server-side.
function renderSuperAdminPage(view){
  if(!window.IS_SUPER_ADMIN){
    return `<div class="page"><div class="card" style="text-align:center;padding:60px 20px;">
      <div style="font-size:40px;margin-bottom:10px;">🔒</div>
      <div style="font-weight:800;font-size:16px;color:var(--ink);margin-bottom:6px;">Super Admin access required</div>
      <p style="font-size:13px;color:var(--muted);">This area is restricted to the platform's Super Admin.</p>
    </div></div>`;
  }
  const pages={
    sa_companies:renderSACompanies, sa_users:renderSAUsers, sa_payments:renderSAPayments,
    sa_subscriptions:renderSASubscriptions, sa_revenue:renderSARevenue, sa_tickets:renderSATickets,
    sa_health:renderSAHealth, sa_audit:renderSAAuditLog, sa_settings:renderSASystemSettings
  };
  const fn=pages[view];
  return fn?fn():`<div class="page"><div class="card">Unknown page.</div></div>`;
}

// ═══ PWA — service worker registration + "New Update Available" popup ═══
let _swRegistration=null;
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('/sw.js').then(reg=>{
      _swRegistration=reg;

      // Case 1: a new version was already waiting when this tab loaded
      // (e.g. installed in a background tab earlier).
      if(reg.waiting)showUpdateBanner();

      // Case 2: a new version starts installing while the app is open.
      reg.addEventListener('updatefound',()=>{
        const newWorker=reg.installing;
        if(!newWorker)return;
        newWorker.addEventListener('statechange',()=>{
          // 'installed' + an existing controller means this is a genuine
          // UPDATE (not the very first install) — safe to prompt.
          if(newWorker.state==='installed'&&navigator.serviceWorker.controller){
            showUpdateBanner();
          }
        });
      });

      // Check for a new version periodically — a PWA can be left open for
      // hours without a natural page reload, which is normally what triggers
      // the browser's own update check.
      setInterval(()=>reg.update().catch(()=>{}),30*60*1000); // every 30 min
      document.addEventListener('visibilitychange',()=>{
        if(document.visibilityState==='visible')reg.update().catch(()=>{});
      });
    }).catch(e=>console.error('SW registration failed:',e));

    // Once the new worker actually takes control, reload once to run the
    // fresh code — guarded so a stray extra controllerchange can't loop us.
    let _reloading=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(_reloading)return;
      _reloading=true;
      window.location.reload();
    });
  });
}
function showUpdateBanner(){
  if(document.getElementById('updateBanner'))return; // already showing
  const el=document.createElement('div');
  el.id='updateBanner';
  el.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99999;background:var(--navy);color:var(--on-primary);padding:14px 16px;display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;box-shadow:0 -4px 16px rgba(0,0,0,.25);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;';
  el.innerHTML=`
    <span style="font-size:14px;font-weight:600;">🎉 A new version of Mobile Khata is available.</span>
    <div style="display:flex;gap:8px;">
      <button onclick="applyAppUpdate()" style="background:#fff;color:var(--ink);border:none;border-radius:8px;padding:8px 16px;font-weight:700;font-size:13px;cursor:pointer;">Update Now</button>
      <button onclick="document.getElementById('updateBanner').remove()" style="background:transparent;color:color-mix(in srgb, var(--on-primary) 70%, transparent);border:1px solid rgba(255,255,255,.3);border-radius:8px;padding:8px 14px;font-weight:600;font-size:13px;cursor:pointer;">Later</button>
    </div>`;
  document.body.appendChild(el);
}
window.applyAppUpdate=function(){
  if(_swRegistration&&_swRegistration.waiting){
    _swRegistration.waiting.postMessage({type:'SKIP_WAITING'});
  }
  const el=document.getElementById('updateBanner');
  if(el)el.remove();
};
// "Install App" prompt — Chrome/Edge/Android fire this event when the PWA
// criteria are met; we stash it and show our own button instead of waiting
// for the browser's own (easy to miss) install icon.
let _deferredInstallPrompt=null;
window.addEventListener('beforeinstallprompt',(e)=>{
  e.preventDefault();
  _deferredInstallPrompt=e;
  const btn=document.getElementById('installAppBtn');
  if(btn)btn.style.display='inline-flex';
});
window.installApp=async function(){
  if(!_deferredInstallPrompt)return;
  _deferredInstallPrompt.prompt();
  await _deferredInstallPrompt.userChoice;
  _deferredInstallPrompt=null;
  const btn=document.getElementById('installAppBtn');
  if(btn)btn.style.display='none';
};
window.addEventListener('appinstalled',()=>{
  const btn=document.getElementById('installAppBtn');
  if(btn)btn.style.display='none';
});

// ═══ VOICE COMMANDS (v1 — free, on-device keyword parsing, no AI backend) ═══
// This is a pattern-matcher, not true language understanding — it only
// recognizes a specific set of phrasings (shown to the user in the modal).
// A future version can swap parseVoiceCommand() for an LLM-based parser
// (via a Cloud Function, once on the Blaze plan) without changing anything
// else here — recognition, review UI, and execution all stay the same.
let _voiceRecognition=null,_voiceLang='ur-PK',_voiceParsed=null;
function openVoiceCommandModal(){
  _voiceParsed=null;
  openMod(`<div id="voiceModalWrap">${renderVoiceModalBody()}</div>`);
}
function renderVoiceModalBody(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){
    return `<div class="mh"><div class="mt">🎤 Voice Command</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
    <p style="font-size:13px;color:var(--muted);">Voice commands aren't supported in this browser. Try Chrome or Edge on Android/desktop.</p>`;
  }
  return `<div class="mh"><div class="mt">🎤 Voice Command</div><button class="btn bg bs" onclick="closeMod()">✕</button></div>
  <div style="display:flex;gap:6px;justify-content:center;margin-bottom:14px;">
    <button class="btn bs ${_voiceLang==='ur-PK'?'bp':'bo'}" onclick="_voiceLang='ur-PK';renderVoiceBody();">اردو / Roman Urdu</button>
    <button class="btn bs ${_voiceLang==='en-US'?'bp':'bo'}" onclick="_voiceLang='en-US';renderVoiceBody();">English</button>
  </div>
  <div style="text-align:center;padding:20px 0;">
    <button id="voiceMicBig" onclick="startVoiceListening()" style="width:80px;height:80px;border-radius:50%;background:var(--navy);color:var(--on-primary);border:none;font-size:32px;cursor:pointer;">🎤</button>
    <p id="voiceStatus" style="font-size:12px;color:var(--muted);margin-top:10px;">Tap the mic and speak a command</p>
  </div>
  <details style="margin-bottom:10px;">
    <summary style="font-size:12px;color:var(--ink);cursor:pointer;">📋 Example phrases that work</summary>
    <div style="font-size:12px;color:var(--muted);margin-top:8px;line-height:1.9;">
      <strong>Invoice/Quotation:</strong> "invoice for Maria Aziz sell 300 screws"<br>
      <strong>Roman Urdu:</strong> "bill banao Aziz ke liye 10 sooper biscuit bech diye"<br>
      <strong>Expense:</strong> "add 500 to mobile expense purchase of ufone card"<br>
      <strong>Payment:</strong> "add payment received 5000 from Hatim"<br>
      Add <strong>"and whatsapp it"</strong> / <strong>"aur whatsapp kar do"</strong> at the end to send it right after creating.
    </div>
  </details>
  <div id="voiceResult"></div>`;
}
function renderVoiceBody(){
  const el=document.getElementById('voiceModalWrap');
  if(el)el.innerHTML=renderVoiceModalBody();
}
function resetVoiceCommand(){
  _voiceParsed=null;
  renderVoiceBody();
}
function startVoiceListening(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR)return;
  if(_voiceRecognition){try{_voiceRecognition.stop();}catch{}}
  _voiceRecognition=new SR();
  _voiceRecognition.lang=_voiceLang;
  _voiceRecognition.interimResults=false;
  _voiceRecognition.maxAlternatives=1;
  const statusEl=document.getElementById('voiceStatus');
  const micEl=document.getElementById('voiceMicBig');
  if(micEl)micEl.style.background='var(--red)';
  if(statusEl)statusEl.textContent='🔴 Listening… speak now';
  _voiceRecognition.onresult=(e)=>{
    const transcript=e.results[0][0].transcript;
    if(statusEl)statusEl.textContent=`Heard: "${transcript}"`;
    if(micEl)micEl.style.background='var(--navy)';
    handleVoiceTranscript(transcript);
  };
  _voiceRecognition.onerror=(e)=>{
    if(micEl)micEl.style.background='var(--navy)';
    if(statusEl)statusEl.textContent=e.error==='no-speech'?'Didn\'t catch that — tap and try again.':'⚠️ Error: '+e.error;
  };
  _voiceRecognition.onend=()=>{ if(micEl)micEl.style.background='var(--navy)'; };
  try{_voiceRecognition.start();}catch(e){if(statusEl)statusEl.textContent='⚠️ Could not start microphone.';}
}
function handleVoiceTranscript(transcript){
  const parsed=parseVoiceCommand(transcript);
  _voiceParsed=parsed;
  const el=document.getElementById('voiceResult');
  if(!el)return;
  if(!parsed){
    el.innerHTML=`<div class="card" style="background:#FFF3CD;padding:12px;margin-top:10px;">
      <p style="font-size:13px;color:#856404;">🤔 Couldn't understand that as a command. Try one of the example phrases above, or tap the mic to try again.</p>
    </div>`;
    return;
  }
  el.innerHTML=renderVoiceReview(parsed);
}
// The parser — tries each command template in turn against the transcript.
// Deliberately narrow: matches specific phrasings rather than free-form
// language, since there's no AI backend (yet) to fall back on.
function parseVoiceCommand(text){
  let t=String(text||'').trim();
  const wantsWhatsapp=/whatsapp/i.test(t);
  t=t.replace(/\b(and|aur)?\s*whatsapp\s*(it|kar\s*do|karo|karein)?\b/i,'').trim();

  // 1) Invoice / Quotation: "<type> for <customer> sell <qty> <product>"
  let m=t.match(/(invoice|bill|bil|quotation|quote|kotation)\s+(?:banao\s+)?(?:for|ke\s*liye)\s+(.+?)\s+(?:sell|bech|becha|beche|di|de)\s+(?:diye|do)?\s*(\d+)\s+(.+)/i);
  if(m){
    const docType=/quot|kotation/i.test(m[1])?'Quotation':'Invoice';
    return{action:'document',docType,customer:cleanText(m[2]),qty:parseInt(m[3]),product:cleanText(m[4]),wantsWhatsapp};
  }
  // fallback order: "<type> for <customer> <qty> <product>" (no explicit sell/bech verb)
  m=t.match(/(invoice|bill|bil|quotation|quote|kotation)\s+(?:banao\s+)?(?:for|ke\s*liye)\s+(.+?)\s+(\d+)\s+(?:for\s+|of\s+|fr\s+)?(.+)/i);
  if(m){
    const docType=/quot|kotation/i.test(m[1])?'Quotation':'Invoice';
    return{action:'document',docType,customer:cleanText(m[2]),qty:parseInt(m[3]),product:cleanText(m[4]),wantsWhatsapp};
  }

  // 2) Expense: "add <amount> to <category> expense <description>"
  m=t.match(/add\s+(\d+)\s+(?:to|mein|ke)\s+(.+?)\s+expense\s*(.*)/i);
  if(m){
    return{action:'expense',amount:parseFloat(m[1]),category:cleanText(m[2]),description:cleanText(m[3])||cleanText(m[2]),wantsWhatsapp:false};
  }

  // 3) Payment: "add payment received/paid <amount> from/to <name>"
  m=t.match(/add\s+payment\s+(received|paid|aayi|mili|diya|dia)\s+(\d+)\s+(?:from|to|se|ko)\s+(.+)/i);
  if(m){
    const type=/paid|diya|dia/i.test(m[1])?'paid':'received';
    return{action:'payment',type,amount:parseFloat(m[2]),party:cleanText(m[3]),wantsWhatsapp:false};
  }

  return null;
}
function renderVoiceReview(p){
  const db=window.DB||STATE;
  if(p.action==='document'){
    const match=(db.products||[]).find(pr=>String(pr.name||'').toLowerCase().includes(p.product.toLowerCase())||p.product.toLowerCase().includes(String(pr.name||'').toLowerCase()));
    const rate=match?(+match.saleRate||0):0;
    const total=rate*p.qty;
    return `<div class="card" style="margin-top:10px;">
      <div class="ct">✅ Got it — review before saving</div>
      <p style="font-size:13px;line-height:1.8;">
        <strong>${esc(p.docType)}</strong> for <strong>${esc(p.customer)}</strong><br>
        Item: <strong>${p.qty} × ${esc(match?match.name:p.product)}</strong> ${!match?'<span style="color:var(--ink-red);">(no matching product — rate set to 0, edit after saving)</span>':''}<br>
        Rate: ${fmt(rate)} · Total: <strong>${fmt(total)}</strong>
        ${p.wantsWhatsapp?'<br>📤 Will be sent via WhatsApp after saving':''}
      </p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
        <button class="btn bg" onclick="resetVoiceCommand()">Try Again</button>
        <button class="btn bp" onclick="confirmVoiceCommand()">✅ Confirm & Save</button>
      </div>
    </div>`;
  }
  if(p.action==='expense'){
    return `<div class="card" style="margin-top:10px;">
      <div class="ct">✅ Got it — review before saving</div>
      <p style="font-size:13px;line-height:1.8;">
        <strong>Expense</strong> — ${fmt(p.amount)}<br>
        Category: <strong>${esc(p.category)}</strong><br>
        Description: ${esc(p.description)}
      </p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
        <button class="btn bg" onclick="resetVoiceCommand()">Try Again</button>
        <button class="btn bp" onclick="confirmVoiceCommand()">✅ Confirm & Save</button>
      </div>
    </div>`;
  }
  if(p.action==='payment'){
    return `<div class="card" style="margin-top:10px;">
      <div class="ct">✅ Got it — review before saving</div>
      <p style="font-size:13px;line-height:1.8;">
        <strong>Payment ${p.type==='received'?'Received':'Paid'}</strong> — ${fmt(p.amount)}<br>
        ${p.type==='received'?'From':'To'}: <strong>${esc(p.party)}</strong>
      </p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
        <button class="btn bg" onclick="resetVoiceCommand()">Try Again</button>
        <button class="btn bp" onclick="confirmVoiceCommand()">✅ Confirm & Save</button>
      </div>
    </div>`;
  }
  return '';
}
async function confirmVoiceCommand(){
  const p=_voiceParsed;
  if(!p)return;
  const db=window.DB||STATE;
  if(p.action==='document'){
    if(!requirePerm(p.docType==='Quotation'?'quotations':'invoices','write'))return;
    const match=(db.products||[]).find(pr=>String(pr.name||'').toLowerCase().includes(p.product.toLowerCase())||p.product.toLowerCase().includes(String(pr.name||'').toLowerCase()));
    const rate=match?(+match.saleRate||0):0;
    const items=[{description:match?match.name:p.product,unit:match?match.unit:'',qty:p.qty,rate}];
    const{subtotal,discountAmt,taxAmt,total}=calcDoc(items,0,0);
    const prefix=p.docType==='Quotation'?'QT':'INV';
    const number=genDocNum(prefix);
    const uid=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID().replace(/-/g,'').slice(0,8).toUpperCase():Math.random().toString(36).slice(2,10).toUpperCase();
    const doc2={id:`${prefix}-${uid}`,number,type:p.docType,date:today(),status:p.docType==='Quotation'?'Draft':'Unpaid',
      taxRate:0,discount:0,notes:'',customerName:p.customer,customerAddress:'',customerPhone:'',customerNTN:'',
      items,subtotal,discountAmt,taxAmt,total,updatedAt:new Date().toISOString()};
    const key=p.docType==='Quotation'?'quotations':'invoices';
    await reserveNumberFor(prefix,doc2);
    const saved=await window.FSAVE(key,doc2);
    if(!saved){closeMod();return;}
    addAudit('CREATE',key,doc2.number,`Voice command: ${fmt(total)}`);
    toast(`✅ ${p.docType} ${doc2.number} created!`);
    if(p.wantsWhatsapp)shareOnWhatsApp(doc2,p.docType);
    closeMod();go(key);
  }else if(p.action==='expense'){
    if(!requirePerm('expenses','write'))return;
    const rec={id:genId('EXP'),date:today(),category:p.category,description:p.description,paidTo:'',amount:p.amount,method:'Cash',notes:'Added via voice command',updatedAt:new Date().toISOString()};
    const saved=await window.FSAVE('expenses',rec);
    if(saved){addAudit('CREATE','expenses',p.category,fmt(p.amount));toast('✅ Expense added!');}
    closeMod();go('expenses');
  }else if(p.action==='payment'){
    if(!requirePerm('payments','write'))return;
    const rec={id:genId('PMT'),type:p.type,date:today(),amount:p.amount,partyName:p.party,invoiceRef:'',docType:'',docId:'',method:'Cash',notes:'Added via voice command',updatedAt:new Date().toISOString()};
    const saved=await window.FSAVE('payments',rec);
    if(saved){addAudit('CREATE','payments',p.party,fmt(p.amount));toast('✅ Payment recorded!');}
    closeMod();go('payments');
  }
}
