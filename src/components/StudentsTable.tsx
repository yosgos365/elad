import { useMemo, useState } from 'react';
import { Bell, Lock, LogIn, Pin, Search, SlidersHorizontal, X } from 'lucide-react';
import { daysSince, formatDisplayDate } from '../lib/dateUtils';
import type { CallLog, Reminder, Shiur, Student, StudentNote } from '../types';

interface StudentsTableProps {
  students: Student[];
  calls: CallLog[];
  notes: StudentNote[];
  reminders: Reminder[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  loading: boolean;
  authReady: boolean;
  isAuthenticated: boolean;
  onOpenAuth: () => void;
  onSelectStudent: (student: Student) => void;
}

type StatusFilter = 'all' | 'uncalled' | 'stale' | 'has_notes' | 'has_reminders';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'הכל' },
  { value: 'uncalled', label: 'טרם דובר' },
  { value: 'stale', label: 'מעל 14 יום' },
  { value: 'has_notes', label: 'מידע חשוב' },
  { value: 'has_reminders', label: 'תזכורת פתוחה' },
];

export function StudentsTable({
  students,
  calls,
  notes,
  reminders,
  searchQuery,
  onSearchChange,
  loading,
  authReady,
  isAuthenticated,
  onOpenAuth,
  onSelectStudent,
}: StudentsTableProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shiurFilter, setShiurFilter] = useState<'all' | Shiur>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const latestCallByStudent = useMemo(() => {
    const map = new Map<string, CallLog>();
    for (const c of calls) {
      const existing = map.get(c.studentId);
      if (!existing || c.callDate > existing.callDate) {
        map.set(c.studentId, c);
      }
    }
    return map;
  }, [calls]);

  const notesCountByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of notes) {
      map.set(n.studentId, (map.get(n.studentId) ?? 0) + 1);
    }
    return map;
  }, [notes]);

  const openRemindersByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of reminders) {
      if (r.status === 'open') {
        map.set(r.studentId, (map.get(r.studentId) ?? 0) + 1);
      }
    }
    return map;
  }, [reminders]);

  const activeStatusFilter = isAuthenticated ? statusFilter : 'all';

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (shiurFilter !== 'all' && s.shiur !== shiurFilter) return false;
      if (q) {
        const hay = `${s.fullName} ${s.rabbanim}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (activeStatusFilter === 'uncalled' && latestCallByStudent.has(s.id)) return false;
      if (activeStatusFilter === 'stale') {
        const latest = latestCallByStudent.get(s.id);
        if (latest && daysSince(latest.callDate) <= 14) return false;
      }
      if (activeStatusFilter === 'has_notes' && !notesCountByStudent.has(s.id)) return false;
      if (activeStatusFilter === 'has_reminders' && !openRemindersByStudent.has(s.id)) {
        return false;
      }
      return true;
    });
  }, [
    students,
    shiurFilter,
    searchQuery,
    activeStatusFilter,
    latestCallByStudent,
    notesCountByStudent,
    openRemindersByStudent,
  ]);

  return (
    <div className="space-y-3">
      {authReady && !isAuthenticated && (
        <div className="bg-white border border-[#dadce0] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#1f1f1f]">
            <Lock className="w-4 h-4 text-[#1a73e8] shrink-0" />
            <span>לצפייה בשיחות, במידע החשוב ובתזכורות יש להתחבר למערכת</span>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>התחברות</span>
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2.5 bg-white border border-[#dadce0] focus-within:border-[#1a73e8] focus-within:ring-1 focus-within:ring-[#1a73e8] rounded-full px-4 py-2.5 transition-all">
          <Search className="w-4 h-4 text-[#5f6368] shrink-0" />
          <input
            type="text"
            inputMode="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="חיפוש בחור..."
            className="w-full bg-transparent text-sm text-[#1f1f1f] placeholder-[#5f6368] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="נקה חיפוש"
              className="text-[#5f6368] hover:text-[#1f1f1f]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-label="סינון לפי סטטוס"
            aria-expanded={filtersOpen}
            className={`p-2.5 rounded-full border transition-colors shrink-0 ${
              filtersOpen || statusFilter !== 'all'
                ? 'bg-[#d3e3fd] border-[#d3e3fd] text-[#041e49]'
                : 'bg-white border-[#dadce0] text-[#5f6368] hover:bg-[#f1f3f4]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        )}
      </div>

      {isAuthenticated && filtersOpen && (
        <div className="flex flex-wrap items-center gap-1.5 p-2.5 bg-white border border-[#dadce0] rounded-2xl">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === opt.value
                  ? 'bg-[#d3e3fd] text-[#041e49]'
                  : 'text-[#444746] hover:bg-[#f1f3f4]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {(['א', 'ב', 'ג'] as const).map((shiur) => {
          const active = shiurFilter === shiur;
          return (
            <button
              key={shiur}
              type="button"
              onClick={() => setShiurFilter(active ? 'all' : shiur)}
              className={`py-2 px-3 text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#d3e3fd] border-[#d3e3fd] text-[#041e49]'
                  : 'bg-white border-[#dadce0] text-[#444746] hover:bg-[#f1f3f4]'
              }`}
            >
              שיעור {shiur}
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-[#dadce0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-[#e8eaed]">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="px-4 py-3.5 flex items-center justify-between animate-pulse">
                <div className="h-4 bg-[#f1f3f4] rounded w-44" />
                <div className="h-4 bg-[#f1f3f4] rounded w-24" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm text-[#5f6368]">לא נמצאו בחורים התואמים לחיפוש</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead className="hidden md:table-header-group">
                <tr className="border-b border-[#e8eaed] text-xs font-medium text-[#5f6368]">
                  <th className="py-3 pr-5 pl-3 font-medium">שם הבחור</th>
                  <th className="py-3 px-3 font-medium">שיעור ורבנים</th>
                  {isAuthenticated && (
                    <>
                      <th className="py-3 px-3 font-medium">שיחה אחרונה</th>
                      <th className="py-3 pl-5 pr-3 font-medium text-left w-24">מעקב</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8eaed] text-sm">
                {filtered.map((student) => {
                  const latestCall = latestCallByStudent.get(student.id);
                  const noteCount = notesCountByStudent.get(student.id) ?? 0;
                  const remCount = openRemindersByStudent.get(student.id) ?? 0;
                  const gapDays = latestCall ? daysSince(latestCall.callDate) : null;

                  return (
                    <tr
                      key={student.id}
                      onClick={() => onSelectStudent(student)}
                      className="hover:bg-[#f1f3f4]/70 cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-4 md:pr-5 pl-2 md:pl-3">
                        <div className="font-medium text-[#1f1f1f]">{student.fullName}</div>
                        <div className="text-xs text-[#5f6368] md:hidden mt-0.5">
                          שיעור {student.shiur} · {student.rabbanim}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#5f6368] hidden md:table-cell">
                        <span>שיעור {student.shiur}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{student.rabbanim}</span>
                      </td>
                      {isAuthenticated && (
                        <>
                          <td className="py-3 px-2 md:px-3 text-xs whitespace-nowrap">
                            {latestCall ? (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`tabular-nums font-medium ${
                                    gapDays !== null && gapDays <= 7
                                      ? 'text-[#1e8e3e]'
                                      : gapDays !== null && gapDays > 14
                                        ? 'text-[#d93025]'
                                        : 'text-[#1f1f1f]'
                                  }`}
                                >
                                  {formatDisplayDate(latestCall.callDate, true)}
                                </span>
                                <span className="text-[#5f6368] hidden sm:inline" aria-hidden="true">·</span>
                                <span className="text-[#5f6368] hidden sm:inline">
                                  {latestCall.shaliachName}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[#5f6368]">—</span>
                            )}
                          </td>
                          <td className="py-3 pl-4 md:pl-5 pr-2 md:pr-3 text-left">
                            <div className="inline-flex items-center justify-end gap-2 text-xs text-[#5f6368] tabular-nums">
                              {noteCount > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[#1a73e8]"
                                  title="מידע חשוב"
                                >
                                  <Pin className="w-3.5 h-3.5" />
                                  <span>{noteCount}</span>
                                </span>
                              )}
                              {remCount > 0 && (
                                <span
                                  className="inline-flex items-center gap-0.5 text-[#e37400]"
                                  title="תזכורות פתוחות"
                                >
                                  <Bell className="w-3.5 h-3.5" />
                                  <span>{remCount}</span>
                                </span>
                              )}
                              {noteCount === 0 && remCount === 0 && (
                                <span className="hidden md:inline">—</span>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
