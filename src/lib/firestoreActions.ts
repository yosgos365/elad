import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { recordPreChangeBackup } from './backupService';

function makeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function createCallLog(params: {
  studentId: string;
  studentName: string;
  shaliachUid: string;
  shaliachName: string;
  callDate: string;
  summary: string;
  isPublicViewable: boolean;
}): Promise<void> {
  await recordPreChangeBackup(`לפני הוספת שיחה (${params.studentName})`);
  const id = makeDocId('call');
  const path = `calls/${id}`;
  try {
    await setDoc(doc(db, 'calls', id), {
      studentId: params.studentId.slice(0, 10),
      studentName: params.studentName.trim().slice(0, 120),
      shaliachUid: params.shaliachUid.slice(0, 128),
      shaliachName: params.shaliachName.trim().slice(0, 80),
      callDate: params.callDate.slice(0, 10),
      summary: params.summary.trim().slice(0, 2000),
      isPublicViewable: params.isPublicViewable,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCallLog(params: {
  callId: string;
  callDate: string;
  summary: string;
  isPublicViewable?: boolean;
}): Promise<void> {
  await recordPreChangeBackup('לפני עריכת שיחה');
  const path = `calls/${params.callId}`;
  try {
    const patch: Record<string, unknown> = {
      callDate: params.callDate.slice(0, 10),
      summary: params.summary.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    };
    if (typeof params.isPublicViewable === 'boolean') {
      patch.isPublicViewable = params.isPublicViewable;
    }
    await updateDoc(doc(db, 'calls', params.callId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCallLog(callId: string): Promise<void> {
  await recordPreChangeBackup('לפני מחיקת שיחה');
  const path = `calls/${callId}`;
  try {
    await deleteDoc(doc(db, 'calls', callId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createStudentNote(params: {
  studentId: string;
  studentName: string;
  content: string;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  isPublicViewable: boolean;
}): Promise<void> {
  await recordPreChangeBackup(`לפני הוספת מידע חשוב (${params.studentName})`);
  const id = makeDocId('note');
  const path = `notes/${id}`;
  try {
    await setDoc(doc(db, 'notes', id), {
      studentId: params.studentId.slice(0, 10),
      studentName: params.studentName.trim().slice(0, 120),
      content: params.content.trim().slice(0, 2000),
      pinned: params.pinned,
      authorUid: params.authorUid.slice(0, 128),
      authorName: params.authorName.trim().slice(0, 80),
      isPublicViewable: params.isPublicViewable,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentNote(params: {
  noteId: string;
  content: string;
  pinned: boolean;
  isPublicViewable?: boolean;
}): Promise<void> {
  await recordPreChangeBackup('לפני עריכת מידע חשוב');
  const path = `notes/${params.noteId}`;
  try {
    const patch: Record<string, unknown> = {
      content: params.content.trim().slice(0, 2000),
      pinned: params.pinned,
      updatedAt: serverTimestamp(),
    };
    if (typeof params.isPublicViewable === 'boolean') {
      patch.isPublicViewable = params.isPublicViewable;
    }
    await updateDoc(doc(db, 'notes', params.noteId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeStudentNote(noteId: string): Promise<void> {
  await recordPreChangeBackup('לפני מחיקת מידע חשוב');
  const path = `notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createReminder(params: {
  studentId: string;
  studentName: string;
  title: string;
  dueDate: string;
  assignedUid: string;
  assignedName: string;
  createdByUid: string;
  createdByName: string;
  isPublicViewable: boolean;
}): Promise<void> {
  await recordPreChangeBackup(`לפני הוספת תזכורת (${params.studentName})`);
  const id = makeDocId('rem');
  const path = `reminders/${id}`;
  try {
    await setDoc(doc(db, 'reminders', id), {
      studentId: params.studentId.slice(0, 10),
      studentName: params.studentName.trim().slice(0, 120),
      title: params.title.trim().slice(0, 300),
      dueDate: params.dueDate.slice(0, 10),
      status: 'open',
      assignedUid: params.assignedUid.slice(0, 128),
      assignedName: params.assignedName.trim().slice(0, 80),
      createdByUid: params.createdByUid.slice(0, 128),
      createdByName: params.createdByName.trim().slice(0, 80),
      isPublicViewable: params.isPublicViewable,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleReminderStatus(
  reminderId: string,
  nextStatus: 'open' | 'done'
): Promise<void> {
  await recordPreChangeBackup(
    nextStatus === 'done' ? 'לפני סימון תזכורת כבוצעה' : 'לפני ביטול אישור תזכורת'
  );
  const path = `reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'reminders', reminderId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateReminderVisibility(
  reminderId: string,
  isPublicViewable: boolean
): Promise<void> {
  await recordPreChangeBackup(
    isPublicViewable ? 'לפני הפיכת תזכורת לציבורית' : 'לפני הפיכת תזכורת לפרטית'
  );
  const path = `reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'reminders', reminderId), {
      isPublicViewable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeReminder(reminderId: string): Promise<void> {
  await recordPreChangeBackup('לפני מחיקת תזכורת');
  const path = `reminders/${reminderId}`;
  try {
    await deleteDoc(doc(db, 'reminders', reminderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeShaliachAdmin(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'shluchim', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `shluchim/${uid}`);
  }
}
