import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export type CloudSyncState = {
  ready: boolean;
  uid: string | null;
  displayName: string | null;
  emailVerified: boolean;
};

export type CloudSnapshotInput = {
  displayName?: string;
  reportTitle?: string;
  xp?: number;
  streak?: number;
  bestStreak?: number;
  autoSync?: boolean;
  history?: Array<{
    id?: string;
    claim?: string;
    verdict?: string;
    confidence?: number;
    evidenceTitle?: string;
    evidenceUrl?: string;
    mode?: string;
  }>;
  audits?: Array<{
    id?: string;
    title?: string;
    score?: number;
    okCount?: number;
    warnCount?: number;
    errCount?: number;
  }>;
  decks?: Array<{
    id?: string;
    front?: string;
    back?: string;
    explanation?: string;
    topic?: string;
  }>;
  pins?: Array<{
    id?: string;
    claim?: string;
    verdict?: string;
    confidence?: number;
    evidenceTitle?: string;
    evidenceUrl?: string;
  }>;
  quizBests?: Record<string, { score?: number; total?: number; stars?: number }>;
};

export type CloudRestoreResult = {
  profile: {
    displayName: string;
    reportTitle: string;
    xp: number;
    streak: number;
    bestStreak: number;
    autoSync: boolean;
  } | null;
  history: Array<{
    id: string;
    claim: string;
    verdict: string;
    confidence: number;
    evidenceTitle: string;
    evidenceUrl: string;
    mode: string;
  }>;
  audits: Array<{
    id: string;
    title: string;
    score: number;
    okCount: number;
    warnCount: number;
    errCount: number;
  }>;
  decks: Array<{
    id: string;
    front: string;
    back: string;
    explanation: string;
    topic: string;
  }>;
  pins: Array<{
    id: string;
    claim: string;
    verdict: string;
    confidence: number;
    evidenceTitle: string;
    evidenceUrl: string;
  }>;
  quizBests: Record<string, { score: number; total: number; stars: number }>;
};

export type SharedReportPayload = {
  title: string;
  summary: string;
  supportedCount: number;
  partialCount: number;
  contradictedCount: number;
  unverifiedCount: number;
  claims: Array<{
    claim: string;
    verdict: string;
    confidence: number;
    evidenceTitle: string;
    evidenceUrl: string;
  }>;
};

const VALID_VERDICTS = new Set([
  'Supported',
  'Partially supported',
  'Contradicted',
  'Unverified',
]);

function safeDocId(raw: string | undefined, fallbackPrefix: string, idx: number): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || `${fallbackPrefix}-${idx}`;
}

function clampInt(val: unknown, min: number, max: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function clampStr(val: unknown, max: number, fallback = ''): string {
  const s = String(val ?? '').trim();
  if (!s) return fallback;
  return s.slice(0, max);
}

function safeHttpUrl(raw: unknown): string {
  const s = String(raw ?? '').trim().slice(0, 500);
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : '';
}

function generateShareId(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return 'vr-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function subscribeAuthState(cb: (state: CloudSyncState) => void): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    cb({
      ready: true,
      uid: user?.uid ?? null,
      displayName: user?.displayName ?? user?.email?.split('@')[0] ?? null,
      emailVerified: Boolean(user?.emailVerified),
    });
  });
}

export async function signInWithGoogle(): Promise<CloudSyncState> {
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return {
    ready: true,
    uid: cred.user.uid,
    displayName: cred.user.displayName ?? cred.user.email?.split('@')[0] ?? 'Scholar',
    emailVerified: Boolean(cred.user.emailVerified),
  };
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

export async function syncSnapshotToCloud(payload: CloudSnapshotInput): Promise<{
  savedClaims: number;
  savedAudits: number;
  savedCards: number;
  savedPins: number;
  savedQuizzes: number;
  syncedAt: string;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first to sync your progress.');
  if (!user.emailVerified) throw new Error('Your Google account email must be verified to sync.');
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const userPath = `users/${uid}`;

  const profileData = {
    displayName: clampStr(payload.displayName || user.displayName || 'Scholar', 80, 'Scholar'),
    reportTitle: clampStr(payload.reportTitle || 'Veritas Verification Dossier', 120, 'Veritas Verification Dossier'),
    xp: clampInt(payload.xp, 0, 10000000),
    streak: clampInt(payload.streak, 0, 100000),
    bestStreak: clampInt(payload.bestStreak, 0, 100000),
    autoSync: Boolean(payload.autoSync),
  };

  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        ownerId: uid,
        ...profileData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        ...profileData,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const historySlice = (payload.history || []).slice(0, 25);
  const auditSlice = (payload.audits || []).slice(0, 15);
  const deckSlice = (payload.decks || []).slice(0, 30);
  const pinSlice = (payload.pins || []).slice(0, 25);
  const quizEntries = Object.entries(payload.quizBests || {}).slice(0, 25);

  let savedClaims = 0;
  let savedAudits = 0;
  let savedCards = 0;
  let savedPins = 0;
  let savedQuizzes = 0;

  const batch = writeBatch(db);
  let hasOps = false;

  historySlice.forEach((item, idx) => {
    const claim = clampStr(item.claim, 1000);
    if (!claim) return;
    const verdict = VALID_VERDICTS.has(String(item.verdict || '')) ? String(item.verdict) : 'Unverified';
    const entryId = safeDocId(item.id, 'claim', idx);
    batch.set(doc(db, 'users', uid, 'history', entryId), {
      ownerId: uid,
      claim,
      verdict,
      confidence: clampInt(item.confidence, 0, 100),
      evidenceTitle: clampStr(item.evidenceTitle, 200),
      evidenceUrl: safeHttpUrl(item.evidenceUrl),
      mode: clampStr(item.mode || 'local', 40, 'local'),
      createdAt: serverTimestamp(),
    });
    savedClaims++;
    hasOps = true;
  });

  auditSlice.forEach((a, idx) => {
    const title = clampStr(a.title || 'Hallucination Audit', 120, 'Hallucination Audit');
    const auditId = safeDocId(a.id, 'audit', idx);
    batch.set(doc(db, 'users', uid, 'audits', auditId), {
      ownerId: uid,
      title,
      score: clampInt(a.score, 0, 100),
      okCount: clampInt(a.okCount, 0, 10000),
      warnCount: clampInt(a.warnCount, 0, 10000),
      errCount: clampInt(a.errCount, 0, 10000),
      createdAt: serverTimestamp(),
    });
    savedAudits++;
    hasOps = true;
  });

  deckSlice.forEach((card, idx) => {
    const front = clampStr(card.front, 400);
    const back = clampStr(card.back, 800);
    if (!front || !back) return;
    const cardId = safeDocId(card.id, 'card', idx);
    batch.set(doc(db, 'users', uid, 'decks', cardId), {
      ownerId: uid,
      front,
      back,
      explanation: clampStr(card.explanation, 600),
      topic: clampStr(card.topic || 'General', 120, 'General'),
      createdAt: serverTimestamp(),
    });
    savedCards++;
    hasOps = true;
  });

  pinSlice.forEach((pin, idx) => {
    const claim = clampStr(pin.claim, 1000);
    if (!claim) return;
    const verdict = VALID_VERDICTS.has(String(pin.verdict || '')) ? String(pin.verdict) : 'Unverified';
    const pinId = safeDocId(pin.id, 'pin', idx);
    batch.set(doc(db, 'users', uid, 'pins', pinId), {
      ownerId: uid,
      claim,
      verdict,
      confidence: clampInt(pin.confidence, 0, 100),
      evidenceTitle: clampStr(pin.evidenceTitle, 200),
      evidenceUrl: safeHttpUrl(pin.evidenceUrl),
      createdAt: serverTimestamp(),
    });
    savedPins++;
    hasOps = true;
  });

  quizEntries.forEach(([key, val], idx) => {
    const cleanKey = clampStr(key, 120);
    if (!cleanKey || !val) return;
    const quizId = safeDocId(cleanKey, 'quiz', idx);
    const total = Math.max(1, clampInt(val.total, 1, 500));
    batch.set(doc(db, 'users', uid, 'quizBests', quizId), {
      ownerId: uid,
      key: cleanKey,
      score: clampInt(val.score, 0, total),
      total,
      stars: clampInt(val.stars, 0, 5),
      updatedAt: serverTimestamp(),
    });
    savedQuizzes++;
    hasOps = true;
  });

  if (hasOps) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${userPath}/syncBatch`);
    }
  }

  return {
    savedClaims,
    savedAudits,
    savedCards,
    savedPins,
    savedQuizzes,
    syncedAt: new Date().toISOString(),
  };
}

export async function restoreSnapshotFromCloud(): Promise<CloudRestoreResult> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first to restore your cloud progress.');
  const uid = user.uid;
  const userPath = `users/${uid}`;

  let profile: CloudRestoreResult['profile'] = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const d = snap.data();
      profile = {
        displayName: clampStr(d.displayName, 80, 'Scholar'),
        reportTitle: clampStr(d.reportTitle, 120, 'Veritas Verification Dossier'),
        xp: clampInt(d.xp, 0, 10000000),
        streak: clampInt(d.streak, 0, 100000),
        bestStreak: clampInt(d.bestStreak, 0, 100000),
        autoSync: Boolean(d.autoSync),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const history: CloudRestoreResult['history'] = [];
  const audits: CloudRestoreResult['audits'] = [];
  const decks: CloudRestoreResult['decks'] = [];
  const pins: CloudRestoreResult['pins'] = [];
  const quizBests: CloudRestoreResult['quizBests'] = {};

  const loadList = async (sub: string, onDoc: (id: string, d: Record<string, unknown>) => void) => {
    try {
      const q = query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(50));
      const snap = await getDocs(q);
      snap.forEach((docSnap) => onDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `${userPath}/${sub}`);
    }
  };

  await Promise.all([
    loadList('history', (id, d) => {
      history.push({
        id,
        claim: clampStr(d.claim, 1000),
        verdict: clampStr(d.verdict, 40, 'Unverified'),
        confidence: clampInt(d.confidence, 0, 100),
        evidenceTitle: clampStr(d.evidenceTitle, 200),
        evidenceUrl: safeHttpUrl(d.evidenceUrl),
        mode: clampStr(d.mode, 40, 'local'),
      });
    }),
    loadList('audits', (id, d) => {
      audits.push({
        id,
        title: clampStr(d.title, 120, 'Hallucination Audit'),
        score: clampInt(d.score, 0, 100),
        okCount: clampInt(d.okCount, 0, 10000),
        warnCount: clampInt(d.warnCount, 0, 10000),
        errCount: clampInt(d.errCount, 0, 10000),
      });
    }),
    loadList('decks', (id, d) => {
      const front = clampStr(d.front, 400);
      const back = clampStr(d.back, 800);
      if (front && back) {
        decks.push({
          id,
          front,
          back,
          explanation: clampStr(d.explanation, 600),
          topic: clampStr(d.topic, 120, 'General'),
        });
      }
    }),
    loadList('pins', (id, d) => {
      const claim = clampStr(d.claim, 1000);
      if (claim) {
        pins.push({
          id,
          claim,
          verdict: clampStr(d.verdict, 40, 'Unverified'),
          confidence: clampInt(d.confidence, 0, 100),
          evidenceTitle: clampStr(d.evidenceTitle, 200),
          evidenceUrl: safeHttpUrl(d.evidenceUrl),
        });
      }
    }),
    loadList('quizBests', (_id, d) => {
      const k = clampStr(d.key, 120);
      if (k) {
        quizBests[k] = {
          score: clampInt(d.score, 0, 500),
          total: clampInt(d.total, 1, 500),
          stars: clampInt(d.stars, 0, 5),
        };
      }
    }),
  ]);

  return { profile, history, audits, decks, pins, quizBests };
}

export async function createSharedReport(payload: SharedReportPayload): Promise<{ shareId: string }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first to publish a shareable report link.');
  if (!user.emailVerified) throw new Error('Your Google account email must be verified to share reports.');
  const shareId = generateShareId();
  const safeClaims = (payload.claims || []).slice(0, 30).map((c) => ({
    claim: clampStr(c.claim, 400),
    verdict: VALID_VERDICTS.has(String(c.verdict || '')) ? String(c.verdict) : 'Unverified',
    confidence: clampInt(c.confidence, 0, 100),
    evidenceTitle: clampStr(c.evidenceTitle, 160),
    evidenceUrl: safeHttpUrl(c.evidenceUrl),
  }));

  try {
    await setDoc(doc(db, 'sharedReports', shareId), {
      ownerId: user.uid,
      title: clampStr(payload.title || 'Veritas Verification Report', 120, 'Veritas Verification Report'),
      summary: clampStr(payload.summary, 1200),
      supportedCount: clampInt(payload.supportedCount, 0, 1000),
      partialCount: clampInt(payload.partialCount, 0, 1000),
      contradictedCount: clampInt(payload.contradictedCount, 0, 1000),
      unverifiedCount: clampInt(payload.unverifiedCount, 0, 1000),
      claims: safeClaims,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sharedReports/${shareId}`);
  }

  return { shareId };
}

export async function getSharedReport(shareId: string): Promise<SharedReportPayload | null> {
  const cleanId = String(shareId || '').trim();
  if (!/^[a-zA-Z0-9_-]{12,128}$/.test(cleanId)) return null;
  try {
    const snap = await getDoc(doc(db, 'sharedReports', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data();
    const claims = Array.isArray(d.claims)
      ? d.claims.slice(0, 30).map((c: Record<string, unknown>) => ({
          claim: clampStr(c?.claim, 400),
          verdict: clampStr(c?.verdict, 40, 'Unverified'),
          confidence: clampInt(c?.confidence, 0, 100),
          evidenceTitle: clampStr(c?.evidenceTitle, 160),
          evidenceUrl: safeHttpUrl(c?.evidenceUrl),
        }))
      : [];
    return {
      title: clampStr(d.title, 120, 'Shared Verification Report'),
      summary: clampStr(d.summary, 1200),
      supportedCount: clampInt(d.supportedCount, 0, 1000),
      partialCount: clampInt(d.partialCount, 0, 1000),
      contradictedCount: clampInt(d.contradictedCount, 0, 1000),
      unverifiedCount: clampInt(d.unverifiedCount, 0, 1000),
      claims,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `sharedReports/${cleanId}`);
  }
}

export type SharedReportSummary = {
  shareId: string;
  title: string;
  claimCount: number;
  supportedCount: number;
  contradictedCount: number;
  createdAtIso: string;
};

export async function listMySharedReports(): Promise<SharedReportSummary[]> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first to manage your shared links.');
  try {
    const q = query(
      collection(db, 'sharedReports'),
      where('ownerId', '==', user.uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const rows: SharedReportSummary[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const ts = d.createdAt as { toDate?: () => Date } | undefined;
      rows.push({
        shareId: docSnap.id,
        title: clampStr(d.title, 120, 'Shared Verification Report'),
        claimCount: Array.isArray(d.claims) ? d.claims.length : 0,
        supportedCount: clampInt(d.supportedCount, 0, 1000),
        contradictedCount: clampInt(d.contradictedCount, 0, 1000),
        createdAtIso: ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : '',
      });
    });
    rows.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sharedReports');
  }
}

export async function deleteSharedReport(shareId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first.');
  const cleanId = String(shareId || '').trim();
  if (!/^[a-zA-Z0-9_-]{12,128}$/.test(cleanId)) throw new Error('Invalid share ID.');
  try {
    await deleteDoc(doc(db, 'sharedReports', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sharedReports/${cleanId}`);
  }
}

export async function exportAllCloudData(): Promise<Record<string, unknown>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first to export your cloud archive.');
  const [snapshot, sharedReports] = await Promise.all([
    restoreSnapshotFromCloud(),
    listMySharedReports().catch(() => []),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    app: 'Veritas Truth Lab',
    uid: user.uid,
    profile: snapshot.profile,
    history: snapshot.history,
    audits: snapshot.audits,
    decks: snapshot.decks,
    pins: snapshot.pins,
    quizBests: snapshot.quizBests,
    sharedReports,
  };
}

export async function deleteAllCloudData(): Promise<{ deletedDocs: number }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first to delete your cloud data.');
  const uid = user.uid;
  let deletedDocs = 0;

  const subcollections = ['history', 'audits', 'decks', 'pins', 'quizBests'];
  for (const sub of subcollections) {
    try {
      const q = query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.forEach((docSnap) => {
          batch.delete(docSnap.ref);
          deletedDocs++;
        });
        await batch.commit();
      }
    } catch {
      // Continue best-effort deletion of remaining subcollections
    }
  }

  try {
    const qShares = query(collection(db, 'sharedReports'), where('ownerId', '==', uid), limit(50));
    const shareSnap = await getDocs(qShares);
    if (!shareSnap.empty) {
      const batch = writeBatch(db);
      shareSnap.forEach((docSnap) => {
        batch.delete(docSnap.ref);
        deletedDocs++;
      });
      await batch.commit();
    }
  } catch {
    // Ignore if none
  }

  try {
    await deleteDoc(doc(db, 'leaderboard', uid));
    deletedDocs++;
  } catch {
    // Ignore if not opted in
  }

  try {
    await deleteDoc(doc(db, 'users', uid));
    deletedDocs++;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }

  return { deletedDocs };
}

export type LeaderboardRow = {
  ownerId: string;
  displayName: string;
  xp: number;
  streak: number;
  weekKey: string;
};

export function getCurrentIsoWeekKey(): string {
  const d = new Date();
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export async function upsertLeaderboardEntry(input: {
  displayName?: string;
  xp: number;
  streak: number;
}): Promise<LeaderboardRow> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first to join the weekly leaderboard.');
  if (!user.emailVerified) throw new Error('Verify your Google email to appear on the leaderboard.');
  const safeName = clampStr(
    input.displayName || user.displayName || 'Scholar',
    40,
    'Scholar',
  ).replace(/@.*$/, '');
  const row = {
    ownerId: user.uid,
    displayName: safeName || 'Scholar',
    xp: clampInt(input.xp, 0, 10000000),
    streak: clampInt(input.streak, 0, 100000),
    weekKey: getCurrentIsoWeekKey(),
  };
  try {
    await setDoc(doc(db, 'leaderboard', user.uid), {
      ...row,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${user.uid}`);
  }
  return row;
}

export async function removeLeaderboardEntry(): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first.');
  try {
    await deleteDoc(doc(db, 'leaderboard', user.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leaderboard/${user.uid}`);
  }
}

export async function fetchWeeklyLeaderboard(maxRows = 25): Promise<LeaderboardRow[]> {
  const cap = Math.max(1, Math.min(50, Math.round(maxRows)));
  try {
    const q = query(collection(db, 'leaderboard'), orderBy('xp', 'desc'), limit(cap));
    const snap = await getDocs(q);
    const out: LeaderboardRow[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      out.push({
        ownerId: docSnap.id,
        displayName: clampStr(d.displayName, 40, 'Scholar'),
        xp: clampInt(d.xp, 0, 10000000),
        streak: clampInt(d.streak, 0, 100000),
        weekKey: clampStr(d.weekKey, 12, getCurrentIsoWeekKey()),
      });
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

