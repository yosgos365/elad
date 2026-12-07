import { Lock, Trash2 } from 'lucide-react';
import { removeShaliachAdmin } from '../lib/firestoreActions';
import type { CallLog, ShaliachProfile, StudentNote } from '../types';
import { AuthRequiredCard } from './AuthRequiredCard';

interface ShluchimViewProps {
  shluchim: ShaliachProfile[];
  calls: CallLog[];
  notes: StudentNote[];
  authReady: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  onOpenAuth: () => void;
}

export function ShluchimView({
  shluchim,
  calls,
  notes,
  authReady,
  isAuthenticated,
  isAdmin,
  onOpenAuth,
}: ShluchimViewProps) {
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
        title="רשימת השלוחים זמינה למשתמשים מחוברים בלבד"
        onOpenAuth={onOpenAuth}
      />
    );
  }

  return (
    <div className="bg-white border border-[#dadce0] rounded-2xl overflow-hidden">
      {shluchim.length === 0 ? (
        <p className="py-12 px-6 text-center text-sm text-[#5f6368]">
          אין שלוחים רשומים עדיין
        </p>
      ) : (
        <div className="divide-y divide-[#e8eaed]">
          {shluchim.map((shaliach) => {
            const callsCount = calls.filter((c) => c.shaliachUid === shaliach.uid).length;
            const notesCount = notes.filter((n) => n.authorUid === shaliach.uid).length;

            return (
              <div
                key={shaliach.uid}
                className="px-5 py-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#d3e3fd] text-[#041e49] flex items-center justify-center text-sm font-semibold shrink-0">
                    {shaliach.displayName.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#1f1f1f] truncate">
                      {shaliach.displayName}
                    </div>
                    <div className="text-xs text-[#5f6368] mt-0.5 flex items-center gap-2 tabular-nums">
                      <span>{callsCount} שיחות</span>
                      <span aria-hidden="true">·</span>
                      <span>{notesCount} הערות</span>
                      {shaliach.isPublicViewable === false && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            <span>פרטי</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void removeShaliachAdmin(shaliach.uid)}
                    aria-label="הסר שליח"
                    className="p-2 rounded-lg text-[#5f6368] hover:text-[#d93025] hover:bg-[#fce8e6] transition-colors shrink-0"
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
  );
}
