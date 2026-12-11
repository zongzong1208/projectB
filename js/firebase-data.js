import { app } from "./firebase-auth.js?v=20261211b";
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { DEFAULT_CATEGORIES } from "./domain.js?v=20261211b";

const db = getFirestore(app);
const nowIso = () => new Date().toISOString();
const timestampToIso = (value) => value?.toDate ? value.toDate().toISOString() : value;
const toTimestamp = (value, label) => {
  if (value instanceof Timestamp) return value;
  const date = new Date(value);
  if (typeof value !== "string" || !Number.isFinite(date.getTime())) throw new Error(`${label} 日期格式不正確。`);
  return Timestamp.fromDate(date);
};
const defaultCategories = () => DEFAULT_CATEGORIES.map((name, index) => ({
  id: `cat-${index + 1}`, name, isDefault: true, isActive: true, sortOrder: index,
  createdAt: nowIso(), updatedAt: nowIso(),
}));
const userRef = (uid) => doc(db, "users", uid);
const userCollection = (uid, name) => collection(db, "users", uid, name);
const snapshotRows = (snapshot) => snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
const fromDateFields = (row, fields) => Object.fromEntries(Object.entries(row).map(([key, value]) => [
  key, fields.includes(key) ? timestampToIso(value) : value,
]));
const pointDocumentId = (sequence) => `point-${String(sequence).padStart(6, "0")}`;

function categoryToDocument(category) {
  return {
    id: category.id,
    name: String(category.name).trim(),
    isDefault: Boolean(category.isDefault),
    isActive: Boolean(category.isActive),
    sortOrder: Number(category.sortOrder) || 0,
    createdAt: toTimestamp(category.createdAt || nowIso(), "分類建立時間"),
    updatedAt: serverTimestamp(),
  };
}

function expenseToDocument(expense) {
  return {
    id: expense.id,
    amount: Number(expense.amount),
    currency: "TWD",
    occurredAt: toTimestamp(expense.occurredAt, "消費時間"),
    categoryId: expense.categoryId,
    merchantName: expense.merchantName || null,
    placeId: expense.placeId || null,
    location: expense.location ? {
      lat: Number(expense.location.lat),
      lng: Number(expense.location.lng),
      label: String(expense.location.label || expense.location.address || ""),
      address: String(expense.location.address || expense.location.label || ""),
      confirmed: expense.location.confirmed === true,
      merchantName: expense.location.merchantName || null,
      placeId: expense.location.placeId || null,
    } : null,
    note: String(expense.note || ""),
    createdAt: toTimestamp(expense.createdAt || nowIso(), "紀錄建立時間"),
    updatedAt: serverTimestamp(),
  };
}

function sessionToDocuments(session) {
  const points = (session.points || []).map((point) => ({
    sequence: Number(point.sequence),
    location: { lat: Number(point.location.lat), lng: Number(point.location.lng) },
    recordedAt: toTimestamp(point.recordedAt, "定位時間"),
    accuracyMeters: Number(point.accuracyMeters),
  }));
  return {
    summary: {
      id: session.id,
      activityType: session.activityType,
      status: session.status,
      startedAt: toTimestamp(session.startedAt, "開始時間"),
      endedAt: toTimestamp(session.endedAt, "結束時間"),
      durationSeconds: Number(session.durationSeconds) || 0,
      distanceMeters: Number(session.distanceMeters) || 0,
      pointCount: points.length,
      createdAt: toTimestamp(session.createdAt || session.startedAt, "路線建立時間"),
      updatedAt: serverTimestamp(),
    },
    points,
  };
}

async function commitOperations(operations, batchSize = 450) {
  for (let offset = 0; offset < operations.length; offset += batchSize) {
    const batch = writeBatch(db);
    for (const operation of operations.slice(offset, offset + batchSize)) {
      if (operation.type === "delete") batch.delete(operation.ref);
      else batch.set(operation.ref, operation.data);
    }
    await batch.commit();
  }
}

async function deleteRoutePoints(uid, sessionId, keepIds = new Set()) {
  const pointsRef = collection(db, "users", uid, "movementSessions", sessionId, "points");
  const snapshot = await getDocs(pointsRef);
  await commitOperations(snapshot.docs
    .filter((item) => !keepIds.has(item.id))
    .map((item) => ({ type: "delete", ref: item.ref })));
}

function validateClientState(state, oldExpenseById, oldCategories) {
  const idPattern = /^[A-Za-z0-9_-]{1,128}$/;
  const categoryIds = new Set();
  const names = new Set();
  for (const category of state.categories) {
    if (!idPattern.test(category.id)) throw new Error("分類 ID 格式不正確。");
    if (categoryIds.has(category.id)) throw new Error("分類 ID 重複。");
    categoryIds.add(category.id);
    const normalizedName = String(category.name).trim().toLocaleLowerCase("zh-TW");
    if (!normalizedName || normalizedName.length > 24 || names.has(normalizedName)) throw new Error("分類名稱空白、過長或重複。");
    names.add(normalizedName);
  }
  const categoryById = new Map(state.categories.map((item) => [item.id, item]));
  for (const expense of state.expenses) {
    if (!idPattern.test(expense.id)) throw new Error("消費紀錄 ID 格式不正確。");
    const category = categoryById.get(expense.categoryId);
    if (!category) throw new Error("消費紀錄所屬分類不存在。");
    const previous = oldExpenseById.get(expense.id);
    if (!category.isActive && (!previous || previous.categoryId !== expense.categoryId)) {
      throw new Error("新增或移動消費紀錄時，請選擇啟用中的分類。");
    }
  }
  const removedCategoryIds = new Set(oldCategories.filter((item) => !categoryById.has(item.id)).map((item) => item.id));
  if (state.expenses.some((expense) => removedCategoryIds.has(expense.categoryId))) {
    throw new Error("分類仍有消費紀錄，請先移動或刪除相關紀錄。");
  }
  for (const session of state.movementSessions) {
    if (!idPattern.test(session.id) || session.status !== "completed" || !session.endedAt) {
      throw new Error("只可儲存已完成且具有結束時間的移動路線。");
    }
    if (!Array.isArray(session.points) || session.points.length < 2 || session.points.length > 5000) {
      throw new Error("路線點數量不正確。");
    }
  }
}

export const firebaseDataService = {
  async load(uid, identity = {}, legacyState = null) {
    if (!uid) throw new Error("請先登入帳號。");
    const [profileSnapshot, categorySnapshot, expenseSnapshot, sessionSnapshot] = await Promise.all([
      getDoc(userRef(uid)),
      getDocs(userCollection(uid, "categories")),
      getDocs(userCollection(uid, "expenses")),
      getDocs(userCollection(uid, "movementSessions")),
    ]);

    const profileData = profileSnapshot.exists() ? profileSnapshot.data() : null;
    const remoteCategories = snapshotRows(categorySnapshot);
    const remoteExpenses = snapshotRows(expenseSnapshot);
    const remoteSessions = snapshotRows(sessionSnapshot);

    // Import this account's existing browser data only when its Firestore account is empty.
    const localData = !profileData && !remoteCategories.length && !remoteExpenses.length && !remoteSessions.length
      ? legacyState : null;
    if (localData) {
      const migratedState = structuredClone(localData);
      migratedState.profile.createdAt ||= nowIso();
      await this.save(uid, migratedState, identity);
      return migratedState;
    }

    const categories = remoteCategories.length
      ? remoteCategories.map((row) => fromDateFields(row, ["createdAt", "updatedAt"]))
      : defaultCategories();
    const expenses = remoteExpenses.map((row) => fromDateFields(row, ["occurredAt", "createdAt", "updatedAt"]));
    const movementSessions = await Promise.all(remoteSessions.map(async (row) => {
      const pointSnapshot = await getDocs(collection(db, "users", uid, "movementSessions", row.id, "points"));
      const points = snapshotRows(pointSnapshot)
        .map((point) => fromDateFields(point, ["recordedAt"]))
        .sort((a, b) => a.sequence - b.sequence);
      return { ...fromDateFields(row, ["startedAt", "endedAt", "createdAt", "updatedAt"]), points };
    }));

    const state = {
      profile: {
        displayName: profileData?.displayName || identity.displayName || "我的帳本",
        currency: profileData?.currency || "TWD",
        locationAssistEnabled: profileData?.locationAssistEnabled !== false,
        createdAt: profileData?.createdAt ? timestampToIso(profileData.createdAt) : nowIso(),
      },
      categories,
      expenses,
      movementSessions,
    };
    if (!profileData || !remoteCategories.length) await this.save(uid, state, identity);
    return state;
  },

  async save(uid, state, identity = {}, previousState = null) {
    if (!uid) throw new Error("無法儲存未登入帳號的資料。");
    const oldCategories = previousState?.categories || [];
    const oldExpenses = previousState?.expenses || [];
    const oldSessions = previousState?.movementSessions || [];
    const oldCategoryById = new Map(oldCategories.map((item) => [item.id, item]));
    const oldExpenseById = new Map(oldExpenses.map((item) => [item.id, item]));
    const oldSessionById = new Map(oldSessions.map((item) => [item.id, item]));
    const newCategoryById = new Map(state.categories.map((item) => [item.id, item]));
    const newExpenseById = new Map(state.expenses.map((item) => [item.id, item]));
    const newSessionById = new Map(state.movementSessions.map((item) => [item.id, item]));
    validateClientState(state, oldExpenseById, oldCategories);

    const profile = {
      displayName: String(identity.displayName || state.profile.displayName || "我的帳本").slice(0, 120),
      email: String(identity.email || "").slice(0, 320),
      photoURL: String(identity.photoURL || "").slice(0, 2048),
      currency: "TWD",
      locationAssistEnabled: state.profile.locationAssistEnabled !== false,
      createdAt: toTimestamp(state.profile.createdAt || nowIso(), "帳號建立時間"),
      updatedAt: serverTimestamp(),
    };

    const categoryOperations = [{ type: "set", ref: userRef(uid), data: profile }];
    for (const category of state.categories) {
      const old = oldCategoryById.get(category.id);
      if (!old || JSON.stringify(old) !== JSON.stringify(category)) {
        categoryOperations.push({ type: "set", ref: doc(userCollection(uid, "categories"), category.id), data: categoryToDocument(category) });
      }
    }
    await commitOperations(categoryOperations);

    const expenseOperations = [];
    for (const expense of state.expenses) {
      const old = oldExpenseById.get(expense.id);
      if (!old || JSON.stringify(old) !== JSON.stringify(expense)) {
        expenseOperations.push({ type: "set", ref: doc(userCollection(uid, "expenses"), expense.id), data: expenseToDocument(expense) });
      }
    }
    // Each expense rule checks its category document; small batches stay below
    // Firestore's aggregate document-access limit for batched writes.
    await commitOperations(expenseOperations, 15);

    for (const session of state.movementSessions) {
      const old = oldSessionById.get(session.id);
      if (old && JSON.stringify(old) === JSON.stringify(session)) continue;
      const routeRef = doc(userCollection(uid, "movementSessions"), session.id);
      const { summary, points } = sessionToDocuments(session);
      await commitOperations([{ type: "set", ref: routeRef, data: summary }]);
      const pointsRef = collection(routeRef, "points");
      const pointOperations = points.map((point) => ({
        type: "set",
        ref: doc(pointsRef, pointDocumentId(point.sequence)),
        data: point,
      }));
      const keepIds = new Set(points.map((point) => pointDocumentId(point.sequence)));
      const existingPoints = await getDocs(pointsRef);
      pointOperations.push(...existingPoints.docs
        .filter((item) => !keepIds.has(item.id))
        .map((item) => ({ type: "delete", ref: item.ref })));
      await commitOperations(pointOperations);
    }

    const deletedExpenseOperations = oldExpenses
      .filter((item) => !newExpenseById.has(item.id))
      .map((item) => ({ type: "delete", ref: doc(userCollection(uid, "expenses"), item.id) }));
    await commitOperations(deletedExpenseOperations);

    for (const session of oldSessions.filter((item) => !newSessionById.has(item.id))) {
      const routeRef = doc(userCollection(uid, "movementSessions"), session.id);
      await deleteRoutePoints(uid, session.id);
      await commitOperations([{ type: "delete", ref: routeRef }]);
    }

    const deletedCategoryOperations = oldCategories
      .filter((item) => !newCategoryById.has(item.id))
      .map((item) => ({ type: "delete", ref: doc(userCollection(uid, "categories"), item.id) }));
    await commitOperations(deletedCategoryOperations);
    return true;
  },
};

