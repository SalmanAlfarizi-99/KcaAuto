import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { KcaLineRecord } from '../types/kca';
import { db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_STORAGE_KEY = 'kca_studio_lines_v1';
const LOCAL_INIT_KEY_PREFIX = 'kca_studio_init_v1_';

export function isWorkspaceInitialized(scope = 'demo'): boolean {
  try {
    return window.localStorage.getItem(`${LOCAL_INIT_KEY_PREFIX}${scope}`) === '1';
  } catch {
    return false;
  }
}

export function markWorkspaceInitialized(scope = 'demo'): void {
  try {
    window.localStorage.setItem(`${LOCAL_INIT_KEY_PREFIX}${scope}`, '1');
  } catch {
    // Ignore storage quota issues quietly
  }
}

// Clamp strings to strictly respect firebase-blueprint.json maxLength limits
function clampStr(value: string, maxLen: number, fallback = ''): string {
  const s = (value ?? fallback).trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return (cleaned || `line-${Date.now()}`).slice(0, 128);
}

// Firestore rejects `undefined` values inside nested maps — strip recursively
function stripUndefined<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return obj;
}

// ---------------------------------------------------------------------------
// Local Draft Storage (works seamlessly offline / before sign-in)
// ---------------------------------------------------------------------------

export function loadLocalLines(): KcaLineRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalLines(lines: KcaLineRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Ignore storage quota issues quietly
  }
}

export function findUnsyncedLocalLines(
  localLines: KcaLineRecord[],
  cloudLines: KcaLineRecord[]
): KcaLineRecord[] {
  const cloudIds = new Set(cloudLines.map((l) => l.id));
  return localLines.filter((local) => local.ownerId === 'demo' && !cloudIds.has(local.id));
}

// ---------------------------------------------------------------------------
// Firestore Cloud Persistence (owner-isolated per firebase-blueprint.json)
// ---------------------------------------------------------------------------

export async function ensureUserProfile(uid: string, displayName: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        displayName: clampStr(displayName, 120, 'Engineer'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listCloudLines(uid: string): Promise<KcaLineRecord[]> {
  const path = `users/${uid}/lines`;
  try {
    const q = query(
      collection(db, 'users', uid, 'lines'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const body = d.data();
      return {
        id: d.id,
        ownerId: String(body.ownerId ?? uid),
        lineName: String(body.lineName ?? 'LINE'),
        productFamily: String(body.productFamily ?? ''),
        monthLabel: String(body.monthLabel ?? ''),
        groupName: String(body.groupName ?? 'A'),
        picName: String(body.picName ?? ''),
        schemaVersion: Number(body.schemaVersion ?? 1),
        data: body.data,
        createdAt: body.createdAt?.toDate ? body.createdAt.toDate().toISOString() : undefined,
        updatedAt: body.updatedAt?.toDate ? body.updatedAt.toDate().toISOString() : undefined,
      } as KcaLineRecord;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCloudLine(uid: string, record: KcaLineRecord): Promise<void> {
  const safeLineId = sanitizeId(record.id);
  const path = `users/${uid}/lines/${safeLineId}`;
  const cleanPayload = {
    lineName: clampStr(record.lineName, 120, 'LINE BARU'),
    productFamily: clampStr(record.productFamily, 120, ''),
    monthLabel: clampStr(record.monthLabel, 40, 'AGUSTUS 2026'),
    groupName: clampStr(record.groupName, 20, 'A'),
    picName: clampStr(record.picName, 100, ''),
    schemaVersion: 1,
    data: stripUndefined(record.data),
  };

  try {
    const ref = doc(db, 'users', uid, 'lines', safeLineId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...cleanPayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudLine(uid: string, lineId: string): Promise<void> {
  const safeLineId = sanitizeId(lineId);
  const path = `users/${uid}/lines/${safeLineId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'lines', safeLineId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// JSON Backup Export / Import & CSV Download
// ---------------------------------------------------------------------------

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const lines = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
