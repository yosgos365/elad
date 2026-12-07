export type Shiur = 'א' | 'ב' | 'ג';

export interface Student {
  id: string;
  number: number;
  fullName: string;
  lastName: string;
  firstName: string;
  shiur: Shiur;
  rabbanim: string;
}

export interface ShaliachProfile {
  uid: string;
  username: string;
  displayName: string;
  isPublicViewable: boolean;
  createdAt?: unknown;
}

export interface CallLog {
  id: string;
  studentId: string;
  studentName: string;
  shaliachUid: string;
  shaliachName: string;
  callDate: string;
  summary: string;
  isPublicViewable: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentNote {
  id: string;
  studentId: string;
  studentName: string;
  content: string;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  isPublicViewable: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reminder {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  dueDate: string;
  status: 'open' | 'done';
  assignedUid: string;
  assignedName: string;
  createdByUid: string;
  createdByName: string;
  isPublicViewable: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BackupReason = 'daily_0001' | 'auto_change' | 'manual' | 'pre_restore';

export interface BackupCallItem {
  id: string;
  studentId: string;
  studentName: string;
  shaliachUid: string;
  shaliachName: string;
  callDate: string;
  summary: string;
  isPublicViewable?: boolean;
}

export interface BackupNoteItem {
  id: string;
  studentId: string;
  studentName: string;
  content: string;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  isPublicViewable?: boolean;
}

export interface BackupReminderItem {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  dueDate: string;
  status: 'open' | 'done';
  assignedUid: string;
  assignedName: string;
  createdByUid: string;
  createdByName: string;
  isPublicViewable?: boolean;
}

export interface BackupPayload {
  reminders: BackupReminderItem[];
  calls: BackupCallItem[];
  notes: BackupNoteItem[];
}

export interface BackupSnapshot {
  id: string;
  reason: BackupReason;
  label: string;
  backupDate: string;
  createdByUid: string;
  createdByName: string;
  remindersCount: number;
  callsCount: number;
  notesCount: number;
  payloadJson: string;
  createdAtMs?: number;
  createdAt?: unknown;
  source?: 'cloud' | 'local';
}

export type NavView = 'students' | 'reminders' | 'calls' | 'shluchim' | 'backups';
