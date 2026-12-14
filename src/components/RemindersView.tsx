import { useMemo, useState } from 'react';
import { Check, Globe, Lock, RotateCcw, Trash2 } from 'lucide-react';
import { STUDENTS } from '../data/students';
import { formatDisplayDate, isDueToday, isOverdue } from '../lib/dateUtils';
import {
  removeReminder,
  toggleReminderStatus,
  updateReminderVisibility,
} from '../lib/firestoreActions';
import type { Reminder, Student } from '../types';
import { AuthRequiredCard } from './AuthRequiredCard';

interface RemindersViewProps {
  reminders: Reminder[];
  currentUserUid: string | null;
  canEdit: boolean;
  authReady: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  onOpenAuth: () => void;
  onPermissionDenied?: () => void;
  onSelectStudent: (student: Student) => void;
}

type RemFilter = 'all' | 'open' | 'mine' | 'done';

export function RemindersView({
  reminders,
  currentUserUid,
  canEdit,
  authReady,
  isAuthenticated,
  isAdmin,
  onOpenAuth,
  onPermissionDenied,
  onSelectStudent,
}: RemindersViewProps) {
  const [filter, setFilter] = useState<RemFilter>('all');
  const [sessionDoneIds, setSessionDoneIds] = useState<Set<string>>(() => new Set());
  const [actionError, setActionError] = useState('');

  const studentById = useMemo(
    () => new Map(STUDENTS.map((s) => [s.id, s])),
    []
  );

  const list = useMemo(() => {
    return reminders
      .filter((r) => {
        if (filter === 'all') return true;
        if (filter === 'open') return r.status === 'open' || sessionDoneIds.has(r.id);
        if (filter === 'done') return r.status === 'done';
        return (
          (r.status === 'open' || sessionDoneIds.has(r.id)) &&
          r.assignedUid === currentUserUid
        );
      })
      .sort((a, b) => {
        if (filter === 'all' && a.status !== b.status) {
          return a.status === 'open' ? -1 : 1;
        }
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [reminders, filter, currentUserUid, sessionDoneIds]);

  function reportError(err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes('Missing or insufficient permissions') ||
      msg.includes('permission-denied')
    ) {
      onPermissionDenied?.();
      setActionError(
        'הפעולה נכשלה: יש לפרסם את כללי ה-Firestore Rules המעודכנים ב-Firebase Console.'
      );
      return;
    }
    setActionError('הפעולה נכשלה, נסה שוב');
  }

  async function runAction(fn: () => Promise<void>) {
    setActionError('');
    try {
      await fn();
    } catch (err) {
      reportError(err);
    }
  }

  async function handleToggle(rem: Reminder) {
    setActionError('');
    const nextStatus = rem.status === 'open' ? 'done' : 'open';
    if (nextStatus === 'done') {
      setSessionDoneIds((prev) => {
        const next = new Set(prev);
        next.add(rem.id);
        return next;
      });
    } else {
      setSessionDoneIds((prev) => {
        const next = new Set(prev);
        next.delete(rem.id);
        return next;
      });
    }
    try {
      await toggleReminderStatus(rem.id, nextStatus);
    } catch (err) {
      reportError(err);
    }
  }

  if (!authReady) {
    return (
      <div className="bg-white border border-[#dadce0] rounded-2xl p-6 space-y-3 animate-pulse">
        <div className="h-4 bg-[#f1f3f4] rounded w-40" />
        <div className="h-4 bg-[#f1f3f4] rounded w-64" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <AuthRequiredCard
        title="רשימת התזכורות זמינה למשתמשים מחוברים בלבד"
        onOpenAuth={onOpenAuth}
      />
    );
  }

  return (
    <div className="space-y-4">
      {actionError && (
        <div className="bg-[#fce8e6] text-[#d93025] text-xs sm:text-sm px-3.5 py-2.5 rounded-xl" role="alert">
          {actionError}
        </div>
      )}
      <div className="flex items-center justify-between gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-1 p-1 bg-[#f0f4f9] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setSessionDoneIds(new Set());
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'all'
                ? 'bg-white text-[#1a73e8] shadow-xs'
                : 'text-[#444746] hover:text-[#1f1f1f]'
            }`}
          >
            הכל ({reminders.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setFilter('open');
              setSessionDoneIds(new Set());
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'open'
                ? 'bg-white text-[#1a73e8] shadow-xs'
                : 'text-[#444746] hover:text-[#1f1f1f]'
            }`}
          >
            פתוחות ({reminders.filter((r) => r.status === 'open').length})
          </button>
          {currentUserUid && (
            <button
              type="button"
              onClick={() => {
                setFilter('mine');
                setSessionDoneIds(new Set());
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === 'mine'
                  ? 'bg-white text-[#1a73e8] shadow-xs'
                  : 'text-[#444746] hover:text-[#1f1f1f]'
              }`}
            >
              שלי ({reminders.filter((r) => r.status === 'open' && r.assignedUid === currentUserUid).length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setFilter('done');
              setSessionDoneIds(new Set());
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'done'
                ? 'bg-white text-[#1a73e8] shadow-xs'
                : 'text-[#444746] hover:text-[#1f1f1f]'
            }`}
          >
            בוצעו ({reminders.filter((r) => r.status === 'done').length})
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#dadce0] rounded-2xl overflow-hidden">
        {list.length === 0 ? (
          <p className="py-12 px-6 text-center text-sm text-[#5f6368]">
            אין תזכורות להצגה
          </p>
        ) : (
          <div className="divide-y divide-[#e8eaed]">
            {list.map((rem) => {
              const student = studentById.get(rem.studentId);
              const overdue = rem.status === 'open' && isOverdue(rem.dueDate);
              const dueToday = rem.status === 'open' && isDueToday(rem.dueDate);
              const isPrivate = rem.isPublicViewable === false;
              const isCreator = rem.createdByUid === currentUserUid;
              const canToggleVisibility =
                canEdit && (isCreator || (!isPrivate && isAdmin));
              const canDelete =
                isCreator ||
                (!isPrivate && (rem.assignedUid === currentUserUid || isAdmin));

              return (
                <div
                  key={rem.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-[#f8f9fa] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => void handleToggle(rem)}
                      aria-label={rem.status === 'done' ? 'בטל אישור משימה' : 'סמן כבוצעה'}
                      className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        rem.status === 'done'
                          ? 'bg-[#1e8e3e] border-[#1e8e3e] text-white'
                          : canEdit
                            ? 'border-[#5f6368] hover:border-[#1a73e8]'
                            : 'border-[#dadce0] cursor-default'
                      }`}
                    >
                      {rem.status === 'done' && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          rem.status === 'done'
                            ? 'line-through text-[#5f6368]'
                            : 'text-[#1f1f1f]'
                        }`}
                      >
                        {rem.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5f6368]">
                        {rem.status === 'done' && (
                          <>
                            <span className="font-medium text-[#137333]">
                              משימה זו בוצעה
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        {isPrivate && (
                          <>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#f1f3f4] text-[#444746] text-[11px] font-medium">
                              <Lock className="w-3 h-3" />
                              <span>פרטי</span>
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        {student ? (
                          <button
                            type="button"
                            onClick={() => onSelectStudent(student)}
                            className="text-[#1a73e8] hover:underline font-medium"
                          >
                            {rem.studentName}
                          </button>
                        ) : (
                          <span>{rem.studentName}</span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span
                          className={`tabular-nums ${
                            overdue
                              ? 'text-[#d93025] font-medium'
                              : dueToday
                                ? 'text-[#e37400] font-medium'
                                : ''
                          }`}
                        >
                          {formatDisplayDate(rem.dueDate)}
                          {overdue ? ' (באיחור)' : dueToday ? ' (היום)' : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{rem.assignedName}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {canToggleVisibility && (
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(() =>
                            updateReminderVisibility(rem.id, isPrivate)
                          )
                        }
                        title={isPrivate ? 'הפוך לציבורי (לכולם)' : 'הפוך לפרטי (רק לי)'}
                        aria-label={isPrivate ? 'הפוך לציבורי' : 'הפוך לפרטי'}
                        className="p-1.5 rounded-lg text-[#5f6368] hover:bg-[#f1f3f4] transition-colors shrink-0"
                      >
                        {isPrivate ? (
                          <Lock className="w-4 h-4" />
                        ) : (
                          <Globe className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    {canEdit && rem.status === 'done' && (
                      <button
                        type="button"
                        onClick={() => void handleToggle(rem)}
                        className="px-2.5 py-1 text-xs font-medium text-[#1a73e8] bg-[#f0f4f9] hover:bg-[#d3e3fd] rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>בטל אישור</span>
                      </button>
                    )}
                    {canEdit && canDelete && (
                      <button
                        type="button"
                        onClick={() => void runAction(() => removeReminder(rem.id))}
                        aria-label="מחק תזכורת"
                        className="p-1.5 rounded-lg text-[#5f6368] hover:text-[#d93025] hover:bg-[#fce8e6] transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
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
