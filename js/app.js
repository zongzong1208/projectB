import {
  CATEGORY_COLORS, calculateTrack, dateStartTaipei, displayKm, expenseMetrics, haversineMeters,
  formatDateTime, inBounds, inputDateValue, pad2, parseTaipeiDate, periodBounds,
  safeText, suggestedCategory, taipeiParts, toTaipeiInput, validateExpense, money as formatMoney,
} from "./domain.js?v=20261215v";
import { mockService } from "./mock-service.js?v=20261216a";
import {
  getCurrentPosition, googleMapsSearchUrl, loadLeaflet, searchPlaces, watchCurrentPosition,
} from "./maps-service.js?v=20261216a";

const root = document.querySelector("#app");
const toastRegion = document.querySelector("#toast-region");
const state = {
  user: null, users: [], data: null, view: "dashboard", mapTab: "places", period: "month", customStart: "", customEnd: "",
  expenseFilters: { query: "", categoryId: "", start: "", end: "" }, movementFilters: { type: "all", start: "", end: "" },
  modal: null, draft: null, placeResults: [], googleMapKeyword: "", googlePlaceAppliedQuery: "", googleMapSource: "item", googleMapPreviewTimer: null, accountMenu: false, savingExpense: false,
  currentLocation: null, selectedRouteId: null, selectedPlaceId: null, leafletMaps: [],
  activeTrack: null, trackSummary: null, toastTimer: null,
  trackingWatchId: null, lastTrackRenderAt: 0,
  firebaseAuth: null, firebaseUser: null, authSyncUid: null, authSyncPromise: null,
  dataService: mockService, lastSavedData: null, authReady: false, pendingGoogleSignIn: false,
  loadingCloudData: false, cloudLoadError: "",
};

const esc = safeText;
const initials = (name) => (name || "生活").trim().slice(-1);
const brandMark = `<span class="brand-mark" aria-hidden="true"><svg class="brand-piggy" viewBox="0 0 48 48" fill="none"><path d="M15 15.5 12.5 9l9 3.3a15.2 15.2 0 0 1 7-.3l6-5 2.2 8.5a14.5 14.5 0 0 1 4.8 10.7c0 8-6.4 14.5-14.4 14.5h-6.4A14.4 14.4 0 0 1 6.3 26.3c0-4.5 2-8.4 5.2-11l3.5.2Z" fill="#fff"/><path d="M7.8 18.2c-3.3-.4-4.3-2.6-3.3-4.5.7-1.4 2.4-1.8 3.7-.9 1.1.8 1.1 2.2.1 3" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M20 12.5 21.5 9l5 3M18.4 39v3.5h5V39m9 0v3.5h5V36" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M21.5 18h7" stroke="#477a62" stroke-width="2.4" stroke-linecap="round"/><circle cx="33" cy="21" r="1.5" fill="#477a62"/><path d="M40.4 23.3h3.2a2.7 2.7 0 0 1 0 5.4h-4.3" stroke="#477a62" stroke-width="2.1" stroke-linecap="round"/><circle cx="41.8" cy="25.3" r=".7" fill="#477a62"/><circle cx="41.8" cy="27" r=".7" fill="#477a62"/></svg></span>`;
const categoryFor = (id) => state.data.categories.find((category) => category.id === id);
const categoryColor = (category) => CATEGORY_COLORS[category?.name] || ["#739b77", "#c18066", "#7c8fb3", "#ad914d", "#9c7fb4"][Math.abs((category?.id || "x").split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % 5];
const ICON_PATHS = {
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  circleDollarSign: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-5.5a2.5 2.5 0 0 0 0 5H13a2.5 2.5 0 0 1 0 5H8"/><path d="M12 6v2m0 8v2"/>',
  utensils: '<path d="M3 2v7a4 4 0 0 0 4 4v9"/><path d="M7 2v20"/><path d="M11 2v7a4 4 0 0 1-4 4"/><path d="M19 2v20"/><path d="M15 2v7a4 4 0 0 0 4 4"/>',
  trainFront: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M4 11h16"/><path d="M8 3v4m8-4v4"/><path d="m8 21-2 2m10-2 2 2"/><path d="M8 15h.01M16 15h.01"/>',
  shoppingBag: '<path d="M6 7h12l1 14H5L6 7Z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/>',
  house: '<path d="m3 10 9-7 9 7"/><path d="M5 9v12h14V9"/><path d="M9 21v-7h6v7"/>',
  ticket: '<path d="M2 9a3 3 0 0 0 0 6v4h20v-4a3 3 0 0 1 0-6V5H2v4Z"/><path d="M13 5v2m0 4v2m0 4v2"/>',
  heartPulse: '<path d="M20.8 8.7c0 5.3-8.8 11.3-8.8 11.3S3.2 14 3.2 8.7A4.7 4.7 0 0 1 12 6.5a4.7 4.7 0 0 1 8.8 2.2Z"/><path d="M3.5 12h4l2-3 3 6 2-3h6"/>',
  bookOpen: '<path d="M12 7v14"/><path d="M3 18V5a2 2 0 0 1 2-2h3a4 4 0 0 1 4 4 4 4 0 0 1 4-4h3a2 2 0 0 1 2 2v13"/><path d="M3 18h5a4 4 0 0 1 4 3 4 4 0 0 1 4-3h5"/>',
  sparkles: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z"/>',
  coffee: '<path d="M10 2v2m4-2v2"/><path d="M4 7h16l-1 10a4 4 0 0 1-4 3h-6a4 4 0 0 1-4-3L4 7Z"/><path d="M19 10h1a2 2 0 1 1 0 4h-2"/>',
  car: '<path d="m5 11 1.5-5h11L19 11"/><path d="M3 11h18v8H3z"/><path d="M5 19v2m14-2v2M6 15h.01M18 15h.01"/><path d="m5 11-2 2v4m16-6 2 2v4"/>',
  luggage: '<rect x="4" y="7" width="16" height="14" rx="2"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/><path d="M8 7v14m8-14v14"/>',
  shirt: '<path d="m16 4 5 3-3 5-3-2v12H9V10l-3 2-3-5 5-3a4 4 0 0 0 8 0Z"/>',
  clapperboard: '<path d="M4 4h16v16H4z"/><path d="m4 9 16-5M4 14l16-5"/><path d="m8 4 3 5m4-6 3 5"/>',
  pill: '<path d="m10.5 20.5 10-10a5.7 5.7 0 0 0-8-8l-10 10a5.7 5.7 0 0 0 8 8Z"/><path d="m8.5 8.5 7 7"/>',
  paw: '<path d="M11.5 14c-2.2 0-3.7 1.7-4.7 3.2-1 1.5-.8 3.8 1.3 3.8 1.7 0 2.4-1 3.4-1s1.8 1 3.4 1c2.1 0 2.3-2.3 1.3-3.8-1-1.5-2.5-3.2-4.7-3.2Z"/><ellipse cx="5.5" cy="9.5" rx="2" ry="2.8"/><ellipse cx="10" cy="5.5" rx="2" ry="2.8"/><ellipse cx="16" cy="5.5" rx="2" ry="2.8"/><ellipse cx="20.5" cy="9.5" rx="2" ry="2.8"/>',
  layout: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>',
  receipt: '<path d="M4 3v18l2-1.5L8 21l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5V3l-2 1.5L16 3l-2 1.5L12 3l-2 1.5L8 3 6 4.5 4 3Z"/><path d="M8 9h8m-8 4h8"/>',
  mapPin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 6-7"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8a4 4 0 0 0 0-8h-2a4 4 0 0 1 0-8h3"/><path d="m15 7 3-4 3 4"/>',
  receiptText: '<path d="M4 3v18l2-1.5L8 21l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5V3l-2 1.5L16 3l-2 1.5L12 3l-2 1.5L8 3 6 4.5 4 3Z"/><path d="M8 9h8m-8 4h5"/>',
};
function lucideIcon(name, className = "", duotone = false) {
  const highlight = duotone ? '<circle class="duotone-highlight" cx="12" cy="12" r="8.4" fill="currentColor" fill-opacity=".14" stroke="none"/>' : "";
  return `<svg class="lucide-icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${highlight}${ICON_PATHS[name] || ICON_PATHS.sparkles}</svg>`;
}
const CATEGORY_ICONS = { 餐飲: "🍜", 交通: "🚇", 購物: "🛍️", 生活: "🏠", 娛樂: "🎟️", 醫療: "🩺", 教育: "📚", 其他: "✨" };
const CUSTOM_CATEGORY_ICONS = { 餐: "🍜", 食: "🍜", 咖啡: "☕", 車: "🚗", 旅行: "🧳", 衣: "👕", 家: "🏠", 電影: "🎬", 健康: "💊", 寵物: "🐾" };
const categoryIcon = (category) => CATEGORY_ICONS[category?.name]
  || Object.entries(CUSTOM_CATEGORY_ICONS).find(([keyword]) => category?.name?.includes(keyword))?.[1]
  || "✳️";
const money = (amount, className = "") => {
  const formatted = formatMoney(amount).replace(/^NT\$\s*/, "");
  return `<span class="money-value-wrap ${className}" aria-label="新台幣 ${esc(formatted)} 元"><span class="money-currency">NT$</span><span class="money-amount">${esc(formatted)}</span></span>`;
};
const activeCategories = () => state.data.categories.filter((category) => category.isActive);
const currentBounds = () => periodBounds(state.period, state.customStart, state.customEnd);
const expensesInPeriod = (bounds = currentBounds()) => state.data.expenses.filter((expense) => inBounds(expense.occurredAt, bounds));
const sessionsInPeriod = (bounds = currentBounds()) => state.data.movementSessions.filter((session) => inBounds(session.startedAt, bounds));
function averageDailySpend(total, bounds, now = new Date()) {
  if (!bounds.valid) return 0;
  const today = inputDateValue(now);
  const elapsedBounds = periodBounds("custom", today, today, now);
  const elapsedEnd = Math.min(bounds.end.getTime(), elapsedBounds.end.getTime());
  const elapsedDays = Math.max(1, Math.ceil((elapsedEnd - bounds.start.getTime()) / 86400000));
  return Math.round(total / elapsedDays);
}
const newestExpenseFirst = (a, b) => {
  const dateOrder = inputDateValue(new Date(b.occurredAt)).localeCompare(inputDateValue(new Date(a.occurredAt)));
  if (dateOrder) return dateOrder;
  return new Date(b.createdAt || b.occurredAt).getTime() - new Date(a.createdAt || a.occurredAt).getTime();
};
const monthlyBudgetKey = () => `life-ledger-monthly-budget-v1:${state.user?.uid || "local"}`;
function currentMonthlyBudget() {
  try {
    const budget = Number(localStorage.getItem(monthlyBudgetKey()));
    return Number.isSafeInteger(budget) && budget > 0 ? budget : 5000;
  } catch { return 5000; }
}
const isCustomInvalid = () => state.period === "custom" && (!state.customStart || !state.customEnd || state.customStart > state.customEnd);

function toast(message, type = "success") {
  toastRegion.innerHTML = `<div class="toast toast-${type}" role="status"><span class="toast-mark">${type === "error" ? "!" : "✓"}</span>${esc(message)}</div>`;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { toastRegion.innerHTML = ""; }, 3400);
}

function button(label, action, extra = "", type = "button") {
  return `<button type="${type}" class="${extra}" data-action="${action}">${label}</button>`;
}

function periodControl(id = "period") {
  return `<div class="period-control" aria-label="選擇分析期間">
    <div class="segmented" role="group" aria-label="分析期間">
      <button type="button" class="segment ${state.period === "week" ? "selected" : ""}" data-action="period" data-period="week">本週</button>
      <button type="button" class="segment ${state.period === "month" ? "selected" : ""}" data-action="period" data-period="month">本月</button>
      <button type="button" class="segment ${state.period === "custom" ? "selected" : ""}" data-action="period" data-period="custom">自訂</button>
    </div>
    ${state.period === "custom" ? `<div class="date-range ${isCustomInvalid() ? "range-error" : ""}">
      <label class="visually-hidden" for="${id}-start">開始日期</label><input id="${id}-start" type="date" value="${esc(state.customStart)}" data-filter="customStart" aria-label="開始日期">
      <span aria-hidden="true">至</span>
      <label class="visually-hidden" for="${id}-end">結束日期</label><input id="${id}-end" type="date" value="${esc(state.customEnd)}" data-filter="customEnd" aria-label="結束日期">
      ${isCustomInvalid() ? `<span class="field-error" role="alert">${state.customStart && state.customEnd ? "起日不得晚於迄日。" : "請選擇起日與迄日。"}</span>` : ""}
    </div>` : ""}
  </div>`;
}

function loginView() {
  return `<main class="login-page">
    <section class="login-card">
      <div class="login-art"><img class="login-photo" src="./images/login-taipei-dusk.jpg" alt=""><div class="login-brand" aria-hidden="true">${brandMark}<span>生活帳本</span></div></div>
      <div class="login-copy"><h1>生活帳本</h1><p>記錄消費、整理分類，回顧支出與移動。</p>
        <div class="login-benefits"><span><i aria-hidden="true"></i>支出與地點一併整理</span><span><i aria-hidden="true"></i>週・月・自訂分析</span><span><i aria-hidden="true"></i>移動路線與里程回顧</span></div>
        <button class="google-button" data-action="googleLogin"><span class="google-g">G</span><span>使用 Google 帳號登入</span><span class="button-arrow">↗</span></button>
        <hr class="login-divider">
        <p class="privacy-note"><span>⌑</span> Google 身分由 Firebase Authentication 驗證；帳本資料目前保存在此瀏覽器。</p>
        <button class="login-more" data-action="openDemoAccounts">或先使用示範帳號體驗</button>
      </div>
    </section>
    ${state.modal?.type === "accountPicker" ? accountPicker() : ""}
  </main>`;
}

function authStatusView() {
  const loading = state.loadingCloudData;
  const message = state.cloudLoadError || "帳本資料尚未載入，請重試。";
  return `<main class="login-page">
    <section class="login-card auth-status-card">
      <div class="login-art auth-status-art"><div class="login-brand">${brandMark}<span>生活帳本</span></div><span class="art-label label-one">帳本資料</span></div>
      <div class="login-copy">
        <span class="eyebrow">帳戶狀態</span>
        <h1>${loading ? "正在開啟你的帳本" : "帳本尚未載入"}</h1>
        <p>${loading ? `Google 帳戶已驗證，正在載入 ${esc(state.user?.name || "你的")} 的雲端資料。` : `Google 帳戶 ${esc(state.user?.email || "")} 已驗證，但雲端帳本資料尚未載入。`}</p>
        ${loading
          ? `<div class="auth-loading" role="status"><span class="auth-spinner" aria-hidden="true"></span><span>正在連線至 Firebase Firestore…</span></div>`
          : `<div class="auth-load-error" role="alert">${esc(message)}</div>${button("重試載入帳本", "retryCloudData", "google-button")}`}
        ${button("登出並返回登入", "signOut", "login-more")}
      </div>
    </section>
  </main>`;
}

function accountPicker() {
  return `<div class="modal-backdrop" data-action="closeModal"><section class="modal account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title" data-stop-click>
    <div class="modal-heading"><div><h2 id="account-title">選擇示範帳號</h2></div>${button("×", "closeModal", "icon-button")}</div>
    <p class="muted">兩組帳號各自保存獨立的模擬資料，可用來確認資料隔離流程。</p>
    <div class="account-list">${state.users.map((user) => `<button class="account-choice" data-action="chooseAccount" data-uid="${esc(user.uid)}"><span class="avatar avatar-large">${esc(user.initials)}</span><span><strong>${esc(user.name)}</strong><small>${esc(user.email)}</small></span><span class="choice-arrow">›</span></button>`).join("")}</div>
    <div class="mock-caption"><span class="status-dot"></span> 不會連接 Google 帳號</div>
  </section></div>`;
}

const NAV = [
  ["dashboard", "總覽", "⌂"], ["expenses", "消費紀錄", "▤"], ["map", "消費地圖", "⌖"],
  ["analytics", "支出分析", "◔"],
];
function navMarkup(views = NAV.map(([view]) => view)) {
  return views.map((selectedView) => NAV.find(([view]) => view === selectedView)).filter(Boolean).map(([view, title, icon]) => `<button class="nav-item ${state.view === view ? "active" : ""}" data-action="navigate" data-view="${view}" aria-current="${state.view === view ? "page" : "false"}"><span class="nav-icon" aria-hidden="true">${icon}</span><span>${title}</span></button>`).join("");
}
function header() {
  return `<header class="topbar"><button class="mobile-brand" data-action="navigate" data-view="dashboard">${brandMark}<span>生活帳本</span></button><div class="topbar-crumb"><span>個人空間</span><span class="crumb-dot">/</span><strong>${NAV.find(([view]) => view === state.view)?.[1] || "設定"}</strong></div><div class="topbar-right"><span class="demo-badge"><i></i> ${state.user?.authProvider === "google" ? "本機資料" : "模擬資料"}</span><button class="avatar account-trigger" data-action="accountMenu" aria-label="開啟帳號選單" aria-expanded="${state.accountMenu}">${esc(initials(state.user?.name))}</button>${state.accountMenu ? `<div class="account-menu"><div class="account-menu-profile"><span class="avatar">${esc(initials(state.user?.name))}</span><span><strong>${esc(state.user?.name)}</strong><small>${esc(state.user?.email)}</small></span></div><button data-action="navigate" data-view="settings">設定與分類管理</button><button data-action="signOut">登出</button></div>` : ""}</div></header>`;
}

function appShell() {
  if (state.view === "movement") { state.view = "map"; state.mapTab = "movement"; }
  return `<div class="app-layout">
    <aside class="sidebar"><button class="sidebar-brand" data-action="navigate" data-view="dashboard">${brandMark}<span><strong>生活帳本</strong><small>LIFE LEDGER</small></span></button>
      <div class="nav-label">導覽</div><nav class="side-nav" aria-label="主要導覽">${navMarkup()}</nav>
      <button class="sidebar-new" data-action="newExpense"><span>＋</span><span>新增一筆支出</span><kbd>N</kbd></button>
      <div class="sidebar-bottom"><button class="profile-mini" data-action="accountMenu"><span class="avatar">${esc(initials(state.user?.name))}</span><span><strong>${esc(state.user?.name)}</strong><small>個人帳本</small></span><span class="profile-more">···</span></button></div>
    </aside>
    <div class="workspace">${header()}<main class="main-content" id="main-content">${pageView()}</main></div>
    <nav class="mobile-nav" aria-label="主要導覽">${navMarkup(["dashboard", "expenses"])}<button class="mobile-add" data-action="newExpense" aria-label="新增消費紀錄">＋</button>${navMarkup(["analytics", "map"])}</nav>
    ${state.modal ? modalView() : ""}
  </div>`;
}

function pageView() {
  if (state.view === "dashboard") return dashboardView();
  if (state.view === "expenses") return expensesView();
  if (state.view === "map") return mapView();
  if (state.view === "analytics") return analyticsView();
  return settingsView();
}

function heading(eyebrow, title, description, right = "") {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>${right ? `<div class="heading-actions">${right}</div>` : ""}</div>`;
}
function categoryPill(category) {
  const color = categoryColor(category);
  return `<span class="category-pill" style="--category-color:${color}"><i></i>${esc(category?.name || "已封存分類")}</span>`;
}
function emptyState(icon, title, body, actionLabel = "", action = "") {
  return `<div class="empty-state"><span class="empty-icon">${icon}</span><h3>${title}</h3><p>${body}</p>${actionLabel ? button(actionLabel, action, "button button-primary") : ""}</div>`;
}

function dashboardView() {
  const now = new Date();
  const bounds = periodBounds(state.period, state.customStart, state.customEnd, now);
  const records = expensesInPeriod(bounds).sort(newestExpenseFirst);
  const metrics = expenseMetrics(records, state.data.categories);
  const averageDaily = averageDailySpend(metrics.total, bounds, now);
  const budget = currentMonthlyBudget();
  const monthBounds = periodBounds("month", "", "", new Date());
  const monthSpent = state.data.expenses.filter((expense) => inBounds(expense.occurredAt, monthBounds))
    .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const budgetRemaining = budget - monthSpent;
  const budgetPercent = budget ? monthSpent / budget * 100 : 0;
  const budgetStatus = budgetPercent > 100 ? "over" : budgetPercent > 80 ? "warning" : "";
  const budgetFill = Math.min(100, Math.max(0, budgetPercent));
  const sessions = sessionsInPeriod(bounds).filter((session) => session.status === "completed");
  const distanceMeters = sessions.reduce((sum, session) => {
    const track = calculateTrack(session.points);
    return sum + (track.distanceAvailable ? track.distanceMeters : 0);
  }, 0);
  const topCategories = metrics.categoryTotals.slice(0, 4);
  const latest = records.slice(0, 4);
  const greeting = taipeiParts().hour < 12 ? "早安" : taipeiParts().hour < 18 ? "午安" : "晚安";
  const displayName = state.user.name.split(" ")[0];
  return `<section class="dashboard-page">
    <div class="welcome-row"><div><span class="dashboard-date">${esc(formatDateTime(new Date().toISOString(), false))}</span><h1>${greeting}，${esc(displayName)}<span class="greeting-period">。</span></h1><p>趕快來記帳吧(｡◕﹃◕｡)</p></div></div>
    <div class="dashboard-toolbar">${periodControl("dash-period")}<span class="period-caption">${esc(bounds.valid ? bounds.label : "請設定日期區間")}</span></div>
    ${state.period === "custom" && !bounds.valid ? `<div class="inline-alert" role="alert">請選擇有效的起訖日期；起日須早於或等於迄日。</div>` : ""}
    <div class="overview-grid">
      <button type="button" class="hero-spend-card dashboard-kpi-card" data-action="navigate" data-view="expenses" aria-label="查看消費紀錄，期間總支出 ${metrics.total} 元">
        <span class="hero-card-top"><span>期間總支出</span></span>
        <span class="hero-amount">${money(metrics.total, "money-prominent")}</span>
        <span class="hero-card-bottom"><span>${metrics.count} 筆消費紀錄</span><span class="hero-period">${esc(bounds.valid ? bounds.label : "—")}</span><span class="card-indicator">${lucideIcon("arrowRight")}</span></span>
        <span class="hero-orbit orbit-one"></span><span class="hero-orbit orbit-two"></span>
      </button>
      <button type="button" class="stat-card dashboard-kpi-card" data-action="navigate" data-view="analytics" aria-label="查看支出分析，平均每日支出 ${averageDaily} 元">
        <span class="stat-label"><span class="stat-icon icon-coral">${lucideIcon("circleDollarSign")}</span>平均每日支出</span>
        <strong>${money(averageDaily)}</strong><small>每日平均花費基準</small>
        <span class="stat-foot"><span>查看支出分析</span><span class="card-indicator">${lucideIcon("arrowRight")}</span></span>
      </button>
      <button type="button" class="stat-card dashboard-kpi-card movement-stat" data-action="navigate" data-view="map" data-map-tab="movement" aria-label="查看移動紀錄，共 ${sessions.length} 次">
        <span class="stat-label"><span class="stat-icon icon-blue">⌁</span>移動里程</span>
        <strong>${displayKm(distanceMeters)}<em> km</em></strong><small>${sessions.length} 次已完成移動</small>
        <span class="stat-foot"><span>查看移動路線</span><span class="card-indicator">${lucideIcon("arrowRight")}</span></span>
      </button>
    </div>
    <div class="dashboard-columns">
      <section class="panel category-overview"><div class="panel-heading"><h2>分類概況</h2><button class="quiet-link" data-action="navigate" data-view="analytics">查看分析　→</button></div>
        ${topCategories.length ? `<div class="category-overview-list">${topCategories.map((category) => `<div class="category-overview-row"><span class="category-symbol" style="--category-color:${categoryColor(category)}" aria-hidden="true">${categoryIcon(category)}</span><span class="category-overview-name">${esc(category.name)}<small>${category.count} 筆</small></span><span class="category-overview-value">${money(category.amount)}<small>${Math.round(category.percent)}%</small></span></div><div class="progress-track"><span style="width:${category.percent}%;--category-color:${categoryColor(category)}"></span></div>`).join("")}</div>` : emptyState("◔", "還沒有消費資料", "新增一筆消費後，分類概況會在這裡更新。", "新增消費", "newExpense")}
      </section>
      <section class="panel recent-panel"><div class="panel-heading"><h2>最近消費</h2><button class="quiet-link" data-action="navigate" data-view="expenses">全部紀錄　→</button></div>
        ${latest.length ? `<div class="recent-list">${latest.map((expense) => expenseRow(expense, true)).join("")}</div>` : emptyState("▤", "還沒有消費紀錄", "你的第一筆日常支出會出現在這裡。", "記下第一筆", "newExpense")}
      </section>
    </div>
    <section class="budget-card panel" aria-label="本月預算進度"><div class="budget-card-top"><span class="budget-card-label">本月預算剩餘</span><button type="button" class="budget-amount" data-action="editBudget" aria-label="點擊修改每月預算，目前剩餘 ${budgetRemaining} 元，總預算 ${budget} 元">${money(budgetRemaining)}<span class="budget-divider">/</span>${formatMoney(budget).replace("NT$ ", "")}</button></div><div class="budget-track ${budgetStatus}" role="progressbar" aria-label="本月預算使用進度" aria-valuemin="0" aria-valuemax="${budget}" aria-valuenow="${Math.min(budget, monthSpent)}"><span style="width:${budgetFill}%"></span></div></section>
  </section>`;
}

function expenseRow(expense, compact = false) {
  const category = categoryFor(expense.categoryId);
  const title = expense.merchantName || category?.name || "未命名消費";
  const date = formatDateTime(expense.occurredAt, false);
  return `<article class="expense-row ${compact ? "compact-row" : ""}">
    <span class="expense-avatar" style="--category-color:${categoryColor(category)}" aria-hidden="true">${categoryIcon(category)}</span>
    <div class="expense-row-main"><strong>${esc(title)}</strong><div class="expense-meta">${categoryPill(category)}<span class="expense-date">${date}</span>${expense.location ? `<span class="location-mark">⌖ ${esc(expense.location.label || "已確認地點")}</span>` : ""}</div>${expense.note && !compact ? `<p class="expense-note">${esc(expense.note)}</p>` : ""}</div>
    <div class="expense-row-end"><strong>${money(expense.amount)}</strong><div class="row-actions"><button aria-label="編輯 ${esc(title)}" data-action="editExpense" data-id="${esc(expense.id)}">編輯</button><button aria-label="刪除 ${esc(title)}" data-action="askDeleteExpense" data-id="${esc(expense.id)}">刪除</button></div></div>
  </article>`;
}

function expensesView() {
  let records = [...state.data.expenses].sort(newestExpenseFirst);
  const f = state.expenseFilters;
  if (f.query) records = records.filter((expense) => (expense.merchantName || "").toLowerCase().includes(f.query.toLowerCase()));
  if (f.categoryId) records = records.filter((expense) => expense.categoryId === f.categoryId);
  if (f.start) records = records.filter((expense) => new Date(expense.occurredAt) >= dateStartTaipei(f.start));
  if (f.end) { const next = new Date(`${f.end}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1); records = records.filter((expense) => new Date(expense.occurredAt) < new Date(next.getTime() - 8 * 3600000)); }
  const right = `<button class="button button-primary" data-action="newExpense"><span class="button-plus">＋</span> 新增消費</button>`;
  return `<section>${heading("YOUR SPENDING", "消費紀錄", "依日期、分類或項目名稱篩選消費紀錄。", right)}
    <div class="filter-panel"><label class="search-control"><span>⌕</span><input type="search" placeholder="搜尋項目名稱" value="${esc(f.query)}" data-filter="expenseQuery" aria-label="搜尋項目名稱"><kbd>⌘ K</kbd></label>
      <label class="filter-select"><span>分類</span><select data-filter="expenseCategory"><option value="">所有分類</option>${state.data.categories.map((category) => `<option value="${esc(category.id)}" ${f.categoryId === category.id ? "selected" : ""}>${esc(category.name)}${category.isActive ? "" : "（已封存）"}</option>`).join("")}</select></label>
      <label class="filter-date"><span>從</span><input type="date" data-filter="expenseStart" value="${esc(f.start)}" aria-label="開始日期"></label><span class="filter-separator">—</span><label class="filter-date"><span>至</span><input type="date" data-filter="expenseEnd" value="${esc(f.end)}" aria-label="結束日期"></label>
      ${f.query || f.categoryId || f.start || f.end ? button("清除篩選", "clearExpenseFilters", "text-link clear-filters") : ""}
    </div>
    <div class="record-summary"><span><strong>${records.length}</strong> 筆紀錄</span><span>依消費日期排序，同日依建立時間排列</span></div>
    <section class="record-list panel">${records.length ? records.map((expense) => expenseRow(expense)).join("") : emptyState("▤", "找不到符合條件的紀錄", "調整日期、分類或項目名稱篩選，也可以新增一筆消費。", "新增消費", "newExpense")}</section>
  </section>`;
}

const hasCoordinates = (location) => Number.isFinite(location?.lat) && location.lat >= -90 && location.lat <= 90
  && Number.isFinite(location?.lng) && location.lng >= -180 && location.lng <= 180;

function leafletMapCanvas(kind, id, label) {
  return `<div class="leaflet-map-shell"><div class="leaflet-map" id="${id}" data-leaflet-map="${kind}" role="application" aria-label="${esc(label)}"></div><div class="map-service-note" data-maps-status>正在載入 OpenStreetMap⋯</div></div>`;
}

function mapView() {
  const placesSelected = state.mapTab === "places";
  return `<section>${heading("PLACES & MEMORIES", "消費地圖", "依地點整理消費，或查看已記錄的移動路徑。")}
    <div class="map-view-tabs" role="tablist" aria-label="消費地圖內容">
      <button type="button" class="map-view-tab ${placesSelected ? "selected" : ""}" role="tab" aria-selected="${placesSelected}" aria-controls="map-view-panel" data-action="mapTab" data-tab="places">消費地點</button>
      <button type="button" class="map-view-tab ${!placesSelected ? "selected" : ""}" role="tab" aria-selected="${!placesSelected}" aria-controls="map-view-panel" data-action="mapTab" data-tab="movement">移動路徑${state.activeTrack ? `<i class="map-tab-live" aria-label="記錄中"></i>` : ""}</button>
    </div>
    ${placesSelected ? mapPlacesView() : movementView()}
  </section>`;
}

function mapPlacesView() {
  const bounds = currentBounds();
  const records = bounds.valid ? expensesInPeriod(bounds).filter((expense) => expensePlaceName(expense)) : [];
  const grouped = new Map();
  records.forEach((expense) => {
    const merchantName = expensePlaceName(expense);
    const key = merchantName.normalize("NFKC").toLocaleLowerCase("zh-TW");
    if (!grouped.has(key)) grouped.set(key, { id: `place-${key}`, merchantName, location: expense.location || { label: merchantName, merchantName }, count: 0, total: 0, items: [] });
    const group = grouped.get(key); group.count += 1; group.total += expense.amount; group.items.push(expense);
  });
  const places = [...grouped.values()].map((place) => ({ ...place, items: place.items.sort(newestExpenseFirst) }));
  const selected = places.find((place) => place.id === state.selectedPlaceId) || places[0] || null;
  if (selected) state.selectedPlaceId = selected.id;
  const total = records.reduce((sum, expense) => sum + expense.amount, 0);
  return `<div class="map-places-view" id="map-view-panel" role="tabpanel" aria-label="消費地點">
    <div class="map-toolbar">${periodControl("map-period")}<span class="period-caption">${esc(bounds.valid ? bounds.label : "日期區間無效")}</span></div>
    <div class="map-summary-strip"><div><span class="summary-pin">⌖</span><span><strong>${places.length}</strong> 個地點</span></div><div><span class="summary-spend">${money(total)}</span><small>期間地點消費</small></div><div><strong>${records.length}</strong><small>筆已確認地點消費</small></div></div>
    <div class="map-content-grid"><section class="place-list-panel panel"><div class="panel-heading"><div><h2>消費地點</h2><p>共 ${places.length} 個地點</p></div></div>${places.length ? `<div class="saved-place-list" role="list" aria-label="消費地點清單">${places.map((place) => `<button type="button" class="saved-place-option ${selected?.id === place.id ? "selected" : ""}" data-action="selectMapPlace" data-id="${esc(place.id)}" aria-pressed="${selected?.id === place.id}"><span class="place-detail-icon" aria-hidden="true">⌖</span><span class="saved-place-name"><strong>${esc(place.merchantName)}</strong><small>${place.count} 次消費</small></span><span class="saved-place-total">${money(place.total)}</span></button>`).join("")}</div>` : emptyState("⌖", "還沒有消費地點", "填寫消費地點名稱後，紀錄就會出現在這裡。", "新增消費", "newExpense")}</section>
      <aside class="place-detail panel">${selected ? `<div class="place-detail-head"><span class="place-detail-icon">⌖</span><span class="eyebrow">地點資訊</span></div><h2>${esc(selected.merchantName)}</h2><div class="place-detail-google-map"><iframe title="${esc(selected.merchantName)} Google 地圖預覽" src="${esc(googleMapsEmbedUrl(selected.merchantName))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div><a class="button button-outline external-map-link" href="${esc(googleMapsSearchUrl(selected.location, selected.merchantName))}" target="_blank" rel="noopener noreferrer">在 Google 地圖開啟 ↗</a><div class="place-total">${money(selected.total)}<small>${selected.count} 次消費</small></div><h3 class="place-expenses-heading">消費明細</h3><div class="place-expenses">${selected.items.map((expense) => `<div class="place-expense-row"><span><strong>${esc(expense.merchantName || categoryFor(expense.categoryId)?.name || "消費")}</strong><small>${formatDateTime(expense.occurredAt, false)}</small></span><strong>${money(expense.amount)}</strong></div>`).join("")}</div>` : `<div class="place-detail-empty">${emptyState("⌖", "選取消費地點", "選擇左側清單，即可查看 Google 地圖預覽與消費明細。")}</div>`}</aside>
    </div>
    ${state.period === "custom" && !bounds.valid ? `<div class="inline-alert" role="alert">起日不得晚於迄日，請調整日期後再查看地圖。</div>` : ""}
  </div>`;
}

function expensePlaceName(expense) {
  return String(expense.location?.merchantName || expense.location?.label || expense.locationName || "").trim();
}

function analyticsView() {
  const now = new Date();
  const bounds = periodBounds(state.period, state.customStart, state.customEnd, now);
  const records = bounds.valid ? expensesInPeriod(bounds) : [];
  const metrics = expenseMetrics(records, state.data.categories);
  const averageDaily = averageDailySpend(metrics.total, bounds, now);
  const budget = currentMonthlyBudget();
  const monthBounds = periodBounds("month", "", "", now);
  const monthSpent = expensesInPeriod(monthBounds).reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const budgetRemaining = budget - monthSpent;
  const budgetPercent = budget ? monthSpent / budget * 100 : 0;
  const budgetStatus = budgetPercent > 100 ? "over" : budgetPercent > 80 ? "warning" : "";
  const budgetFill = Math.min(100, Math.max(0, budgetPercent));
  const gradientStops = [];
  let position = 0;
  metrics.categoryTotals.forEach((item) => { const end = position + item.percent; gradientStops.push(`${categoryColor(item)} ${position}% ${end}%`); position = end; });
  const style = gradientStops.length ? `background:conic-gradient(${gradientStops.join(",")})` : "background:conic-gradient(#e7ece6 0 100%)";
  return `<section>${heading("SPENDING INSIGHTS", "支出分析", "查看所選期間的分類與消費明細。")}
    <div class="analytics-toolbar">${periodControl("analytics-period")}<span class="period-caption">${esc(bounds.valid ? bounds.label : "請設定有效日期")}</span></div>
    ${state.period === "custom" && !bounds.valid ? `<div class="inline-alert" role="alert">起日不得晚於迄日，請調整日期後重新分析。</div>` : ""}
    <div class="analytics-hero"><div><span class="eyebrow">期間總支出</span><h2>${money(metrics.total)}</h2><p>${metrics.count} 筆消費${bounds.valid ? `・${esc(bounds.label)}` : ""}</p></div></div>
    <section class="budget-card panel analytics-budget-card" aria-label="本月預算剩餘"><div class="budget-card-top"><span class="budget-card-label">本月預算剩餘</span><button type="button" class="budget-amount" data-action="editBudget" aria-label="點擊修改每月預算，目前剩餘 ${budgetRemaining} 元，總預算 ${budget} 元">${money(budgetRemaining)}<span class="budget-divider">/</span>${formatMoney(budget).replace("NT$ ", "")}</button></div><div class="budget-track ${budgetStatus}" role="progressbar" aria-label="本月預算使用進度" aria-valuemin="0" aria-valuemax="${budget}" aria-valuenow="${Math.min(budget, monthSpent)}"><span style="width:${budgetFill}%"></span></div></section>
    <div class="analytics-stats"><article class="panel"><span class="stat-icon icon-coral">▤</span><small>消費筆數</small><strong>${metrics.count}<em> 筆</em></strong><span class="muted">所選期間的紀錄</span></article><article class="panel"><span class="stat-icon icon-amber">${lucideIcon("circleDollarSign")}</span><small>平均每日消費支出</small><strong>${money(averageDaily)}</strong><span class="muted">期間總額 ÷ 所選期間經過天數</span></article><article class="panel"><span class="stat-icon icon-green">⌖</span><small>有地點消費</small><strong>${records.filter((record) => record.location?.confirmed).length}<em> 筆</em></strong><span class="muted">僅計入已確認地點</span></article></div>
    <div class="analytics-detail-grid"><section class="panel category-chart-panel"><div class="panel-heading"><h2>分類支出</h2><span class="small-label">金額・占比</span></div>
      ${metrics.categoryTotals.length ? `<div class="chart-layout"><div class="donut-chart" style="${style}" role="img" aria-label="分類支出占比"><div><strong>${money(metrics.total)}</strong><small>期間總額</small></div></div><div class="legend-list">${metrics.categoryTotals.map((category) => `<div class="legend-row"><span class="legend-name"><i style="--category-color:${categoryColor(category)}"></i>${esc(category.name)}</span><strong>${money(category.amount)}</strong><span class="legend-percent">${category.percent.toFixed(1)}%</span></div>`).join("")}</div></div>` : emptyState("◔", "尚無分類資料", "所選期間內沒有消費，試著調整日期或新增一筆紀錄。", "新增消費", "newExpense")}
    </section><section class="panel breakdown-panel"><div class="panel-heading"><h2>分類明細</h2><button class="quiet-link" data-action="navigate" data-view="expenses">查看紀錄　→</button></div>
      ${metrics.categoryTotals.length ? `<div class="breakdown-list">${metrics.categoryTotals.map((category, index) => `<div class="breakdown-row"><span class="breakdown-index">${pad2(index + 1)}</span><span class="breakdown-main"><span>${esc(category.name)}</span><span class="breakdown-bar"><i style="width:${category.percent}%;--category-color:${categoryColor(category)}"></i></span></span><span class="breakdown-values"><strong>${money(category.amount)}</strong><small>${category.count} 筆・${category.percent.toFixed(1)}%</small></span></div>`).join("")}</div>` : `<p class="muted">目前沒有消費資料。</p>`}
    </section></div>
    <p class="method-note"><span>ⓘ</span> 無地點消費仍列入金額與分類統計；地圖只呈現已確認座標的紀錄。</p>
  </section>`;
}

function movementView() {
  const bounds = currentBounds();
  const selected = bounds.valid ? sessionsInPeriod(bounds) : [];
  const completed = selected.filter((session) => session.status === "completed" && calculateTrack(session.points).distanceAvailable);
  const commute = completed.filter((session) => session.activityType === "commute");
  const personal = completed.filter((session) => session.activityType === "personal");
  const commuteMeters = commute.reduce((sum, session) => sum + calculateTrack(session.points).distanceMeters, 0);
  const personalMeters = personal.reduce((sum, session) => sum + calculateTrack(session.points).distanceMeters, 0);
  const history = [...state.data.movementSessions].filter((session) => {
    const filters = state.movementFilters;
    if (filters.type !== "all" && session.activityType !== filters.type) return false;
    if (filters.start && new Date(session.startedAt) < dateStartTaipei(filters.start)) return false;
    if (filters.end) { const next = new Date(`${filters.end}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1); if (new Date(session.startedAt) >= new Date(next.getTime() - 8 * 3600000)) return false; }
    return true;
  }).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const active = state.activeTrack;
  const trackPointResult = active ? calculateTrack(active.points || []) : null;
  const selectedRoute = state.selectedRouteId ? state.data.movementSessions.find((session) => session.id === state.selectedRouteId) : null;
  const right = active ? `<span class="recording-chip"><i></i>${active.status === "interrupted" ? "已中斷" : "記錄中"}</span>` : `<span class="foreground-chip">僅前景記錄</span>`;
  return `<div class="movement-tab-content" id="map-view-panel" role="tabpanel" aria-label="移動路徑"><div class="movement-tab-meta">${right}</div>
    <div class="privacy-banner"><span class="privacy-banner-icon">⌖</span><span><strong>位置隱私，由你掌握</strong><small>只有按下開始後才會請求 GPS 權限；切到背景時會暫停，不會背景追蹤。</small></span><span class="banner-shield">✳</span></div>
    <div class="movement-period-row">${periodControl("movement-period")}<span class="period-caption">${esc(bounds.valid ? bounds.label : "日期區間無效")}</span></div>
    <div class="movement-stats"><article class="movement-stat-card commute-card"><span class="movement-type-icon">↗</span><span><small>通勤里程</small><strong>${displayKm(commuteMeters)} <em>km</em></strong><small>${commute.length} 次已完成</small></span><span class="movement-doodle">⌁</span></article><article class="movement-stat-card personal-card"><span class="movement-type-icon">⌖</span><span><small>個人移動</small><strong>${displayKm(personalMeters)} <em>km</em></strong><small>${personal.length} 次已完成</small></span><span class="movement-doodle">⌁</span></article></div>
    ${state.period === "custom" && !bounds.valid ? `<div class="inline-alert" role="alert">起日不得晚於迄日，請調整日期後再查看移動統計。</div>` : ""}
    ${active ? activeTrackPanel(active, trackPointResult) : startTrackPanel()}
    ${state.trackSummary ? trackSummaryPanel(state.trackSummary) : ""}
     ${selectedRoute ? savedRoutePreview(selectedRoute) : ""}
     <section class="panel movement-history"><div class="panel-heading"><div><h2>路線紀錄</h2><p>已完成且有足夠定位點的移動路線。</p></div><div class="route-filters"><select data-filter="movementType" aria-label="依移動類型篩選"><option value="all" ${state.movementFilters.type === "all" ? "selected" : ""}>所有類型</option><option value="commute" ${state.movementFilters.type === "commute" ? "selected" : ""}>通勤</option><option value="personal" ${state.movementFilters.type === "personal" ? "selected" : ""}>個人移動</option></select><input type="date" value="${esc(state.movementFilters.start)}" data-filter="movementStart" aria-label="移動開始日期"><span>至</span><input type="date" value="${esc(state.movementFilters.end)}" data-filter="movementEnd" aria-label="移動結束日期"></div></div>
      ${history.length ? `<div class="route-list">${history.map(routeRow).join("")}</div>` : emptyState("⌁", "還沒有移動路線", "選擇通勤或個人移動，手動開始第一段記錄。", active ? "回到記錄中" : "開始記錄", active ? "scrollToTracker" : "scrollToTracker")}
    </section>
    <p class="gps-footnote">GPS 里程依定位點直線距離估算，訊號遮蔽與取樣頻率會影響精度；切到背景或鎖定螢幕時，瀏覽器可能暫停定位。</p>
  </div>`;
}

function startTrackPanel() {
  return `<section class="panel tracker-start" id="tracker"><div class="tracker-start-copy"><h2>開始移動記錄</h2><p>選擇移動類型後手動開始；開始前不會取得位置。</p>${state.trackStartError ? `<div class="inline-alert" role="alert">${esc(state.trackStartError)}</div>` : ""}</div><div class="tracker-start-form"><label for="activity-type">移動類型 <span class="required-mark">*</span></label><select id="activity-type" data-filter="activityType"><option value="" selected disabled>選擇移動類型</option><option value="commute">通勤</option><option value="personal">個人移動</option></select><button class="button button-primary" data-action="startTrack">開始 GPS 記錄 <span>→</span></button></div></section>`;
}

function activeTrackPanel(active, result) {
  const interrupted = active.status === "interrupted";
  return `<section class="panel tracker-active ${interrupted ? "tracker-interrupted" : ""}" id="tracker"><div class="tracker-live-heading"><div><span class="recording-chip"><i></i>${interrupted ? "記錄已中斷" : active.status === "acquiring" ? "正在取得 GPS" : "前景記錄中"}</span><h2>${active.activityType === "commute" ? "通勤中" : "個人移動中"}</h2><p>${interrupted ? "頁面切到背景時已停止取樣；背景期間不會產生位置點。" : active.status === "acquiring" ? "請允許瀏覽器使用位置，成功取得 GPS 後即開始記錄。" : "只在此頁保持前景時取樣；定位權限可隨時在瀏覽器設定中關閉。"}</p></div><div class="live-distance"><small>目前估算里程</small><strong>${result.distanceAvailable ? displayKm(result.distanceMeters) : "—"}<em> km</em></strong></div></div>
    ${interrupted ? `<div class="inline-alert">記錄已暫停。請選擇繼續、結束或放棄；中斷期間不會新增位置。</div>` : ""}
    ${active.lastError ? `<div class="inline-alert" role="alert">${esc(active.lastError)}</div>` : ""}
    <div class="active-map">${leafletMapCanvas("active-route", "active-route-map", "即時 GPS 移動路線")}</div>
    <div class="track-meta"><span><small>開始時間</small><strong>${formatDateTime(active.startedAt)}</strong></span><span><small>有效位置點</small><strong>${result.usablePoints.length} 個</strong></span><span><small>最近定位精度</small><strong>${Number.isFinite(active.lastAccuracyMeters) ? `±${Math.round(active.lastAccuracyMeters)} 公尺` : "等待定位"}</strong></span></div>
    <div class="track-actions">${interrupted ? `<button class="button button-outline" data-action="resumeTrack">重新取得位置並繼續</button>` : ""}${!interrupted && active.status !== "acquiring" ? `<button class="button button-outline" data-action="refreshTrackPosition">⌖ 立即更新位置</button>` : ""}<button class="button button-primary" data-action="finishTrack" ${active.status === "acquiring" ? "disabled" : ""}>結束並查看摘要</button><button class="text-link danger-link" data-action="discardTrack">放棄本次記錄</button></div>
    <p class="inline-note">連續 GPS 記錄只會在你開始後進行；結束或放棄時會停止定位。</p></section>`;
}

function trackSummaryPanel(summary) {
  const available = summary.distanceAvailable;
  return `<section class="panel track-summary" id="track-summary"><div class="summary-check">✓</div><div class="summary-title"><h2>移動摘要</h2><p>確認後會保存到你的移動路線。</p></div><div class="summary-metrics"><span><small>移動類型</small><strong>${summary.activityType === "commute" ? "通勤" : "個人移動"}</strong></span><span><small>估算里程</small><strong>${available ? `${displayKm(summary.distanceMeters)} km` : "無法計算"}</strong></span><span><small>移動時間</small><strong>${summary.durationSeconds ? formatDuration(summary.durationSeconds) : "—"}</strong></span><span><small>有效定位點</small><strong>${summary.usablePointCount} 個</strong></span></div>
    ${available ? `<div class="summary-map">${leafletMapCanvas("summary-route", "summary-route-map", "剛完成的 GPS 移動路線")}</div>` : `<div class="inline-alert">有效定位點不足，無法計算里程；不會繪製虛構路線。你仍可放棄這次記錄。</div>`}
    <div class="track-actions">${available ? `<button class="button button-primary" data-action="saveTrack">確認並保存路線</button>` : ""}<button class="button button-outline" data-action="discardTrack">放棄並刪除</button></div></section>`;
}

function formatDuration(seconds) {
  if (!seconds) return "0 分鐘";
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} 分鐘`;
  return `${Math.floor(mins / 60)} 小時 ${mins % 60} 分鐘`;
}

function routeEndpointPoints(route) {
  return calculateTrack(route?.points || []).usablePoints.map((point) => point.location).filter(hasCoordinates);
}

function googleRouteEmbedUrl(route) {
  const points = routeEndpointPoints(route);
  if (!points.length) return "about:blank";
  const start = points[0];
  if (points.length === 1) return `https://maps.google.com/maps?q=${start.lat},${start.lng}&output=embed`;
  const end = points.at(-1);
  return `https://maps.google.com/maps?saddr=${start.lat},${start.lng}&daddr=${end.lat},${end.lng}&output=embed`;
}

function googleRouteExternalUrl(route) {
  const points = routeEndpointPoints(route);
  if (!points.length) return "https://www.google.com/maps";
  const start = points[0];
  if (points.length === 1) return `https://www.google.com/maps/search/?api=1&query=${start.lat},${start.lng}`;
  const end = points.at(-1);
  return `https://www.google.com/maps/dir/?api=1&origin=${start.lat},${start.lng}&destination=${end.lat},${end.lng}`;
}

function savedRoutePreview(route) {
  const points = routeEndpointPoints(route);
  const hasRoute = points.length > 1;
  const routeTitle = route.activityType === "commute" ? "通勤路線" : "個人移動路線";
  const mapTitle = hasRoute ? `${routeTitle} Google 地圖預覽` : "移動位置 Google 地圖預覽";
  const linkLabel = hasRoute ? "在 Google 地圖開啟路線 ↗" : "在 Google 地圖開啟位置 ↗";
  const preview = points.length
    ? `<iframe title="${esc(mapTitle)}" src="${esc(googleRouteEmbedUrl(route))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`
    : `<div class="route-map-empty">這筆紀錄沒有可用的定位座標。</div>`;
  return `<section class="panel saved-route-map"><div class="panel-heading"><div><h2>${routeTitle}</h2><p>${formatDateTime(route.startedAt)}　·　${displayKm(calculateTrack(route.points).distanceMeters)} km</p></div><div class="saved-route-actions"><a class="button button-outline" href="${esc(googleRouteExternalUrl(route))}" target="_blank" rel="noopener noreferrer">${linkLabel}</a><button type="button" class="quiet-link" data-action="clearRouteSelection">收起地圖</button></div></div><div class="saved-route-google-map">${preview}</div></section>`;
}

function routeRow(session) {
  const result = calculateTrack(session.points);
  const valid = session.status === "completed" && result.distanceAvailable;
  return `<article class="route-row ${valid ? "" : "route-incomplete"}"><span class="route-type-icon ${session.activityType}">${session.activityType === "commute" ? "↗" : "⌖"}</span><div class="route-main"><strong>${session.activityType === "commute" ? "通勤" : "個人移動"}</strong><small>${formatDateTime(session.startedAt)}${session.endedAt ? `　·　${formatDateTime(session.endedAt).split(" ").at(-1)}` : ""}</small><span class="route-status ${valid ? "completed" : "interrupted"}">${valid ? "已完成" : session.status === "interrupted" ? "已中斷" : "未完成"}・${result.usablePoints.length} 個有效定位點</span></div>${valid ? `<span class="route-distance">${displayKm(result.distanceMeters)}<small>km</small></span><button class="row-edit-button" data-action="viewRoute" data-id="${esc(session.id)}">查看地圖</button>` : `<span class="muted">無有效里程</span>`}<button class="icon-button route-delete" aria-label="刪除這段路線" data-action="askDeleteTrack" data-id="${esc(session.id)}">⌫</button></article>`;
}

function settingsView() {
  const user = state.user;
  const googleUser = user.authProvider === "google";
  return `<section>${heading("PREFERENCES", "設定與分類管理", "管理記帳偏好與個人分類。分類停用後，過去的紀錄仍會保留。", `<button class="button button-outline" data-action="signOut">登出</button>`)}
    <div class="settings-grid"><section class="panel settings-profile"><div class="panel-heading"><div><h2>帳號資訊</h2></div></div><div class="profile-card"><span class="avatar avatar-large">${esc(initials(user.name))}</span><span><strong>${esc(user.name)}</strong><small>${esc(user.email)}</small></span></div><div class="setting-line"><span><strong>資料來源</strong><small>${googleUser ? "Firebase Cloud Firestore" : "目前帳號的本機示範資料"}</small></span><span class="demo-badge"><i></i> ${googleUser ? "Google" : "模擬"}</span></div><div class="setting-line"><span><strong>幣別</strong><small>新台幣（TWD）</small></span><strong>NT$</strong></div></section>
    </div>
    <section class="panel category-manager"><div class="panel-heading"><div><h2>個人分類</h2><p>可建立、重新命名或封存分類；被消費紀錄使用的分類會保留歷史關聯。</p></div><button class="button button-primary" data-action="newCategory">＋ 新增分類</button></div>
      <div class="category-manager-list">${[...state.data.categories].sort((a, b) => a.sortOrder - b.sortOrder).map((category) => { const used = state.data.expenses.some((expense) => expense.categoryId === category.id); return `<div class="category-manager-row"><span class="category-symbol" style="--category-color:${categoryColor(category)}" aria-hidden="true">${categoryIcon(category)}</span><span class="category-manager-name"><strong>${esc(category.name)}</strong><small>${category.isDefault ? "預設分類" : "自訂分類"}${used ? " · 有歷史紀錄" : ""}</small></span><span class="category-state ${category.isActive ? "active" : "archived"}">${category.isActive ? "使用中" : "已封存"}</span><button class="row-edit-button" data-action="editCategory" data-id="${esc(category.id)}">重新命名</button>${category.isActive ? `<button class="row-edit-button" data-action="archiveCategory" data-id="${esc(category.id)}">封存</button>` : used ? `<span class="muted">保留歷史</span>` : `<button class="row-edit-button danger-link" data-action="askDeleteCategory" data-id="${esc(category.id)}">刪除</button>`}</div>`; }).join("")}</div>
    </section>
    <p class="method-note"><span>ⓘ</span> ${googleUser ? "Google 登入已啟用；帳本資料同步至 Firebase Cloud Firestore。" : "示範帳號資料儲存在此瀏覽器，不會連接 Google 登入。"} 消費地圖以 Google 地圖名稱搜尋預覽，移動路線使用 OpenStreetMap。</p>
  </section>`;
}

function modalView() {
  const modal = state.modal;
  if (!modal) return "";
  if (modal.type === "expense") return expenseModal();
  if (modal.type === "category") return categoryModal();
  if (modal.type === "budget") return budgetModal();
  if (modal.type === "confirm") return confirmModal();
  return "";
}

function placeSuggestionRow(place, index) {
  const location = { lat: place.lat, lng: place.lng, merchantName: place.merchantName, label: place.merchantName, address: place.address };
  const googleMapsUrl = googleMapsSearchUrl(location, place.merchantName, place.address);
  return `<div class="suggestion-row" role="listitem"><button type="button" class="suggestion-select" data-action="confirmPlace" data-index="${index}"><span class="suggestion-pin">⌖</span><span><strong>${esc(place.merchantName)}</strong><small>${esc(place.address)} · 建議分類 ${esc(place.categoryName)}</small></span><span class="suggestion-confirm">選取</span></button><a class="suggestion-google-link" href="${esc(googleMapsUrl)}" target="_blank" rel="noopener noreferrer">Google 地圖 ↗</a></div>`;
}

function customPlaceSuggestionRow(query) {
  const placeName = String(query || "").trim();
  if (!placeName) return "";
  const googleMapsUrl = googleMapsSearchUrl({ label: placeName }, placeName);
  return `<div class="suggestion-row custom-place-suggestion" role="listitem"><button type="button" class="suggestion-select" data-action="confirmCustomPlace" data-query="${esc(placeName)}"><span class="suggestion-pin">＋</span><span><strong data-custom-place-title>直接使用「${esc(placeName)}」建立地點</strong><small>找不到特定分店時，也可以用名稱保存</small></span><span class="suggestion-confirm">使用</span></button><a class="suggestion-google-link" data-custom-place-google href="${esc(googleMapsUrl)}" target="_blank" rel="noopener noreferrer">在 Google 地圖搜尋「${esc(placeName)}」 ↗</a></div>`;
}

function googleMapsEmbedUrl(keyword) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(keyword)}&output=embed`;
}

function googlePlacePreview(keyword) {
  const query = String(keyword || "").trim();
  const applied = Boolean(query && query === state.googlePlaceAppliedQuery);
  const googleMapsUrl = query ? googleMapsSearchUrl({ label: query }, query) : "https://www.google.com/maps";
  return `<section class="google-place-preview"><div class="google-place-preview-heading"><span>Google 地圖預覽</span><small>輸入項目名稱或地點關鍵字即可更新</small></div><div class="google-place-frame"><iframe id="expense-google-map-preview" title="Google 地圖地點預覽" src="${query ? esc(googleMapsEmbedUrl(query)) : "about:blank"}" data-query="${esc(query)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen ${query ? "" : "hidden"}></iframe></div><div class="google-place-actions"><button type="button" class="button button-primary ${applied ? "place-applied" : ""}" data-action="confirmGooglePlace" data-query="${esc(query)}" ${query && !applied ? "" : "disabled"}>${applied ? "✓ 已套用此地點" : "使用此地點"}</button><a id="expense-google-map-external" class="text-link" href="${esc(googleMapsUrl)}" target="_blank" rel="noopener noreferrer" ${query ? "" : "hidden"}>在 Google 地圖中開啟 ↗</a></div></section>`;
}

function updateGoogleMapPreview(keyword, { immediate = false, source = "" } = {}) {
  const query = String(keyword || "").trim();
  state.googleMapKeyword = query;
  if (source) state.googleMapSource = source;
  clearTimeout(state.googleMapPreviewTimer);
  const frame = root.querySelector("#expense-google-map-preview");
  const confirmButton = root.querySelector('[data-action="confirmGooglePlace"]');
  const externalLink = root.querySelector("#expense-google-map-external");
  const applied = Boolean(query && query === state.googlePlaceAppliedQuery);
  if (frame) frame.hidden = !query;
  if (confirmButton) {
    confirmButton.disabled = !query || applied;
    confirmButton.dataset.query = query;
    confirmButton.classList.toggle("place-applied", applied);
    confirmButton.textContent = applied ? "✓ 已套用此地點" : "使用此地點";
  }
  const locationStatus = root.querySelector(".selected-place-status");
  if (locationStatus) locationStatus.textContent = applied
    ? "已就緒，儲存後將同步至消費地圖"
    : "地點名稱已修改，請按「使用此地點」套用";
  if (externalLink) {
    externalLink.href = query ? googleMapsSearchUrl({ label: query }, query) : "https://www.google.com/maps";
    externalLink.hidden = !query;
  }
  const customButton = root.querySelector('[data-action="confirmCustomPlace"]');
  const customTitle = root.querySelector("[data-custom-place-title]");
  const customGoogleLink = root.querySelector("[data-custom-place-google]");
  if (customButton && customTitle && customGoogleLink) {
    customButton.dataset.query = query;
    customButton.closest(".custom-place-suggestion").hidden = !query;
    customTitle.textContent = `直接使用「${query}」建立地點`;
    customGoogleLink.href = query ? googleMapsSearchUrl({ label: query }, query) : "https://www.google.com/maps";
    customGoogleLink.textContent = `在 Google 地圖搜尋「${query}」 ↗`;
  }
  const updateFrame = () => {
    if (!frame) return;
    const nextUrl = query ? googleMapsEmbedUrl(query) : "about:blank";
    if (frame.dataset.query !== query) { frame.dataset.query = query; frame.src = nextUrl; }
  };
  if (immediate) updateFrame();
  else state.googleMapPreviewTimer = setTimeout(updateFrame, 500);
}

function expenseModal() {
  const draft = state.draft;
  const edit = Boolean(draft.id);
  const errors = state.formErrors || {};
  const selectedPlace = draft.location?.confirmed;
  return `<div class="modal-backdrop" data-action="closeModal"><section class="modal expense-modal" role="dialog" aria-modal="true" aria-labelledby="expense-title" data-stop-click>
    <div class="modal-heading"><div><h2 id="expense-title">${edit ? "編輯消費紀錄" : "新增消費"}</h2><p>${edit ? "更新消費明細。" : "輸入金額與分類；地點可稍後設定。"}</p></div>${button("×", "closeModal", "icon-button")}</div>
    <form id="expense-form" novalidate>
      <div class="amount-entry"><label for="expense-amount">消費金額 <span class="required-mark">*</span></label><div class="amount-input"><span>NT$</span><input id="expense-amount" name="amount" inputmode="numeric" type="number" min="1" step="1" placeholder="0" value="${esc(draft.amount ?? "")}" aria-describedby="amount-error" required></div>${errors.amount ? `<span id="amount-error" class="field-error" role="alert">${esc(errors.amount)}</span>` : `<small>新台幣整數元</small>`}</div>
      <div class="form-field"><label for="expense-date">消費日期 <span class="required-mark">*</span></label><input id="expense-date" name="occurredAt" type="date" value="${esc(draft.occurredAt ? inputDateValue(new Date(draft.occurredAt)) : inputDateValue())}" required>${errors.occurredAt ? `<span class="field-error" role="alert">${esc(errors.occurredAt)}</span>` : ""}</div>
      <fieldset class="form-field category-picker-field" ${errors.categoryId ? 'aria-describedby="category-error"' : ""}><legend>分類 <span class="required-mark">*</span></legend><div class="category-picker-grid" role="radiogroup" aria-label="選擇消費分類">${activeCategories().map((category) => `<label class="category-tile" style="--category-color:${categoryColor(category)}"><input type="radio" name="categoryId" value="${esc(category.id)}" ${draft.categoryId === category.id ? "checked" : ""} required><span class="category-tile-card"><span class="category-tile-icon" aria-hidden="true">${categoryIcon(category)}</span><span class="category-tile-name">${esc(category.name)}</span></span></label>`).join("")}</div>${errors.categoryId ? `<span id="category-error" class="field-error" role="alert">${esc(errors.categoryId)}</span>` : ""}</fieldset>
      <div class="form-field merchant-field"><label for="expense-merchant">項目名稱 <span class="optional-mark">選填</span></label><input id="expense-merchant" name="merchantName" type="text" maxlength="120" placeholder="例如：午餐、捷運月票" value="${esc(draft.merchantName || "")}"></div>
      <div class="location-field"><div class="location-label-row"><div><label>消費地點 <span class="optional-mark">選填</span></label><small>填寫地點名稱即可列入消費地圖清單，並預覽 Google 地圖。</small></div><button type="button" class="text-link" data-action="clearPlace" ${selectedPlace ? "" : "hidden"}>移除地點</button></div>
        ${selectedPlace ? `<div class="selected-place"><span class="selected-place-pin">⌖</span><label class="selected-place-main" for="place-title"><span>地點名稱</span><input id="place-title" type="text" maxlength="120" data-filter="placeName" value="${esc(draft.locationName || draft.location.merchantName || draft.location.label || "")}" aria-label="編輯消費地點名稱"><small class="selected-place-hint">若地圖出現多間分店，請直接輸入完整分店名（例如：墊腳石 中壢旗艦店）以精準鎖定</small>${draft.location.address ? `<small class="selected-place-address">${esc(draft.location.address)}</small>` : ""}<small class="selected-place-status">${state.googlePlaceAppliedQuery && state.googleMapKeyword === state.googlePlaceAppliedQuery ? "已就緒，儲存後將同步至消費地圖" : "地點名稱已修改，請按「使用此地點」套用"}</small></label><button type="button" class="text-link selected-place-edit" data-action="toggleManualSearch">重新搜尋</button></div>` : `<div class="location-actions"><button type="button" class="button button-outline" data-action="toggleManualSearch">⌕ 搜尋商家</button></div>`}
        ${state.locationHint ? `<div class="location-hint">${esc(state.locationHint)}</div>` : ""}
        ${state.manualSearch ? `<div class="manual-place-search"><label for="place-query" class="visually-hidden">搜尋商家</label><div class="search-control"><span>⌕</span><input id="place-query" type="search" placeholder="輸入商家或地址" value="${esc(state.placeQuery || "")}" data-filter="placeQuery"><button type="button" data-action="searchPlaces">搜尋</button></div></div>` : ""}
        ${(state.placeResults.length || (state.manualSearch && state.placeQuery?.trim())) ? `<div class="place-suggestions" role="list" aria-label="地點建議">${state.placeResults.map(placeSuggestionRow).join("")}${state.placeQuery?.trim() ? customPlaceSuggestionRow(state.placeQuery) : ""}</div>` : ""}
        ${googlePlacePreview(state.googleMapKeyword)}
      </div>
      <div class="form-field note-field"><div class="label-with-count"><label for="expense-note">備註 <span class="optional-mark">選填</span></label><small>${(draft.note || "").length} / 500</small></div><textarea id="expense-note" name="note" rows="3" placeholder="留下一點補充說明⋯">${esc(draft.note || "")}</textarea>${errors.note ? `<span class="field-error" role="alert">${esc(errors.note)}</span>` : ""}</div>
      <div class="modal-footer"><button type="button" class="button button-outline" data-action="closeModal">取消</button><button class="button button-primary" type="submit">${edit ? "儲存變更" : "儲存消費"} <span>→</span></button></div>
    </form>
    <div class="mock-service-note"><span>ⓘ</span> 商家搜尋無需地圖 API 金鑰；裝置定位僅用於移動路線記錄。</div>
  </section></div>`;
}

function categoryModal() {
  const category = state.modal.categoryId ? categoryFor(state.modal.categoryId) : null;
  const editing = Boolean(category);
  return `<div class="modal-backdrop" data-action="closeModal"><section class="modal compact-modal" role="dialog" aria-modal="true" aria-labelledby="category-title" data-stop-click><div class="modal-heading"><div><h2 id="category-title">${editing ? "重新命名分類" : "新增個人分類"}</h2></div>${button("×", "closeModal", "icon-button")}</div><form id="category-form"><div class="form-field"><label for="category-name">分類名稱 <span class="required-mark">*</span></label><input id="category-name" name="name" required maxlength="24" value="${esc(category?.name || "")}" placeholder="例如：寵物照護"><small>最多 24 個字元；名稱不可與現有分類重複。</small></div><div class="modal-footer"><button class="button button-outline" data-action="closeModal">取消</button><button class="button button-primary" type="submit">${editing ? "儲存名稱" : "建立分類"}</button></div></form></section></div>`;
}

function budgetModal() {
  return `<div class="modal-backdrop" data-action="closeModal"><section class="modal compact-modal" role="dialog" aria-modal="true" aria-labelledby="budget-title" data-stop-click><div class="modal-heading"><div><h2 id="budget-title">修改每月預算</h2><p>設定本月消費預算上限。</p></div>${button("×", "closeModal", "icon-button")}</div><form id="budget-form"><div class="form-field"><label for="monthly-budget">每月預算</label><div class="budget-input"><span>NT$</span><input id="monthly-budget" name="budget" type="number" min="1" step="1" inputmode="numeric" value="${currentMonthlyBudget()}" required autofocus></div><small>預算設定保存在此瀏覽器。</small></div><div class="modal-footer"><button class="button button-outline" data-action="closeModal">取消</button><button class="button button-primary" type="submit">儲存預算</button></div></form></section></div>`;
}

function confirmModal() {
  const modal = state.modal;
  const details = modal.kind === "expense" ? ["刪除後無法復原，相關統計與地圖也會同步更新。", "永久刪除消費紀錄？"]
    : modal.kind === "track" ? ["這段路線及其所有位置點都會一併刪除。", "永久刪除這段移動路線？"]
      : ["此分類目前沒有消費紀錄。", "刪除這個分類？"];
  const confirmLabel = modal.kind === "category" ? "確認刪除" : "永久刪除";
  return `<div class="modal-backdrop" data-action="closeModal"><section class="modal compact-modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" data-stop-click><div class="confirm-symbol">!</div><h2 id="confirm-title">${details[1]}</h2><p>${details[0]}</p><div class="modal-footer"><button class="button button-outline" data-action="closeModal">取消</button><button class="button button-danger" data-action="confirmAction">${confirmLabel}</button></div></section></div>`;
}

function trackForMap(kind) {
  if (kind === "active-route") return state.activeTrack;
  if (kind === "summary-route") return state.trackSummary;
  return null;
}

function drawLeafletMap(container, L) {
  const kind = container.dataset.leafletMap;
  const route = trackForMap(kind);
  const routeResult = route ? calculateTrack(route.points || []) : null;
  const coordinates = (routeResult?.usablePoints || []).map((point) => point.location);
  const fallbackCenter = state.currentLocation || { lat: 25.033, lng: 121.5654 };
  const map = L.map(container, { scrollWheelZoom: false, preferCanvas: true }).setView(
    coordinates[0] || [fallbackCenter.lat, fallbackCenter.lng],
    coordinates.length ? 14 : 13,
  );
  state.leafletMaps.push(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
  }).addTo(map);

  const bounds = L.latLngBounds([]);
  const addBound = (location) => {
    if (hasCoordinates(location)) bounds.extend([location.lat, location.lng]);
  };
  const addMarker = (location, title, glyph, popupContent) => {
    const icon = L.divIcon({
      className: "ledger-leaflet-icon",
      html: `<span class="ledger-leaflet-pin"><span>${esc(glyph)}</span></span>`,
      iconSize: [34, 42],
      iconAnchor: [17, 40],
      popupAnchor: [0, -37],
    });
    const marker = L.marker([location.lat, location.lng], { title, icon }).addTo(map);
    if (popupContent) marker.bindPopup(popupContent);
    return marker;
  };
  const googleLink = (location, placeName = "", address = "") => `<a class="map-popup-link" href="${esc(googleMapsSearchUrl(location, placeName, address))}" target="_blank" rel="noopener noreferrer">在 Google 地圖開啟 ↗</a>`;

  if (routeResult) {
    routeResult.usablePoints.forEach((point) => addBound(point.location));
    routeResult.validSegments.forEach((segment) => L.polyline([
      [segment.from.location.lat, segment.from.location.lng],
      [segment.to.location.lat, segment.to.location.lng],
    ], { color: "#19765a", opacity: 0.9, weight: 5 }).addTo(map));
    const points = routeResult.usablePoints;
    if (points.length) {
      const first = points[0].location;
      addMarker(first, "起點", "起", `<strong>路線起點</strong><br>${googleLink(first)}`);
    }
    if (points.length > 1) {
      const last = points.at(-1).location;
      addMarker(last, "終點", "終", `<strong>路線終點</strong><br>${googleLink(last)}`);
    }
  }

  if (bounds.isValid() && coordinates.length > 1) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 16 });
  requestAnimationFrame(() => { if (container.isConnected) map.invalidateSize({ pan: false }); });
  const status = container.parentElement?.querySelector("[data-maps-status]");
  if (status) status.hidden = true;
}

function clearLeafletMaps() {
  state.leafletMaps.forEach((map) => map.remove());
  state.leafletMaps = [];
}

async function syncLeafletMaps() {
  const containers = [...root.querySelectorAll("[data-leaflet-map]")]
    .filter((container) => !container.dataset.leafletReady && !container.dataset.leafletLoading);
  if (!containers.length) return;
  containers.forEach((container) => { container.dataset.leafletLoading = "true"; });
  try {
    const L = await loadLeaflet();
    for (const container of containers) {
      if (!container.isConnected) continue;
      try {
        drawLeafletMap(container, L);
        container.dataset.leafletReady = "true";
      } catch (error) {
        const status = container.parentElement?.querySelector("[data-maps-status]");
        if (status) status.textContent = error.message || "無法初始化 OpenStreetMap。";
      }
    }
  } catch (error) {
    containers.filter((container) => container.isConnected).forEach((container) => {
      const status = container.parentElement?.querySelector("[data-maps-status]");
      if (status) status.textContent = error.message || "OpenStreetMap 載入失敗，請檢查網路連線。";
    });
  } finally {
    containers.forEach((container) => { delete container.dataset.leafletLoading; });
  }
}

function render({ restoreFocus = true, focusExpenseAmount = false } = {}) {
  const previousModal = root.querySelector(".modal");
  const modalScroll = previousModal && state.modal ? {
    type: state.modal.type,
    top: previousModal.scrollTop,
    left: previousModal.scrollLeft,
  } : null;
  const backdropScrollTop = root.querySelector(".modal-backdrop")?.scrollTop ?? 0;
  const active = restoreFocus ? document.activeElement : null;
  const marker = active?.dataset?.filter;
  const selStart = active?.selectionStart;
  const selEnd = active?.selectionEnd;
  clearLeafletMaps();
  root.innerHTML = state.user && state.data ? appShell() : state.user ? authStatusView() : loginView();
  let nextModal = root.querySelector(".modal");
  if (modalScroll && nextModal && state.modal?.type === modalScroll.type) {
    const updatedAttributes = [...nextModal.attributes].map(({ name, value }) => [name, value]);
    for (const attribute of [...previousModal.attributes]) {
      if (!nextModal.hasAttribute(attribute.name)) previousModal.removeAttribute(attribute.name);
    }
    for (const [name, value] of updatedAttributes) previousModal.setAttribute(name, value);
    previousModal.innerHTML = nextModal.innerHTML;
    nextModal.replaceWith(previousModal);
    nextModal = previousModal;
    nextModal.scrollTop = modalScroll.top;
    nextModal.scrollLeft = modalScroll.left;
    const nextBackdrop = root.querySelector(".modal-backdrop");
    if (nextBackdrop) nextBackdrop.scrollTop = backdropScrollTop;
    requestAnimationFrame(() => {
      const currentModal = root.querySelector(".modal");
      if (currentModal && state.modal?.type === modalScroll.type) {
        currentModal.scrollTop = modalScroll.top;
        currentModal.scrollLeft = modalScroll.left;
        const currentBackdrop = root.querySelector(".modal-backdrop");
        if (currentBackdrop) currentBackdrop.scrollTop = backdropScrollTop;
      }
    });
  }
  if (marker) {
    const replacement = root.querySelector(`[data-filter="${marker}"]`);
    replacement?.focus({ preventScroll: true });
    if (replacement?.setSelectionRange && selStart !== null) replacement.setSelectionRange(selStart, selEnd);
  }
  if (focusExpenseAmount && state.modal?.type === "expense") requestAnimationFrame(() => root.querySelector("#expense-amount")?.focus({ preventScroll: true }));
  if (state.modal?.type === "budget") requestAnimationFrame(() => root.querySelector("#monthly-budget")?.focus({ preventScroll: true }));
  requestAnimationFrame(() => { void syncLeafletMaps(); });
}

async function reloadData() {
  const identity = { displayName: state.user.name, email: state.user.email || "", photoURL: state.user.photoURL || "" };
  const legacyState = state.user.authProvider === "google" ? mockService.getStored(state.user.uid) : null;
  state.data = await state.dataService.load(state.user.uid, identity, legacyState);
  state.lastSavedData = structuredClone(state.data);
}

async function persistData() {
  try {
    const previousData = state.lastSavedData ? structuredClone(state.lastSavedData) : null;
    await state.dataService.save(state.user.uid, state.data, {
      displayName: state.user.name, email: state.user.email || "", photoURL: state.user.photoURL || "",
    }, previousData);
    state.lastSavedData = structuredClone(state.data);
    return true;
  } catch (error) {
    if (state.lastSavedData) state.data = structuredClone(state.lastSavedData);
    render({ restoreFocus: false });
    const prefix = state.user?.authProvider === "google" ? "雲端儲存失敗，變更已復原" : "本機儲存失敗，變更已復原";
    toast(`${prefix}：${error?.message || "請稍後重試。"}`, "error");
    return false;
  }
}

function firebaseAuthErrorMessage(error) {
  if (error?.code === "auth/popup-closed-by-user") return "Google 登入視窗已關閉。";
  if (error?.code === "auth/unauthorized-domain") return "這個網站網域尚未加入 Firebase Authentication 的授權網域。";
  if (error?.code === "auth/operation-not-allowed") return "Firebase 專案尚未啟用 Google 登入 provider。";
  if (error?.code === "auth/popup-blocked") return "瀏覽器封鎖了登入視窗，請允許此網站開啟彈出視窗。";
  return `Google 登入失敗：${error?.message || error?.code || "請稍後再試。"}`;
}

async function syncFirebaseUser(firebaseUser) {
  state.authReady = true;
  if (!firebaseUser) {
    const signedOutGoogle = state.user?.authProvider === "google";
    state.firebaseUser = null;
    state.loadingCloudData = false;
    state.cloudLoadError = "";
    if (signedOutGoogle) {
      stopTrackWatch();
      state.user = null; state.data = null; state.lastSavedData = null; state.dataService = mockService; state.activeTrack = null; state.modal = null; state.accountMenu = false;
    }
    render({ restoreFocus: false });
    if (signedOutGoogle) toast("已登出 Google 帳號。", "info");
    return;
  }

  state.firebaseUser = firebaseUser;
  if (state.authSyncUid === firebaseUser.uid && state.authSyncPromise) return state.authSyncPromise;
  if (state.user?.uid === firebaseUser.uid && state.data) return;

  const welcome = state.pendingGoogleSignIn;
  state.pendingGoogleSignIn = false;
  state.user = {
    uid: firebaseUser.uid,
    name: firebaseUser.displayName || firebaseUser.email || "Google 使用者",
    email: firebaseUser.email || "",
    photoURL: firebaseUser.photoURL || "",
    authProvider: "google",
  };
  state.data = null;
  state.loadingCloudData = true;
  state.cloudLoadError = "";
  render({ restoreFocus: false });

  const syncPromise = (async () => {
    try {
      state.dataService = await import("./firebase-data.js?v=20261216a").then((module) => module.firebaseDataService);
      if (state.firebaseUser?.uid !== firebaseUser.uid) return;
      await reloadData();
      if (state.firebaseUser?.uid !== firebaseUser.uid) return;
      state.view = "dashboard"; state.period = "month"; state.modal = null;
      state.loadingCloudData = false;
      render({ restoreFocus: false });
      if (welcome) toast(`Google 登入成功，歡迎 ${state.user.name}。`);
    } catch (error) {
      if (state.firebaseUser?.uid !== firebaseUser.uid) return;
      state.data = null;
      state.loadingCloudData = false;
      state.cloudLoadError = error?.message || "請檢查網路後重試。";
      render({ restoreFocus: false });
      toast(`雲端帳本載入失敗：${state.cloudLoadError}`, "error");
    } finally {
      if (state.authSyncPromise === syncPromise) {
        state.authSyncPromise = null;
        state.authSyncUid = null;
      }
    }
  })();
  state.authSyncUid = firebaseUser.uid;
  state.authSyncPromise = syncPromise;
  return syncPromise;
}

function emptyExpenseDraft(expense = null) {
  if (!expense) return { id: null, amount: "", currency: "TWD", occurredAt: inputDateValue(), categoryId: activeCategories()[0]?.id || "", merchantName: "", locationName: "", placeId: null, location: null, note: "" };
  const draft = structuredClone(expense);
  draft.locationName = draft.location?.merchantName || draft.location?.label || "";
  return draft;
}

function fallbackLocationCoordinates(expenseId, placeName) {
  if (hasCoordinates(state.currentLocation)) return {
    lat: state.currentLocation.lat,
    lng: state.currentLocation.lng,
    address: "",
  };
  const seedText = `${expenseId}:${placeName}`;
  let seed = 2166136261;
  for (const character of seedText) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619) >>> 0;
  const latOffset = ((seed & 0xffff) / 0xffff - 0.5) * 0.0004;
  const lngOffset = (((seed >>> 16) & 0xffff) / 0xffff - 0.5) * 0.0004;
  return { lat: 25.033 + latOffset, lng: 121.5654 + lngOffset, address: "" };
}

async function ensureExpenseLocationCoordinates(draft, expenseId) {
  const locationName = String(draft.locationName || draft.location?.merchantName || draft.location?.label || "").trim();
  if (!locationName) return;
  const location = draft.location || {};
  draft.location = location;
  if (!hasCoordinates(location)) {
    const fallback = fallbackLocationCoordinates(expenseId, locationName);
    Object.assign(location, { lat: fallback.lat, lng: fallback.lng, address: fallback.address });
  }
  location.merchantName = locationName;
  location.label = locationName;
  location.confirmed = true;
  draft.locationName = locationName;
}
function openExpense(expense = null) {
  state.draft = emptyExpenseDraft(expense);
  state.modal = { type: "expense" };
  state.formErrors = {};
  clearTimeout(state.googleMapPreviewTimer);
  state.googleMapPreviewTimer = null;
  state.googleMapKeyword = state.draft.location?.confirmed
    ? [state.draft.location.address, state.draft.location.merchantName || state.draft.location.label].filter(Boolean).join(" ")
    : state.draft.merchantName || "";
  state.googlePlaceAppliedQuery = state.draft.location?.confirmed ? state.googleMapKeyword : "";
  state.googleMapSource = state.draft.location?.confirmed ? "location" : "item";
  state.placeResults = [];
  state.locationHint = "";
  state.manualSearch = false;
  state.placeQuery = "";
  state.accountMenu = false;
  render({ restoreFocus: false, focusExpenseAmount: true });
}

async function saveCurrent() {
  if (state.savingExpense) return;
  const form = root.querySelector("#expense-form");
  const values = new FormData(form);
  const draft = { ...state.draft,
    amount: String(values.get("amount") || "").trim(), occurredAt: String(values.get("occurredAt") || ""),
    categoryId: String(values.get("categoryId") || ""), merchantName: String(values.get("merchantName") || "").trim(), note: String(values.get("note") || ""),
  };
  const occurredAt = parseTaipeiDate(draft.occurredAt);
  const errors = validateExpense({ ...draft, occurredAt });
  const category = categoryFor(draft.categoryId);
  if (category && !category.isActive && !state.data.expenses.some((expense) => expense.id === draft.id && expense.categoryId === category.id)) errors.categoryId = "請選擇使用中的分類。";
  if (Object.keys(errors).length) { state.draft = draft; state.formErrors = errors; render({ restoreFocus: false }); root.querySelector("#expense-amount")?.focus({ preventScroll: true }); return; }
  state.savingExpense = true;
  const expenseId = draft.id || `exp-${crypto.randomUUID()}`;
  if (draft.location?.confirmed && (draft.locationName || draft.location.merchantName || draft.location.label)) {
    state.draft = draft;
    state.locationHint = "";
    render({ restoreFocus: false });
  }
  try {
    await ensureExpenseLocationCoordinates(draft, expenseId);
    const now = new Date().toISOString();
    const { locationName: draftLocationName, ...persistableDraft } = draft;
    const locationName = String(draftLocationName || draft.location?.merchantName || draft.location?.label || "").trim();
    const confirmedLocation = draft.location?.confirmed && locationName && hasCoordinates(draft.location) ? {
      lat: Number(draft.location.lat), lng: Number(draft.location.lng), label: locationName,
      address: draft.location.address || "", confirmed: true, merchantName: locationName,
      placeId: draft.location.placeId || null,
    } : null;
    const document = { ...persistableDraft, id: expenseId, amount: Number(draft.amount), currency: "TWD", occurredAt, merchantName: draft.merchantName || null,
      location: confirmedLocation, placeId: confirmedLocation?.placeId || null,
      note: draft.note || "", updatedAt: now, createdAt: draft.createdAt || now };
    if (draft.id) state.data.expenses = state.data.expenses.map((expense) => expense.id === draft.id ? document : expense);
    else state.data.expenses.push(document);
    if (!await persistData()) return;
    state.modal = null; state.draft = null;
    toast(draft.id ? "消費紀錄已更新，分析資料已重新計算。" : "消費已儲存，首頁與分析資料已更新。");
    render({ restoreFocus: false });
  } finally {
    state.savingExpense = false;
  }
}

async function updateStateAndRender(message, type = "success") {
  if (!await persistData()) return;
  state.modal = null;
  render({ restoreFocus: false });
  if (message) toast(message, type);
}

function openSettings() { state.view = "settings"; state.accountMenu = false; state.modal = null; render({ restoreFocus: false }); }

async function activateAction(action, target) {
  switch (action) {
    case "googleLogin":
      if (!state.firebaseAuth) { toast("Firebase 登入服務尚未載入，請重新整理頁面後再試。", "error"); break; }
      state.pendingGoogleSignIn = true;
      try {
        const credential = await state.firebaseAuth.signInWithGoogle();
        if (credential?.user) await syncFirebaseUser(credential.user);
      }
      catch (error) { state.pendingGoogleSignIn = false; if (error?.code !== "auth/popup-closed-by-user") toast(firebaseAuthErrorMessage(error), "error"); }
      break;
    case "retryCloudData":
      if (state.firebaseUser) await syncFirebaseUser(state.firebaseUser);
      break;
    case "openDemoAccounts":
      state.modal = { type: "accountPicker" };
      render({ restoreFocus: false });
      break;
    case "closeModal": state.modal = null; state.formErrors = {}; render({ restoreFocus: false }); break;
    case "chooseAccount":
      state.user = await mockService.signIn(target.dataset.uid); state.dataService = mockService; await reloadData();
      state.view = "dashboard"; state.period = "month"; state.modal = null; render({ restoreFocus: false });
      toast(`已進入 ${state.user.name} 的獨立示範帳本。`); break;
    case "navigate": {
      state.view = target.dataset.view;
      if (state.view === "map") state.mapTab = target.dataset.mapTab === "movement" ? "movement" : "places";
      state.modal = null; state.accountMenu = false; state.selectedPlaceId = null; render({ restoreFocus: false }); break;
    }
    case "mapTab": state.mapTab = target.dataset.tab === "movement" ? "movement" : "places"; render({ restoreFocus: false }); break;
    case "newExpense": openExpense(); break;
    case "editBudget": state.modal = { type: "budget" }; render({ restoreFocus: false }); break;
    case "editExpense": { const expense = state.data.expenses.find((item) => item.id === target.dataset.id); if (expense) openExpense(expense); break; }
    case "askDeleteExpense": state.modal = { type: "confirm", kind: "expense", id: target.dataset.id }; render({ restoreFocus: false }); break;
    case "confirmAction": await confirmAction(); break;
    case "signOut":
      stopTrackWatch();
      if (state.user?.authProvider === "google") {
        try { await state.firebaseAuth.signOutCurrentUser(); }
        catch (error) { toast(`登出失敗：${error.message}`, "error"); }
      } else {
        await mockService.signOut(); state.user = null; state.data = null; state.lastSavedData = null; state.dataService = mockService; state.view = "dashboard"; state.modal = null; state.accountMenu = false; state.activeTrack = null; render({ restoreFocus: false }); toast("已登出示範帳號。", "info");
      }
      break;
    case "accountMenu": state.accountMenu = !state.accountMenu; render({ restoreFocus: false }); break;
    case "period": state.period = target.dataset.period; if (state.period === "custom" && (!state.customStart || !state.customEnd)) { const today = new Date(); state.customEnd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(today); state.customStart = state.customEnd.slice(0, 8) + "01"; } render(); break;
    case "clearExpenseFilters": state.expenseFilters = { query: "", categoryId: "", start: "", end: "" }; render({ restoreFocus: false }); break;
    case "toggleManualSearch": state.manualSearch = !state.manualSearch; state.placeResults = []; state.placeQuery = ""; state.locationHint = ""; render({ restoreFocus: false }); break;
    case "searchPlaces": {
      const query = String(state.placeQuery || root.querySelector("#expense-merchant")?.value || "").trim();
      updateGoogleMapPreview(query, { immediate: true, source: "search" });
      if (!query) { state.locationHint = "請輸入商家名稱或地址。"; render({ restoreFocus: false }); break; }
      state.locationHint = "正在搜尋 OpenStreetMap 地點⋯"; render({ restoreFocus: false });
      try {
        state.placeResults = await searchPlaces(query);
        state.locationHint = state.placeResults.length ? "選取地點後才會確認並保存；也可使用清單底部的自訂地點備案。" : "找不到開源地圖地點；可使用清單底部的自訂地點備案。";
      } catch (error) { state.placeResults = []; state.locationHint = error.message; }
      render({ restoreFocus: false }); break;
    }
    case "confirmCustomPlace": {
      const placeName = String(target.dataset.query || state.placeQuery || "").trim();
      if (!placeName || !state.draft) break;
      state.draft.location = { label: placeName, merchantName: placeName, address: "", placeId: null, confirmed: true };
      state.draft.locationName = placeName;
      state.draft.placeId = null;
      state.googleMapKeyword = placeName;
      state.googlePlaceAppliedQuery = placeName;
      state.googleMapSource = "location";
      state.placeResults = []; state.manualSearch = false; state.placeQuery = "";
      state.locationHint = "";
      render({ restoreFocus: false }); break;
    }
    case "confirmGooglePlace": {
      const previewKeyword = String(target.dataset.query || root.querySelector("#expense-google-map-preview")?.dataset.query || state.googleMapKeyword || root.querySelector('[data-filter="placeQuery"]')?.value || root.querySelector("#expense-merchant")?.value || "").trim();
      if (!state.draft) break;
      if (!previewKeyword) { toast("請先輸入項目名稱或地點關鍵字，再選擇地點。", "error"); break; }
      const selectedLocation = state.draft.location;
      const preserveCoordinates = hasCoordinates(selectedLocation) && state.googleMapSource === "location" && state.draft.locationName;
      const placeName = preserveCoordinates ? state.draft.locationName : previewKeyword;
      if (preserveCoordinates) {
        selectedLocation.confirmed = true;
      } else {
        state.draft.location = { label: placeName, merchantName: placeName, address: "", placeId: null, confirmed: true };
      }
      state.draft.locationName = placeName;
      state.draft.placeId = state.draft.location?.placeId || null;
      state.placeResults = []; state.manualSearch = false; state.placeQuery = "";
      state.googleMapKeyword = [state.draft.location?.address, placeName].filter(Boolean).join(" ");
      state.googlePlaceAppliedQuery = state.googleMapKeyword;
      state.googleMapSource = "location";
      state.locationHint = "";
      render({ restoreFocus: false });
      break;
    }
    case "confirmPlace": {
      const place = state.placeResults[Number(target.dataset.index)]; if (!place) break;
      const placeName = String(place.merchantName || place.address || "").trim();
      if (!placeName) break;
      const mappedCategory = suggestedCategory(state.data.categories, place.categoryName);
      state.draft.location = { lat: place.lat, lng: place.lng, label: placeName, address: place.address, merchantName: placeName, placeId: place.placeId, confirmed: true };
      state.draft.locationName = placeName;
      if (mappedCategory) state.draft.categoryId = mappedCategory.id;
      state.googleMapKeyword = [place.address, placeName].filter(Boolean).join(" ");
      state.googlePlaceAppliedQuery = state.googleMapKeyword;
      state.googleMapSource = "location";
      state.placeResults = []; state.manualSearch = false; state.placeQuery = ""; state.locationHint = ""; render({ restoreFocus: false }); break;
    }
    case "clearPlace": state.draft.location = null; state.draft.locationName = ""; state.draft.placeId = null; state.googleMapKeyword = state.draft.merchantName || ""; state.googlePlaceAppliedQuery = ""; state.googleMapSource = "item"; state.locationHint = "已移除確認地點；這筆消費仍可照常儲存。"; render({ restoreFocus: false }); break;
    case "selectMapPlace": state.selectedPlaceId = target.dataset.id; render({ restoreFocus: false }); break;
    case "viewRoute": state.selectedRouteId = target.dataset.id; render({ restoreFocus: false }); root.querySelector(".saved-route-map")?.scrollIntoView({ behavior: "smooth", block: "center" }); break;
    case "clearRouteSelection": state.selectedRouteId = null; render({ restoreFocus: false }); break;
    case "newCategory": state.modal = { type: "category" }; render({ restoreFocus: false }); break;
    case "editCategory": state.modal = { type: "category", categoryId: target.dataset.id }; render({ restoreFocus: false }); break;
    case "archiveCategory": {
      const category = categoryFor(target.dataset.id); if (!category) break;
      category.isActive = false; category.updatedAt = new Date().toISOString(); await updateStateAndRender(`「${category.name}」已封存，歷史紀錄仍會保留。`); break;
    }
    case "askDeleteCategory": state.modal = { type: "confirm", kind: "category", id: target.dataset.id }; render({ restoreFocus: false }); break;
    case "askDeleteTrack": state.modal = { type: "confirm", kind: "track", id: target.dataset.id }; render({ restoreFocus: false }); break;
    case "startTrack": await startTrack(); break;
    case "refreshTrackPosition": await refreshTrackPosition(); break;
    case "resumeTrack": await resumeTrack(); break;
    case "finishTrack": finishTrack(); break;
    case "saveTrack": await saveTrack(); break;
    case "discardTrack": stopTrackWatch(); state.activeTrack = null; state.trackSummary = null; render({ restoreFocus: false }); toast("本次未保存的移動記錄已放棄。", "info"); break;
    case "scrollToTracker": root.querySelector("#tracker")?.scrollIntoView({ behavior: "smooth", block: "center" }); break;
    default: break;
  }
}

async function confirmAction() {
  const modal = state.modal;
  if (modal.kind === "expense") {
    state.data.expenses = state.data.expenses.filter((expense) => expense.id !== modal.id);
    await updateStateAndRender("消費紀錄已永久刪除，清單與分析已同步更新。");
  } else if (modal.kind === "track") {
    state.data.movementSessions = state.data.movementSessions.filter((session) => session.id !== modal.id);
    await updateStateAndRender("路線與所有位置點已一併刪除。");
  } else if (modal.kind === "category") {
    const category = categoryFor(modal.id);
    if (!category || state.data.expenses.some((expense) => expense.categoryId === category.id)) { toast("這個分類已有消費紀錄，請封存以保留歷史關聯。", "error"); state.modal = null; render({ restoreFocus: false }); return; }
    state.data.categories = state.data.categories.filter((item) => item.id !== modal.id);
    await updateStateAndRender("分類已刪除。");
  }
}

async function saveCategory() {
  const name = new FormData(root.querySelector("#category-form")).get("name").trim();
  if (!name) { toast("請輸入分類名稱。", "error"); return; }
  if (name.length > 24) { toast("分類名稱最多 24 個字元。", "error"); return; }
  const existing = state.data.categories.find((item) => item.name.trim().toLowerCase() === name.toLowerCase() && item.id !== state.modal.categoryId);
  if (existing) { toast("分類名稱不可重複（不分大小寫）。", "error"); return; }
  const editing = Boolean(state.modal.categoryId);
  let oldName = "";
  if (editing) {
    const category = categoryFor(state.modal.categoryId); oldName = category.name;
    category.name = name; category.updatedAt = new Date().toISOString();
  } else {
    state.data.categories.push({ id: `cat-${crypto.randomUUID()}`, name, isDefault: false, isActive: true, sortOrder: state.data.categories.length, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  }
  if (!await persistData()) return;
  toast(editing ? `「${oldName}」已重新命名為「${name}」，歷史紀錄關聯已保留。` : `已新增「${name}」分類。`);
  state.modal = null; render({ restoreFocus: false });
}

async function startTrack() {
  if (state.activeTrack || state.trackSummary) { toast("請先完成或放棄目前這段移動記錄。", "error"); return; }
  const type = root.querySelector("#activity-type")?.value;
  if (type !== "commute" && type !== "personal") { toast("請先選擇通勤或個人移動。", "error"); return; }
  const startedAt = new Date().toISOString();
  const id = `session-${crypto.randomUUID()}`;
  state.trackStartError = "";
  state.activeTrack = { id, activityType: type, status: "acquiring", startedAt, points: [] };
  state.trackSummary = null; render({ restoreFocus: false });
  try {
    const position = await getCurrentPosition();
    if (state.activeTrack?.id !== id || state.activeTrack.status !== "acquiring") return;
    appendTrackPosition(position);
    if (document.hidden) {
      state.activeTrack.status = "interrupted";
      state.activeTrack.interruptedAt = new Date().toISOString();
      return;
    }
    state.activeTrack.status = "recording";
    startTrackWatch(id);
    render({ restoreFocus: false });
    toast("已開始前景 GPS 記錄。", "success");
  } catch (error) {
    if (state.activeTrack?.id !== id) return;
    state.activeTrack = null;
    state.trackStartError = error.message;
    render({ restoreFocus: false });
    toast(error.message, "error");
  }
}

function appendTrackPosition(position) {
  const active = state.activeTrack;
  if (!active) return;
  const recordedAt = new Date(position.timestamp).toISOString();
  const previous = active.points.at(-1);
  if (previous && recordedAt === previous.recordedAt) return;
  if (previous && new Date(recordedAt) - new Date(previous.recordedAt) < 8000
    && haversineMeters(previous.location, { lat: position.lat, lng: position.lng }) < 4) return;
  active.points.push({
    sequence: active.points.length,
    location: { lat: position.lat, lng: position.lng },
    recordedAt,
    accuracyMeters: position.accuracy,
  });
  active.lastAccuracyMeters = position.accuracy;
  state.currentLocation = { lat: position.lat, lng: position.lng };
}

function startTrackWatch(activeId) {
  stopTrackWatch();
  try {
    state.trackingWatchId = watchCurrentPosition((position) => {
      if (!state.activeTrack || state.activeTrack.id !== activeId || state.activeTrack.status !== "recording") return;
      appendTrackPosition(position);
      const now = Date.now();
      if (now - state.lastTrackRenderAt >= 4000) {
        state.lastTrackRenderAt = now;
        render({ restoreFocus: false });
      }
    }, (error) => {
      if (!state.activeTrack || state.activeTrack.id !== activeId) return;
      stopTrackWatch();
      state.activeTrack.status = "interrupted";
      state.activeTrack.lastError = error.message;
      render({ restoreFocus: false });
      toast(error.message, "error");
    });
  } catch (error) {
    state.activeTrack.status = "interrupted";
    state.activeTrack.lastError = error.message;
    render({ restoreFocus: false });
  }
}

function stopTrackWatch() {
  if (state.trackingWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(state.trackingWatchId);
  state.trackingWatchId = null;
}

async function refreshTrackPosition() {
  if (!state.activeTrack || state.activeTrack.status !== "recording") return;
  try {
    appendTrackPosition(await getCurrentPosition());
    state.lastTrackRenderAt = Date.now();
    render({ restoreFocus: false });
    toast("已更新 GPS 位置。", "success");
  } catch (error) { toast(error.message, "error"); }
}

async function resumeTrack() {
  if (!state.activeTrack || state.activeTrack.status !== "interrupted") return;
  const activeId = state.activeTrack.id;
  try {
    const position = await getCurrentPosition();
    if (state.activeTrack?.id !== activeId) return;
    if (document.hidden) { state.activeTrack.lastError = "請回到此頁前景後，再繼續 GPS 記錄。"; return; }
    appendTrackPosition(position);
    state.activeTrack.status = "recording";
    state.activeTrack.lastError = "";
    startTrackWatch(activeId);
    render({ restoreFocus: false });
    toast("已恢復 GPS 前景記錄；中斷期間沒有位置點。", "info");
  } catch (error) {
    state.activeTrack.lastError = error.message;
    render({ restoreFocus: false });
    toast(error.message, "error");
  }
}

function finishTrack() {
  const active = state.activeTrack;
  if (!active) return;
  if (active.status === "acquiring") { toast("請先完成首次定位，再結束記錄。", "info"); return; }
  stopTrackWatch();
  active.status = "completed";
  const result = calculateTrack(active.points);
  const endedAt = new Date().toISOString();
  const durationSeconds = Math.max(0, Math.round((new Date(endedAt) - new Date(active.startedAt)) / 1000));
  state.trackSummary = { ...structuredClone(active), ...result, durationSeconds, usablePointCount: result.usablePoints.length, endedAt };
  state.activeTrack = null;
  render({ restoreFocus: false });
  if (!result.distanceAvailable) toast("有效 GPS 點不足，請在前景持續移動後再保存路線。", "error");
}

async function saveTrack() {
  const summary = state.trackSummary;
  if (!summary?.distanceAvailable) return;
  const session = { id: summary.id, activityType: summary.activityType, status: "completed", startedAt: summary.startedAt,
    endedAt: summary.endedAt, durationSeconds: summary.durationSeconds, distanceMeters: summary.distanceMeters,
    points: summary.points, pointCount: summary.points.length, createdAt: summary.startedAt, updatedAt: new Date().toISOString() };
  state.data.movementSessions.push(session);
  if (!await persistData()) return;
  state.trackSummary = null; render({ restoreFocus: false }); toast("移動路線已保存，期間統計已更新。");
}

function saveMonthlyBudget() {
  const budget = Number(new FormData(root.querySelector("#budget-form")).get("budget"));
  if (!Number.isSafeInteger(budget) || budget <= 0) { toast("請輸入大於 0 的整數預算。", "error"); return; }
  try { localStorage.setItem(monthlyBudgetKey(), String(budget)); }
  catch { toast("無法儲存預算，請確認瀏覽器允許使用本機儲存。", "error"); return; }
  state.modal = null;
  render({ restoreFocus: false });
  toast("本月預算已更新。");
}

root.addEventListener("click", async (event) => {
  const actionNode = event.target.closest("[data-action]");
  const dialog = event.target.closest("[data-stop-click]");
  const clickInsideModal = actionNode?.dataset.action === "closeModal" && dialog && actionNode.contains(dialog);
  if (actionNode && !clickInsideModal) { event.preventDefault(); await activateAction(actionNode.dataset.action, actionNode); return; }
});

root.addEventListener("submit", async (event) => {
  if (event.target.id === "expense-form") { event.preventDefault(); await saveCurrent(); }
  if (event.target.id === "category-form") { event.preventDefault(); await saveCategory(); }
  if (event.target.id === "budget-form") { event.preventDefault(); saveMonthlyBudget(); }
});

root.addEventListener("input", (event) => {
  const target = event.target;
  if (target.id === "expense-amount" && state.draft) state.draft.amount = target.value;
  if (target.id === "expense-date" && state.draft) state.draft.occurredAt = target.value;
  if (target.id === "expense-merchant" && state.draft) {
    state.draft.merchantName = target.value;
    if (!state.draft.location?.confirmed) updateGoogleMapPreview(target.value || state.placeQuery || "", { source: "item" });
  }
  if (target.id === "expense-note") {
    if (state.draft) state.draft.note = target.value;
    const count = root.querySelector(".label-with-count small");
    if (count) count.textContent = `${target.value.length} / 500`;
  }
  if (target.dataset.filter === "expenseQuery") { state.expenseFilters.query = target.value; render(); }
  if (target.dataset.filter === "customStart") { state.customStart = target.value; render(); }
  if (target.dataset.filter === "customEnd") { state.customEnd = target.value; render(); }
  if (target.dataset.filter === "placeQuery") {
    state.placeQuery = target.value;
    updateGoogleMapPreview(target.value || root.querySelector("#expense-merchant")?.value || "", { source: "search" });
  }
  if (target.dataset.filter === "placeName" && state.draft) {
    state.draft.locationName = target.value.trim();
    if (state.draft.location) {
      state.draft.location.merchantName = target.value.trim() || null;
      state.draft.location.label = target.value.trim() || state.draft.location.address || "已選取地點";
    }
    updateGoogleMapPreview([state.draft.location?.address, target.value].filter(Boolean).join(" "), { source: "location" });
  }
});

root.addEventListener("change", async (event) => {
  const target = event.target;
  const filter = target.dataset.filter;
  if (target.name === "categoryId") state.draft.categoryId = target.value;
  if (target.id === "expense-amount" && state.draft) state.draft.amount = target.value;
  if (target.id === "expense-date" && state.draft) state.draft.occurredAt = target.value;
  if (filter === "customStart") state.customStart = target.value;
  if (filter === "customEnd") state.customEnd = target.value;
  if (filter === "expenseCategory") state.expenseFilters.categoryId = target.value;
  if (filter === "expenseStart") state.expenseFilters.start = target.value;
  if (filter === "expenseEnd") state.expenseFilters.end = target.value;
  if (filter === "movementType") state.movementFilters.type = target.value;
  if (filter === "movementStart") state.movementFilters.start = target.value;
  if (filter === "movementEnd") state.movementFilters.end = target.value;
  if (filter?.startsWith("expense") || filter?.startsWith("movement") || filter === "customStart" || filter === "customEnd") render();
});

document.addEventListener("visibilitychange", () => {
  if (!state.activeTrack) return;
  if (document.hidden && ["recording", "acquiring"].includes(state.activeTrack.status)) {
    stopTrackWatch();
    state.activeTrack.status = "interrupted";
    state.activeTrack.interruptedAt = new Date().toISOString();
  } else if (!document.hidden && state.activeTrack.status === "interrupted") {
    render({ restoreFocus: false });
    toast("頁面離開前景，記錄已中斷。請選擇繼續、結束或放棄。", "info");
  }
});

window.addEventListener("pagehide", () => {
  if (state.activeTrack?.status === "recording") state.activeTrack.status = "interrupted";
  stopTrackWatch();
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n" && state.user) { event.preventDefault(); openExpense(); }
  if (event.key === "Escape" && state.modal) { state.modal = null; render({ restoreFocus: false }); }
});

async function boot() {
  state.users = await mockService.getUsers();
  render({ restoreFocus: false });
  try {
    state.firebaseAuth = await import("./firebase-auth.js?v=20261211b");
    state.firebaseAuth.observeAuthState(
      (firebaseUser) => { void syncFirebaseUser(firebaseUser); },
      (error) => { state.authReady = true; render({ restoreFocus: false }); toast(firebaseAuthErrorMessage(error), "error"); },
    );
  } catch (error) {
    state.authReady = true;
    render({ restoreFocus: false });
    toast("Firebase 登入服務載入失敗；你仍可使用示範帳號。", "error");
  }
}
boot();
