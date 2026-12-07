import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { STUDENTS } from '../data/students';
import { formatDisplayDate } from '../lib/dateUtils';
import type { CallLog, ShaliachProfile, Student } from '../types';
import { AuthRequiredCard } from './AuthRequiredCard';

interface CallsFeedViewProps {
  calls: CallLog[];
  shluchim: ShaliachProfile[];
  searchQuery: string;
  authReady: boolean;
  isAuthenticated: boolean;
  onOpenAuth: () => void;
  onSelectStudent: (student: Student) => void;
}

export function CallsFeedView({
  calls,
  shluchim,
  searchQuery,
  authReady,
  isAuthenticated,
  onOpenAuth,
  onSelectStudent,
}: CallsFeedViewProps) {
  const [shaliachFilter, setShaliachFilter] = useState<string>('all');

  const studentById = useMemo(
    () => new Map(STUDENTS.map((s) => [s.id, s])),
    []
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return calls
      .filter((c) => {
        if (shaliachFilter !== 'all' && c.shaliachUid !== shaliachFilter) return false;
        if (q) {
          const hay = `${c.studentName} ${c.shaliachName} ${c.summary}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.callDate.localeCompare(a.callDate));
  }, [calls, shaliachFilter, searchQuery]);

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
        title="יומן השיחות זמין למשתמשים מחוברים בלבד"
        onOpenAuth={onOpenAuth}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <select
          aria-label="סינון לפי שליח"
          value={shaliachFilter}
          onChange={(e) => setShaliachFilter(e.target.value)}
          className="px-3 py-1.5 text-xs font-medium bg-white border border-[#dadce0] rounded-lg text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]"
        >
          <option value="all">כל השלוחים ({calls.length})</option>
          {shluchim.map((s) => (
            <option key={s.uid} value={s.uid}>
              {s.displayName}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#dadce0] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <p className="py-12 px-6 text-center text-sm text-[#5f6368]">
            אין שיחות מתועדות עדיין
          </p>
        ) : (
          <div className="divide-y divide-[#e8eaed]">
            {filtered.map((call) => {
              const student = studentById.get(call.studentId);
              const isPrivate = call.isPublicViewable === false;
              return (
                <div
                  key={call.id}
                  onClick={() => student && onSelectStudent(student)}
                  className="px-5 py-4 hover:bg-[#f8f9fa] cursor-pointer transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-semibold text-[#1f1f1f]">
                        {call.studentName}
                      </span>
                      {isPrivate && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f1f3f4] text-[#444746] text-[11px] font-medium">
                          <Lock className="w-3 h-3" />
                          <span>פרטי</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#5f6368]">
                      <span>{call.shaliachName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDisplayDate(call.callDate)}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#444746] line-clamp-2 leading-relaxed">
                    {call.summary}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
