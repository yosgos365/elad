import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  History,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FIRESTORE_RULES_TEXT } from '../data/firestoreRulesText';
import {
  createBackupSnapshot,
  deleteBackupSnapshot,
  getLocalBackups,
  restoreBackupSnapshot,
} from '../lib/backupService';
import { copyTextSafely } from '../lib/copyText';
import { formatBackupTimestamp } from '../lib/dateUtils';
import type {
  BackupReason,
  BackupSnapshot,
  CallLog,
  Reminder,
  StudentNote,
} from '../types';

interface BackupsViewProps {
  cloudBackups: BackupSnapshot[];
  calls: CallLog[];
  notes: StudentNote[];
  reminders: Reminder[];
  currentUserUid: string;
  currentUserName: string;
  backupsRulesPending: boolean;
}

const REASON_LABELS: Record<BackupReason, string> = {
  daily_0001: 'גיבוי יומי 00:01',
  auto_change: 'לפני שינוי',
  manual: 'גיבוי ידני',
  pre_restore: 'לפני שחזור',
};

function getTimestampMs(b: BackupSnapshot): number {
  if (typeof b.createdAtMs === 'number' && Number.isFinite(b.createdAtMs)) {
    return b.createdAtMs;
  }
  if (b.createdAt && typeof b.createdAt === 'object') {
    const maybeTs = b.createdAt as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
    if (typeof maybeTs.seconds === 'number') return maybeTs.seconds * 1000;
  }
  return 0;
}

export function BackupsView({
  cloudBackups,
  calls,
  notes,
  reminders,
  currentUserUid,
  currentUserName,
  backupsRulesPending,
}: BackupsViewProps) {
  const [localVersion, setLocalVersion] = useState(0);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedRules, setCopiedRules] = useState(false);
  const [showRulesText, setShowRulesText] = useState(false);

  const backups = useMemo(() => {
    void localVersion;
    const localList = getLocalBackups();
    const map = new Map<string, BackupSnapshot>();
    for (const item of localList) {
      map.set(item.id, { ...item, source: 'local' });
    }
    for (const item of cloudBackups) {
      map.set(item.id, { ...item, source: 'cloud' });
    }
    return Array.from(map.values()).sort(
      (a, b) => getTimestampMs(b) - getTimestampMs(a)
    );
  }, [cloudBackups, localVersion]);

  const latestChangeBackup = useMemo(
    () => backups.find((b) => b.reason === 'auto_change') ?? backups[0] ?? null,
    [backups]
  );

  async function handleManualBackup() {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await createBackupSnapshot({
        reason: 'manual',
        label: 'גיבוי יזום על ידי מנהל',
        calls,
        notes,
        reminders,
        actorUid: currentUserUid,
        actorName: currentUserName,
        throwOnError: !backupsRulesPending,
      });
      setLocalVersion((v) => v + 1);
      setStatusMsg('הגיבוי נשמר בהצלחה');
    } catch {
      setErrorMsg('הגיבוי נשמר מקומית. לפרסום בענן יש לעדכן את כללי ה-Firestore Rules.');
      setLocalVersion((v) => v + 1);
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(snapshot: BackupSnapshot) {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await restoreBackupSnapshot({
        snapshot,
        currentCalls: calls,
        currentNotes: notes,
        currentReminders: reminders,
        actorUid: currentUserUid,
        actorName: currentUserName,
      });
      setConfirmRestoreId(null);
      setLocalVersion((v) => v + 1);
      setStatusMsg(`הנתונים שוחזרו בהצלחה לגיבוי: ${snapshot.label}`);
    } catch {
      setErrorMsg('שחזור הגיבוי נכשל. יש לוודא שכללי ה-Firestore Rules המעודכנים פורסמו.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(snapshot: BackupSnapshot) {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await deleteBackupSnapshot(snapshot.id);
      setLocalVersion((v) => v + 1);
    } catch {
      setLocalVersion((v) => v + 1);
    } finally {
      setBusy(false);
    }
  }

  function handleDownload(snapshot: BackupSnapshot) {
    const blob = new Blob([snapshot.payloadJson], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-${snapshot.backupDate}-${snapshot.id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {backupsRulesPending && (
        <div className="bg-white border border-[#dadce0] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-[#1f1f1f]">
              כדי לסנכרן גיבויים בענן ולשחזר מכל מכשיר, יש לפרסם את כללי ה-Firestore Rules המעודכנים
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void copyTextSafely(FIRESTORE_RULES_TEXT).then((ok) => {
                    if (ok) {
                      setCopiedRules(true);
                      setTimeout(() => setCopiedRules(false), 2500);
                    } else {
                      setShowRulesText(true);
                    }
                  });
                }}
                className="px-3 py-1.5 text-xs font-medium text-[#1a73e8] bg-[#f0f4f9] hover:bg-[#d3e3fd] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedRules ? 'הועתק' : 'העתק Rules'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRulesText((v) => !v)}
                className="px-3 py-1.5 text-xs font-medium text-[#444746] bg-[#f1f3f4] hover:bg-[#e8eaed] rounded-lg transition-colors whitespace-nowrap"
              >
                {showRulesText ? 'הסתר טקסט' : 'הצג טקסט'}
              </button>
              <a
                href="https://console.firebase.google.com/project/shluchimoffice-elad/firestore/databases/-default-/rules"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>פתח Firestore Rules</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
          {showRulesText && (
            <textarea
              readOnly
              dir="ltr"
              rows={8}
              value={FIRESTORE_RULES_TEXT}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full p-3 text-xs font-mono bg-[#f8f9fa] border border-[#dadce0] rounded-xl text-[#1f1f1f] focus:outline-none"
            />
          )}
        </div>
      )}

      <div className="bg-white border border-[#dadce0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs sm:text-sm text-[#444746] tabular-nums">
          <span>מצב נוכחי: </span>
          <span className="font-medium text-[#1f1f1f]">{reminders.length} תזכורות</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-medium text-[#1f1f1f]">{calls.length} שיחות</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-medium text-[#1f1f1f]">{notes.length} הערות</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {latestChangeBackup && (
            confirmRestoreId === latestChangeBackup.id ? (
              <div className="flex items-center gap-1.5 bg-[#fef7e0] border border-[#f9ab00]/40 px-2.5 py-1.5 rounded-lg">
                <span className="text-xs font-medium text-[#1f1f1f]">לשחזר לשינוי האחרון?</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRestore(latestChangeBackup)}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] disabled:opacity-50 rounded-md"
                >
                  אשר שחזור
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmRestoreId(null)}
                  className="px-2 py-1 text-xs text-[#5f6368] hover:bg-[#f1f3f4] rounded-md"
                >
                  ביטול
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmRestoreId(latestChangeBackup.id)}
                className="px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1a73e8] bg-[#f0f4f9] hover:bg-[#d3e3fd] disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>שחזר לשינוי האחרון</span>
              </button>
            )
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleManualBackup()}
            className="px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>צור גיבוי עכשיו</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-[#e6f4ea] border border-[#34a853]/30 text-[#137333] text-xs sm:text-sm px-4 py-2.5 rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-[#fce8e6] text-[#d93025] text-xs sm:text-sm px-4 py-2.5 rounded-xl" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="bg-white border border-[#dadce0] rounded-2xl overflow-hidden">
        {backups.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <History className="w-8 h-8 text-[#5f6368] mx-auto" />
            <p className="text-sm text-[#5f6368]">
              אין גיבויים שמורים עדיין. גיבוי יומי נוצר אוטומטית בכל יום ב־00:01 ולפני כל שינוי.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e8eaed]">
            {backups.map((b) => {
              const isConfirming = confirmRestoreId === b.id;
              return (
                <div
                  key={b.id}
                  className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#f8f9fa] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[#1a73e8]">
                        {REASON_LABELS[b.reason] ?? 'גיבוי'}
                      </span>
                      <span className="text-[#5f6368]" aria-hidden="true">·</span>
                      <span className="text-sm font-medium text-[#1f1f1f]">
                        {b.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5f6368] tabular-nums">
                      <span>{formatBackupTimestamp(b.createdAt, b.createdAtMs, b.backupDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.remindersCount} תזכורות</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.callsCount} שיחות</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.notesCount} הערות</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.createdByName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isConfirming ? (
                      <div className="flex items-center gap-1.5 bg-[#fef7e0] border border-[#f9ab00]/40 px-2.5 py-1 rounded-lg">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRestore(b)}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] disabled:opacity-50 rounded-md"
                        >
                          אשר שחזור
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmRestoreId(null)}
                          className="px-2 py-1 text-xs text-[#5f6368] hover:bg-[#f1f3f4] rounded-md"
                        >
                          ביטול
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmRestoreId(b.id)}
                        className="px-3 py-1.5 text-xs font-medium text-[#1a73e8] bg-[#f0f4f9] hover:bg-[#d3e3fd] disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>שחזר</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownload(b)}
                      aria-label="הורד גיבוי"
                      className="p-1.5 rounded-lg text-[#5f6368] hover:bg-[#f1f3f4] transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(b)}
                      aria-label="מחק גיבוי"
                      className="p-1.5 rounded-lg text-[#5f6368] hover:text-[#d93025] hover:bg-[#fce8e6] disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
