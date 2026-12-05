import { useMemo, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { STUDENTS } from '../data/students';
import { formatDisplayDate, isDueToday, isOverdue } from '../lib/dateUtils';
import { removeReminder, toggleReminderStatus } from '../lib/firestoreActions';
import type { Reminder, Student } from '../types';

interface RemindersViewProps {
  reminders: Reminder[];
  currentUserUid: string | null;
  canEdit: boolean;
  isAdmin: boolean;
  onSelectStudent: (student: Student) => void;
}

type RemFilter = 'open' | 'mine' | 'done';

export function RemindersView({
  reminders,
  currentUserUid,
  canEdit,
  isAdmin,
  onSelectStudent,
}: RemindersViewProps) {
  const [filter, setFilter] = useState<RemFilter>('open');

  const studentById = useMemo(
    () => new Map(STUDENTS.map((s) => [s.id, s])),
    []
  );

  const list = useMemo(() => {
    return reminders
      .filter((r) => {
        if (filter === 'open') return r.status === 'open';
        if (filter === 'done') return r.status === 'done';
        return r.status === 'open' && r.assignedUid === currentUserUid;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [reminders, filter, currentUserUid]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#f0f4f9] rounded-lg">
          <button
            type="button"
            onClick={() => setFilter('open')}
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
              onClick={() => setFilter('mine')}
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
            onClick={() => setFilter('done')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'done'
                ? 'bg-white text-[#1a73e8] shadow-xs'
                : 'text-[#444746] hover:text-[#1f1f1f]'
            }`}
          >
            הושלמו ({reminders.filter((r) => r.status === 'done').length})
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
              const canDelete =
                rem.createdByUid === currentUserUid ||
                rem.assignedUid === currentUserUid ||
                isAdmin;

              return (
                <div
                  key={rem.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-[#f8f9fa] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() =>
                        void toggleReminderStatus(
                          rem.id,
                          rem.status === 'open' ? 'done' : 'open'
                        )
                      }
                      aria-label={rem.status === 'done' ? 'סמן כפתוחה' : 'סמן כהושלמה'}
                      className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        rem.status === 'done'
                          ? 'bg-[#1a73e8] border-[#1a73e8] text-white'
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
                  {canEdit && canDelete && (
                    <button
                      type="button"
                      onClick={() => void removeReminder(rem.id)}
                      aria-label="מחק תזכורת"
                      className="p-1.5 rounded-lg text-[#5f6368] hover:text-[#d93025] hover:bg-[#fce8e6] transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
