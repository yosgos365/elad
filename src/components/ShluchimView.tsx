import { Trash2 } from 'lucide-react';
import { removeShaliachAdmin } from '../lib/firestoreActions';
import type { CallLog, ShaliachProfile, StudentNote } from '../types';

interface ShluchimViewProps {
  shluchim: ShaliachProfile[];
  calls: CallLog[];
  notes: StudentNote[];
  isAdmin: boolean;
}

export function ShluchimView({ shluchim, calls, notes, isAdmin }: ShluchimViewProps) {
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
