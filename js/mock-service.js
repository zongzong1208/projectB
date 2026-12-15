import { DEFAULT_CATEGORIES } from "./domain.js?v=20261204c";

const STORAGE_KEY = "life-ledger-demo-v1";
const DEMO_USERS = [
  { uid: "demo-ava", name: "林予安", email: "ava@example.com", initials: "予安" },
  { uid: "demo-wei", name: "陳子維", email: "wei@example.com", initials: "子維" },
];
const defaultCategories = () => DEFAULT_CATEGORIES.map((name, index) => ({
  id: `cat-${index + 1}`, name, isDefault: true, isActive: true, sortOrder: index, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
}));
const sampleTime = (dayOffset, hour = 12, minute = 15) => {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const v = Object.fromEntries(p.filter((x) => x.type !== "literal").map((x) => [x.type, Number(x.value)]));
  return new Date(Date.UTC(v.year, v.month - 1, v.day, hour - 8, minute)).toISOString();
};
const loc = (lat, lng, label) => ({ lat, lng, label });
const seedState = (uid) => {
  const categories = defaultCategories();
  const ids = Object.fromEntries(categories.map((c) => [c.name, c.id]));
  const expenses = uid === "demo-ava" ? [
    ["exp-1", 185, -1, 12, 12, "鼎泰豐 101 店", "餐飲", loc(25.0338352, 121.5644995, "鼎泰豐 101 店・台北市信義區市府路 45 號"), "午餐定食"],
    ["exp-2", 45, -1, 8, 42, "捷運市政府站 4 號出口", "交通", loc(25.04146, 121.56731, "捷運市政府站 4 號出口・台北市信義區忠孝東路五段 71 巷")],
    ["exp-3", 320, -2, 19, 10, "松山文創園區 1 號倉庫", "購物", loc(25.04503, 121.55951, "松山文創園區 1 號倉庫・台北市信義區菸廠路")],
    ["exp-4", 120, -3, 9, 5, "臺北小巨蛋", "餐飲", loc(25.0506985, 121.5501221, "臺北小巨蛋・台北市松山區敦化北路"), "燕麥拿鐵"],
    ["exp-5", 260, -4, 20, 25, "家樂福桂林店", "生活", loc(25.0379075, 121.5058607, "家樂福桂林店・台北市萬華區桂林路 1 號"), "日用品"],
    ["exp-6", 90, -6, 14, 0, "華山 1914 文化創意產業園區", "娛樂", loc(25.0446089, 121.5291829, "華山 1914 文化創意產業園區・台北市中正區八德路一段 1 號")],
    ["exp-7", 110, -8, 8, 20, "阜杭豆漿", "餐飲", loc(25.0442057, 121.5247742, "阜杭豆漿・台北市中正區忠孝東路一段 108 號")],
    ["exp-8", 180, -11, 17, 50, "臺大醫院", "醫療", loc(25.0416464, 121.5161808, "臺大醫院・台北市中正區公園路 52 號")],
    ["exp-9", 75, -16, 13, 35, "臺北車站", "交通", loc(25.0477214, 121.5171151, "臺北車站・台北市中正區北平西路 3 號")],
  ] : [
    ["exp-b1", 210, -1, 13, 0, "巷口麵店", "餐飲", loc(25.0478, 121.5170, "台北市中正區")],
    ["exp-b2", 60, -2, 7, 55, "台北車站", "交通", loc(25.0479, 121.5171, "台北市中正區")],
    ["exp-b3", 450, -4, 18, 22, "城中市場", "購物", null],
  ];
  const expenseDocs = expenses.map(([id, amount, offset, hour, minute, merchantName, category, location, note]) => ({
    id, amount, currency: "TWD", occurredAt: sampleTime(offset, hour, minute), categoryId: ids[category], merchantName, placeId: location ? `mock-${id}` : null,
    location: location ? { lat: location.lat, lng: location.lng, label: location.label, confirmed: true } : null, note: note || "", createdAt: sampleTime(offset, hour, minute), updatedAt: sampleTime(offset, hour, minute),
  }));
  const movementSessions = uid === "demo-ava" ? [
    { id: "trip-1", activityType: "commute", status: "completed", startedAt: sampleTime(-1, 8, 0), endedAt: sampleTime(-1, 8, 28), durationSeconds: 1680, distanceMeters: 1420, points: [
      { sequence: 0, location: { lat: 25.0412, lng: 121.5654 }, recordedAt: sampleTime(-1, 8, 0), accuracyMeters: 12 },
      { sequence: 1, location: { lat: 25.037, lng: 121.570 }, recordedAt: sampleTime(-1, 8, 12), accuracyMeters: 16 },
      { sequence: 2, location: { lat: 25.032, lng: 121.574 }, recordedAt: sampleTime(-1, 8, 28), accuracyMeters: 14 },
    ] },
    { id: "trip-2", activityType: "personal", status: "completed", startedAt: sampleTime(-5, 16, 5), endedAt: sampleTime(-5, 16, 42), durationSeconds: 2220, distanceMeters: 2380, points: [
      { sequence: 0, location: { lat: 25.0447, lng: 121.5603 }, recordedAt: sampleTime(-5, 16, 5), accuracyMeters: 10 },
      { sequence: 1, location: { lat: 25.039, lng: 121.565 }, recordedAt: sampleTime(-5, 16, 20), accuracyMeters: 12 },
      { sequence: 2, location: { lat: 25.034, lng: 121.571 }, recordedAt: sampleTime(-5, 16, 42), accuracyMeters: 11 },
    ] },
  ] : [];
  return {
    profile: { displayName: uid === "demo-ava" ? "林予安" : "陳子維", currency: "TWD", locationAssistEnabled: true },
    categories, expenses: expenseDocs, movementSessions,
  };
};

const emptyState = (displayName = "我的帳本") => ({
  profile: { displayName: displayName || "我的帳本", currency: "TWD", locationAssistEnabled: true },
  categories: defaultCategories(), expenses: [], movementSessions: [],
});

const demoPlaceCorrections = {
  "exp-1": ["小巷日和", "鼎泰豐 101 店", 25.0338352, 121.5644995, "台北市信義區市府路 45 號"],
  "exp-2": ["捷運市政府站", "捷運市政府站 4 號出口", 25.04146, 121.56731, "台北市信義區忠孝東路五段 71 巷"],
  "exp-3": ["誠品生活松菸", "松山文創園區 1 號倉庫", 25.04503, 121.55951, "台北市信義區菸廠路"],
  "exp-4": ["路易莎咖啡", "臺北小巨蛋", 25.0506985, 121.5501221, "台北市松山區敦化北路"],
  "exp-5": ["家樂福超市", "家樂福桂林店", 25.0379075, 121.5058607, "台北市萬華區桂林路 1 號"],
  "exp-6": ["華山 1914 文創園區", "華山 1914 文化創意產業園區", 25.0446089, 121.5291829, "台北市中正區八德路一段 1 號"],
  "exp-7": ["早餐研究所", "阜杭豆漿", 25.0442057, 121.5247742, "台北市中正區忠孝東路一段 108 號"],
  "exp-8": ["生活藥局", "臺大醫院", 25.0416464, 121.5161808, "台北市中正區公園路 52 號"],
  "exp-9": ["市區公車", "臺北車站", 25.0477214, 121.5171151, "台北市中正區北平西路 3 號"],
};

function migrateDemoPlaces(data) {
  let changed = false;
  for (const expense of data.expenses || []) {
    const correction = demoPlaceCorrections[expense.id];
    if (!correction || expense.merchantName !== correction[0]) continue;
    const [, merchantName, lat, lng, address] = correction;
    expense.merchantName = merchantName;
    expense.placeId = null;
    expense.location = { lat, lng, label: merchantName, address, confirmed: true };
    changed = true;
  }
  return changed;
}

function readDatabase() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
  catch { return {}; }
}
function writeDatabase(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export const mockService = {
  getStored(uid) {
    const db = readDatabase();
    return db[uid] ? structuredClone(db[uid]) : null;
  },
  async getUsers() { return DEMO_USERS.map((user) => ({ ...user })); },
  async signIn(uid) {
    if (!DEMO_USERS.some((user) => user.uid === uid)) throw new Error("找不到這個示範帳號。");
    return DEMO_USERS.find((user) => user.uid === uid);
  },
  async signOut() { return true; },
  async load(uid, identity = {}) {
    if (!uid) throw new Error("請先登入帳號。");
    const db = readDatabase();
    if (!db[uid]) {
      const demoUser = DEMO_USERS.find((user) => user.uid === uid);
      db[uid] = demoUser ? seedState(uid) : emptyState(identity.displayName);
    } else if (DEMO_USERS.some((user) => user.uid === uid) && migrateDemoPlaces(db[uid])) {
      writeDatabase(db);
    } else if (!DEMO_USERS.some((user) => user.uid === uid) && identity.displayName) {
      db[uid].profile.displayName = identity.displayName;
    }
    writeDatabase(db);
    return structuredClone(db[uid]);
  },
  async save(uid, state) {
    if (!uid) throw new Error("無法儲存未登入帳號的資料。");
    const db = readDatabase();
    db[uid] = structuredClone(state);
    writeDatabase(db);
    return true;
  },
  async suggestPlaces(query = "", center = { lat: 25.0412, lng: 121.5654 }) {
    const fixtures = [
      { placeId: "place-cafe", merchantName: "松露小日子咖啡", categoryName: "餐飲", lat: center.lat + .0017, lng: center.lng - .0009, address: "台北市信義區松仁路 18 號" },
      { placeId: "place-mart", merchantName: "城市選物商店", categoryName: "購物", lat: center.lat - .0012, lng: center.lng + .0018, address: "台北市信義區松高路 12 號" },
      { placeId: "place-food", merchantName: "好好食堂", categoryName: "餐飲", lat: center.lat + .0008, lng: center.lng + .0022, address: "台北市信義區忠孝東路 5 段" },
    ];
    const normalizedQuery = String(query).trim().toLocaleLowerCase("zh-TW");
    return fixtures
      .filter((place) => !normalizedQuery || `${place.merchantName} ${place.address}`.toLocaleLowerCase("zh-TW").includes(normalizedQuery))
      .slice(0, 3);
  },
};
