export const DEFAULT_CATEGORIES = ["餐飲", "交通", "購物", "生活", "娛樂", "醫療", "教育", "其他"];
export const CATEGORY_COLORS = {
  餐飲: "#d97757", 交通: "#5c8fbb", 購物: "#a178c8", 生活: "#6d9b76",
  娛樂: "#d59b42", 醫療: "#cd6f7a", 教育: "#5fa7a1", 其他: "#819087",
};
export function suggestedCategory(categories, suggestedName) {
  return categories.find((category) => category.isActive && category.name === suggestedName)
    || categories.find((category) => category.isActive && category.name === "其他")
    || categories.find((category) => category.isActive)
    || null;
}
const TAIPEI_OFFSET = 8 * 60 * 60 * 1000;

export const pad2 = (value) => String(value).padStart(2, "0");
export function taipeiParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map(({ type, value }) => [type, Number(value)]));
}
export function toTaipeiInput(date = new Date()) {
  const p = taipeiParts(date);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`;
}
export function parseTaipeiInput(value) {
  if (!value || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null;
  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const stamp = Date.UTC(year, month - 1, day, hour, minute) - TAIPEI_OFFSET;
  const check = new Date(stamp + TAIPEI_OFFSET);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59) return null;
  return new Date(stamp).toISOString();
}
export function parseTaipeiDate(value) {
  if (!value || !/^\d{4}-\d\d-\d\d$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return dateStartTaipei(value).toISOString();
}
export function formatDateTime(iso, includeTime = true) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}),
  }).format(new Date(iso));
}
export function inputDateValue(date) {
  const p = taipeiParts(date);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}
export function dateStartTaipei(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const value = Date.UTC(year, month - 1, day) - TAIPEI_OFFSET;
  return new Date(value);
}
function addCalendarDays(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return `${result.getUTCFullYear()}-${pad2(result.getUTCMonth() + 1)}-${pad2(result.getUTCDate())}`;
}
export function periodBounds(period, customStart, customEnd, now = new Date()) {
  const today = inputDateValue(now);
  if (period === "custom") {
    if (!customStart || !customEnd || customStart > customEnd) return { valid: false, start: null, end: null };
    return { valid: true, start: dateStartTaipei(customStart), end: dateStartTaipei(addCalendarDays(customEnd, 1)), label: `${customStart} 至 ${customEnd}` };
  }
  if (period === "week") {
    const d = new Date(`${today}T00:00:00Z`);
    const mondayOffset = (d.getUTCDay() + 6) % 7;
    const monday = addCalendarDays(today, -mondayOffset);
    const nextMonday = addCalendarDays(monday, 7);
    return { valid: true, start: dateStartTaipei(monday), end: dateStartTaipei(nextMonday), label: "本週（週一至週日）" };
  }
  const p = taipeiParts(now);
  const first = `${p.year}-${pad2(p.month)}-01`;
  const next = p.month === 12 ? `${p.year + 1}-01-01` : `${p.year}-${pad2(p.month + 1)}-01`;
  return { valid: true, start: dateStartTaipei(first), end: dateStartTaipei(next), label: `${p.year} 年 ${p.month} 月` };
}
export function inBounds(iso, bounds) {
  const time = new Date(iso).getTime();
  return bounds.valid && time >= bounds.start.getTime() && time < bounds.end.getTime();
}
export function money(amount) {
  return `NT$ ${new Intl.NumberFormat("zh-TW").format(amount || 0)}`;
}
export function validateExpense(input) {
  const errors = {};
  const amount = Number(input.amount);
  if (!String(input.amount ?? "").trim()) errors.amount = "請輸入消費金額。";
  else if (!Number.isInteger(amount) || amount <= 0) errors.amount = "金額需為大於 0 的整數。";
  if (!input.occurredAt) errors.occurredAt = "請選擇消費日期。";
  if (!input.categoryId) errors.categoryId = "請選擇分類。";
  if ((input.note || "").length > 500) errors.note = "備註最多 500 個字元。";
  return errors;
}
export function expenseMetrics(expenses, categories) {
  const validIds = new Set(categories.map((category) => category.id));
  const valid = expenses.filter((expense) => validIds.has(expense.categoryId));
  const total = valid.reduce((sum, expense) => sum + expense.amount, 0);
  const categoryTotals = categories.map((category) => {
    const amount = valid.filter((expense) => expense.categoryId === category.id).reduce((sum, expense) => sum + expense.amount, 0);
    return { ...category, amount, count: valid.filter((expense) => expense.categoryId === category.id).length, percent: total ? amount / total * 100 : 0 };
  }).filter((category) => category.amount > 0).sort((a, b) => b.amount - a.amount);
  return { total, count: valid.length, categoryTotals, average: valid.length ? Math.round(total / valid.length) : 0 };
}
export function haversineMeters(a, b) {
  const rad = (degrees) => degrees * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
export function calculateTrack(points) {
  const usable = (Array.isArray(points) ? points : []).filter((point) => {
    const { lat, lng } = point?.location || {};
    return Number.isFinite(lat) && lat >= -90 && lat <= 90
      && Number.isFinite(lng) && lng >= -180 && lng <= 180
      && Number.isFinite(point.accuracyMeters) && point.accuracyMeters <= 100;
  }).sort((a, b) => a.sequence - b.sequence);
  let distanceMeters = 0;
  const validSegments = [];
  for (let i = 1; i < usable.length; i += 1) {
    const previous = usable[i - 1];
    const current = usable[i];
    const seconds = (new Date(current.recordedAt) - new Date(previous.recordedAt)) / 1000;
    const distance = haversineMeters(previous.location, current.location);
    if (seconds <= 0 || distance / seconds * 3.6 > 200) continue;
    distanceMeters += distance;
    validSegments.push({ from: previous, to: current, distanceMeters: distance });
  }
  return { distanceMeters, distanceAvailable: validSegments.length > 0, usablePoints: usable, validSegments };
}
export function displayKm(meters) {
  return (Math.round((meters / 1000 + Number.EPSILON) * 100) / 100).toFixed(2);
}
export function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}
