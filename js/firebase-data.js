import { app } from "./firebase-auth.js?v=20261211b";
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { DEFAULT_CATEGORIES } from "./domain.js?v=20261211b";

const db = getFirestore(app);
const nowIso = () => new Date().toISOString();
const isoToTimestamp = (value) => Timestamp.fromDate(new Date(value || nowIso()));
const timestampToIso = (value) => value?.toDate ? value.toDate().toISOString() : value;
const defaultCategories = () => DEFAULT_CATEGORIES.map((name, index) => ({
  id: `cat-${index + 1}`, name, isDefault: true, isActive: true, sortOrder: index,
  createdAt: nowIso(), updatedAt: nowIso(),
}));
const emptyState = (identity = {}) => ({
  profile: { displayName: identity.displayName || "我的帳本", currency: "TWD", locationAssistEnabled: true },
  categories: defaultCategories(), expenses: [], movementSessions: [],
});
const userRef = (uid) => doc(db, "users", uid);
const userCollection = (uid, name) => collection(db, "users", uid, name);
const documentRef = (uid, name, id) => doc(db, "users", uid, ...name.split("/"), id);
const snapshotRows = (snapshot) => snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
const requiredDate = (value) => isoToTimestamp(value);
const nullableDate = (value) => value ? isoToTimestamp(value) : null;
const fromDateFields = (row, fields) => Object.fromEntries(Object.entries(row).map(([key, value]) => [
  key, fields.includes(key) ? timestampToIso(value) : value,
]));
const commitOperations = async (operations, batchSize = 15) => {
  for (let start = 0; start < operations.length; start += batchSize) {
    const batch = writeBatch(db);
    for (const operation of operations.slice(start, start + batchSize)) {
      if (operation.kind === "delete") batch.delete(operation.ref);
      else batch.set(operation.ref, operation.data);
    }
    await batch.commit();
  }
};

function categoryToFirestore(category) {
  return {
    id: category.id, name: category.name, isDefault: Boolean(category.isDefault),
    isActive: Boolean(category.isActive), sortOrder: Number(category.sortOrder) || 0,
    createdAt: requiredDate(category.createdAt), updatedAt: requiredDate(category.updatedAt),
  };
}
function expenseToFirestore(expense) {
  return {
    id: expense.id, amount: Number(expense.amount), currency: "TWD",
    occurredAt: requiredDate(expense.occurredAt), categoryId: expense.categoryId,
    merchantName: expense.merchantName || null, placeId: expense.placeId || null,
    location: expense.location ? {
      lat: Number(expense.location.lat), lng: Number(expense.location.lng),
      label: String(expense.location.label || expense.location.address || ""),
      address: String(expense.location.address || expense.location.label || ""),
      confirmed: Boolean(expense.location.confirmed),
      merchantName: expense.location.merchantName || null,
      placeId: expense.location.placeId || null,
    } : null,
    note: String(expense.note || ""), createdAt: requiredDate(expense.createdAt),
    updatedAt: requiredDate(expense.updatedAt),
  };
}
function sessionToFirestore(session) {
  return {
    id: session.id, activityType: session.activityType, status: session.status,
    startedAt: requiredDate(session.startedAt), endedAt: nullableDate(session.endedAt),
    durationSeconds: Number(session.durationSeconds) || 0,
    distanceMeters: Number(session.distanceMeters) || 0,
    pointCount: Array.isArray(session.points) ? session.points.length : 0,
    createdAt: requiredDate(session.createdAt), updatedAt: requiredDate(session.updatedAt),
  };
}
function pointToFirestore(point) {
  return {
    sequence: Number(point.sequence),
    location: { lat: Number(point.location.lat), lng: Number(point.location.lng) },
    recordedAt: requiredDate(point.recordedAt),
    accuracyMeters: Number(point.accuracyMeters),
  };
}
const pointId = (point) => `point-${String(point.sequence).padStart(6, "0")}`;

export const firebaseDataService = {
  async load(uid, identity = {}, legacyState = null) {
    if (!uid) throw new Error("請先登入帳號。");
    const [profileSnapshot, categorySnapshot, expenseSnapshot, sessionSnapshot] = await Promise.all([
      getDoc(userRef(uid)), getDocs(userCollection(uid, "categories")),
      getDocs(userCollection(uid, "expenses")), getDocs(userCollection(uid, "movementSessions")),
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
      }, categories, expenses, movementSessions,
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
    const profile = {
      displayName: String(identity.displayName || state.profile.displayName || "我的帳本").slice(0, 120),
      email: String(identity.email || "").slice(0, 320),
      photoURL: String(identity.photoURL || "").slice(0, 2048),
      currency: "TWD", locationAssistEnabled: state.profile.locationAssistEnabled !== false,
      createdAt: isoToTimestamp(state.profile.createdAt || nowIso()), updatedAt: Timestamp.now(),
    };
    const parentOperations = [{ kind: "set", ref: userRef(uid), data: profile }];
    for (const category of state.categories) {
      const old = oldCategoryById.get(category.id);
      if (!old || JSON.stringify(old) !== JSON.stringify(category)) parentOperations.push({ kind: "set", ref: documentRef(uid, "categories", category.id), data: categoryToFirestore(category) });
    }
    for (const expense of state.expenses) {
      const old = oldExpenseById.get(expense.id);
      if (!old || JSON.stringify(old) !== JSON.stringify(expense)) parentOperations.push({ kind: "set", ref: documentRef(uid, "expenses", expense.id), data: expenseToFirestore(expense) });
    }
    for (const session of state.movementSessions) {
      const old = oldSessionById.get(session.id);
      if (!old || JSON.stringify(old) !== JSON.stringify(session)) parentOperations.push({ kind: "set", ref: documentRef(uid, "movementSessions", session.id), data: sessionToFirestore(session) });
    }
    await commitOperations(parentOperations);

    // Save or remove route points before deleting their parent summaries.
    const pointOperations = [];
    for (const session of state.movementSessions) {
      const oldSession = oldSessionById.get(session.id);
      const oldPoints = new Map((oldSession?.points || []).map((point) => [pointId(point), point]));
      const points = Array.isArray(session.points) ? session.points : [];
      const wanted = new Set(points.map(pointId));
      for (const point of points) {
        const old = oldPoints.get(pointId(point));
        if (!old || JSON.stringify(old) !== JSON.stringify(point)) pointOperations.push({ kind: "set", ref: documentRef(uid, `movementSessions/${session.id}/points`, pointId(point)), data: pointToFirestore(point) });
      }
      for (const [oldId] of oldPoints) if (!wanted.has(oldId)) pointOperations.push({ kind: "delete", ref: documentRef(uid, `movementSessions/${session.id}/points`, oldId) });
    }
    for (const session of oldSessions) {
      if (!newSessionById.has(session.id)) {
        for (const point of session.points || []) pointOperations.push({ kind: "delete", ref: documentRef(uid, `movementSessions/${session.id}/points`, pointId(point)) });
      }
    }
    await commitOperations(pointOperations, 15);

    const cleanupOperations = [];
    for (const item of oldCategories) if (!newCategoryById.has(item.id)) cleanupOperations.push({ kind: "delete", ref: documentRef(uid, "categories", item.id) });
    for (const item of oldExpenses) if (!newExpenseById.has(item.id)) cleanupOperations.push({ kind: "delete", ref: documentRef(uid, "expenses", item.id) });
    for (const item of oldSessions) if (!newSessionById.has(item.id)) cleanupOperations.push({ kind: "delete", ref: documentRef(uid, "movementSessions", item.id) });
    await commitOperations(cleanupOperations);
    return true;
  },
};
