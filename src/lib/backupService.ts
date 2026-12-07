import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getIsraelDateTimeParts } from './dateUtils';
import type {
  BackupCallItem,
  BackupNoteItem,
  BackupPayload,
  BackupReason,
  BackupReminderItem,
  BackupSnapshot,
  CallLog,
  Reminder,
  StudentNote,
} from '../types';

const LOCAL_BACKUPS_KEY = 'elad_admin_backups_v1';
const DAILY_BACKUP_FLAG_KEY = 'elad_daily_backup_done_date';
const MAX_LOCAL_BACKUPS = 40;

interface LiveBackupSource {
  calls: CallLog[];
  notes: StudentNote[];
  reminders: Reminder[];
  actorUid: string | null;
  actorName: string | null;
  dataReady: boolean;
}

let liveSource: LiveBackupSource = {
  calls: [],
  notes: [],
  reminders: [],
  actorUid: null,
  actorName: null,
  dataReady: false,
};

export function setLiveBackupSource(next: LiveBackupSource): void {
  liveSource = next;
}

function makeBackupId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function serializeBackupPayload(
  calls: CallLog[],
  notes: StudentNote[],
  reminders: Reminder[]
): BackupPayload {
  const cleanCalls: BackupCallItem[] = calls.map((c) => ({
    id: c.id,
    studentId: c.studentId,
    studentName: c.studentName,
    shaliachUid: c.shaliachUid,
    shaliachName: c.shaliachName,
    callDate: c.callDate,
    summary: c.summary,
    isPublicViewable: c.isPublicViewable !== false,
  }));

  const cleanNotes: BackupNoteItem[] = notes.map((n) => ({
    id: n.id,
    studentId: n.studentId,
    studentName: n.studentName,
    content: n.content,
    pinned: Boolean(n.pinned),
    authorUid: n.authorUid,
    authorName: n.authorName,
    isPublicViewable: n.isPublicViewable !== false,
  }));

  const cleanReminders: BackupReminderItem[] = reminders.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: r.studentName,
    title: r.title,
    dueDate: r.dueDate,
    status: r.status === 'done' ? 'done' : 'open',
    assignedUid: r.assignedUid,
    assignedName: r.assignedName,
    createdByUid: r.createdByUid,
    createdByName: r.createdByName,
    isPublicViewable: r.isPublicViewable !== false,
  }));

  return {
    reminders: cleanReminders,
    calls: cleanCalls,
    notes: cleanNotes,
  };
}

export function parseBackupPayload(payloadJson: string): BackupPayload {
  const parsed = JSON.parse(payloadJson) as Partial<BackupPayload>;
  return {
    reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
    calls: Array.isArray(parsed.calls) ? parsed.calls : [],
    notes: Array.isArray(parsed.notes) ? parsed.notes : [],
  };
}

export function getLocalBackups(): BackupSnapshot[] {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as BackupSnapshot[];
  } catch {
    return [];
  }
}

function saveLocalBackup(snapshot: BackupSnapshot): void {
  try {
    const existing = getLocalBackups().filter((b) => b.id !== snapshot.id);
    const next = [snapshot, ...existing].slice(0, MAX_LOCAL_BACKUPS);
    localStorage.setItem(LOCAL_BACKUPS_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

function removeLocalBackup(id: string): void {
  try {
    const next = getLocalBackups().filter((b) => b.id !== id);
    localStorage.setItem(LOCAL_BACKUPS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export async function createBackupSnapshot(params: {
  reason: BackupReason;
  label: string;
  customId?: string;
  calls?: CallLog[];
  notes?: StudentNote[];
  reminders?: Reminder[];
  actorUid?: string | null;
  actorName?: string | null;
  throwOnError?: boolean;
}): Promise<BackupSnapshot | null> {
  const actorUid = (params.actorUid ?? liveSource.actorUid ?? '').slice(0, 128);
  const actorName = (params.actorName ?? liveSource.actorName ?? 'מנהל')
    .trim()
    .slice(0, 80);

  if (!actorUid) return null;

  const calls = params.calls ?? liveSource.calls;
  const notes = params.notes ?? liveSource.notes;
  const reminders = params.reminders ?? liveSource.reminders;

  const payload = serializeBackupPayload(calls, notes, reminders);
  const payloadJson = JSON.stringify(payload);
  const { dateStr } = getIsraelDateTimeParts();
  const id = params.customId || makeBackupId(params.reason);
  const nowMs = Date.now();

  const localSnap: BackupSnapshot = {
    id,
    reason: params.reason,
    label: params.label.trim().slice(0, 150) || 'גיבוי',
    backupDate: dateStr,
    createdByUid: actorUid,
    createdByName: actorName || 'מנהל',
    remindersCount: payload.reminders.length,
    callsCount: payload.calls.length,
    notesCount: payload.notes.length,
    payloadJson,
    createdAtMs: nowMs,
    source: 'local',
  };

  saveLocalBackup(localSnap);

  try {
    await setDoc(doc(db, 'backups', id), {
      reason: localSnap.reason,
      label: localSnap.label,
      backupDate: localSnap.backupDate,
      createdByUid: localSnap.createdByUid,
      createdByName: localSnap.createdByName,
      remindersCount: localSnap.remindersCount,
      callsCount: localSnap.callsCount,
      notesCount: localSnap.notesCount,
      payloadJson: localSnap.payloadJson,
      createdAtMs: localSnap.createdAtMs,
      createdAt: serverTimestamp(),
    });
    return { ...localSnap, source: 'cloud' };
  } catch (error) {
    if (params.throwOnError) {
      handleFirestoreError(error, OperationType.WRITE, `backups/${id}`);
    }
    return localSnap;
  }
}

export async function recordPreChangeBackup(label: string): Promise<void> {
  if (!liveSource.dataReady || !liveSource.actorUid) return;
  try {
    await createBackupSnapshot({
      reason: 'auto_change',
      label,
      throwOnError: false,
    });
  } catch {
    // Never block user mutations if backup creation fails
  }
}

export async function ensureDaily0001Backup(): Promise<void> {
  if (!liveSource.dataReady || !liveSource.actorUid) return;
  const { dateStr, hour, minute } = getIsraelDateTimeParts();
  if (hour === 0 && minute < 1) return;

  try {
    if (localStorage.getItem(DAILY_BACKUP_FLAG_KEY) === dateStr) {
      return;
    }
  } catch {
    // Continue if storage unavailable
  }

  const dailyId = `daily_${dateStr}`;
  await createBackupSnapshot({
    reason: 'daily_0001',
    label: 'גיבוי יומי 00:01',
    customId: dailyId,
    throwOnError: false,
  });

  try {
    localStorage.setItem(DAILY_BACKUP_FLAG_KEY, dateStr);
  } catch {
    // Ignore storage errors
  }
}

export async function deleteBackupSnapshot(id: string): Promise<void> {
  removeLocalBackup(id);
  try {
    await deleteDoc(doc(db, 'backups', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `backups/${id}`);
  }
}

interface BatchOperation {
  type: 'set' | 'delete';
  collectionName: 'calls' | 'notes' | 'reminders';
  id: string;
  data?: Record<string, unknown>;
}

export async function restoreBackupSnapshot(params: {
  snapshot: BackupSnapshot;
  currentCalls: CallLog[];
  currentNotes: StudentNote[];
  currentReminders: Reminder[];
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const { snapshot, currentCalls, currentNotes, currentReminders } = params;

  await createBackupSnapshot({
    reason: 'pre_restore',
    label: `מצב לפני שחזור (${snapshot.label})`,
    calls: currentCalls,
    notes: currentNotes,
    reminders: currentReminders,
    actorUid: params.actorUid,
    actorName: params.actorName,
    throwOnError: false,
  });

  const payload = parseBackupPayload(snapshot.payloadJson);
  const ops: BatchOperation[] = [];

  const targetReminderIds = new Set(payload.reminders.map((r) => r.id));
  for (const r of currentReminders) {
    if (!targetReminderIds.has(r.id)) {
      ops.push({ type: 'delete', collectionName: 'reminders', id: r.id });
    }
  }
  for (const r of payload.reminders) {
    ops.push({
      type: 'set',
      collectionName: 'reminders',
      id: r.id,
      data: {
        studentId: r.studentId.slice(0, 10),
        studentName: r.studentName.trim().slice(0, 120),
        title: r.title.trim().slice(0, 300),
        dueDate: r.dueDate.slice(0, 10),
        status: r.status === 'done' ? 'done' : 'open',
        assignedUid: r.assignedUid.slice(0, 128),
        assignedName: r.assignedName.trim().slice(0, 80),
        createdByUid: r.createdByUid.slice(0, 128),
        createdByName: r.createdByName.trim().slice(0, 80),
        isPublicViewable: r.isPublicViewable !== false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  const targetCallIds = new Set(payload.calls.map((c) => c.id));
  for (const c of currentCalls) {
    if (!targetCallIds.has(c.id)) {
      ops.push({ type: 'delete', collectionName: 'calls', id: c.id });
    }
  }
  for (const c of payload.calls) {
    ops.push({
      type: 'set',
      collectionName: 'calls',
      id: c.id,
      data: {
        studentId: c.studentId.slice(0, 10),
        studentName: c.studentName.trim().slice(0, 120),
        shaliachUid: c.shaliachUid.slice(0, 128),
        shaliachName: c.shaliachName.trim().slice(0, 80),
        callDate: c.callDate.slice(0, 10),
        summary: c.summary.trim().slice(0, 2000),
        isPublicViewable: c.isPublicViewable !== false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  const targetNoteIds = new Set(payload.notes.map((n) => n.id));
  for (const n of currentNotes) {
    if (!targetNoteIds.has(n.id)) {
      ops.push({ type: 'delete', collectionName: 'notes', id: n.id });
    }
  }
  for (const n of payload.notes) {
    ops.push({
      type: 'set',
      collectionName: 'notes',
      id: n.id,
      data: {
        studentId: n.studentId.slice(0, 10),
        studentName: n.studentName.trim().slice(0, 120),
        content: n.content.trim().slice(0, 2000),
        pinned: Boolean(n.pinned),
        authorUid: n.authorUid.slice(0, 128),
        authorName: n.authorName.trim().slice(0, 80),
        isPublicViewable: n.isPublicViewable !== false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, op.collectionName, op.id);
        if (op.type === 'delete') {
          batch.delete(ref);
        } else if (op.data) {
          batch.set(ref, op.data);
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'restore_backup');
  }
}
