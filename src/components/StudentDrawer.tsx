import { useState, type FormEvent } from 'react';
import {
  Bell,
  Bookmark,
  Check,
  Pencil,
  PhoneCall,
  Pin,
  PinOff,
  Trash2,
  X,
} from 'lucide-react';
import { formatDisplayDate, isOverdue, todayIsoDate } from '../lib/dateUtils';
import {
  createCallLog,
  createReminder,
  createStudentNote,
  removeCallLog,
  removeReminder,
  removeStudentNote,
  toggleReminderStatus,
  updateCallLog,
  updateStudentNote,
} from '../lib/firestoreActions';
import { HebrewDatePicker } from './HebrewDatePicker';
import type {
  CallLog,
  Reminder,
  ShaliachProfile,
  Student,
  StudentNote,
} from '../types';

interface StudentDrawerProps {
  student: Student | null;
  calls: CallLog[];
  notes: StudentNote[];
  reminders: Reminder[];
  shluchim: ShaliachProfile[];
  currentUserUid: string | null;
  currentUserName: string | null;
  canEdit: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onOpenAuth: () => void;
}

type DrawerTab = 'calls' | 'notes' | 'reminders';

export function StudentDrawer({
  student,
  calls,
  notes,
  reminders,
  shluchim,
  currentUserUid,
  currentUserName,
  canEdit,
  isAdmin,
  onClose,
  onOpenAuth,
}: StudentDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('calls');

  // Call form state
  const [callDate, setCallDate] = useState(todayIsoDate);
  const [callSummary, setCallSummary] = useState('');
  const [editingCallId, setEditingCallId] = useState<string | null>(null);
  const [editCallDate, setEditCallDate] = useState('');
  const [editCallSummary, setEditCallSummary] = useState('');

  // Note form state
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(true);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteContent, setEditNoteContent] = useState('');
  const [editNotePinned, setEditNotePinned] = useState(true);

  // Reminder form state
  const [remTitle, setRemTitle] = useState('');
  const [remDueDate, setRemDueDate] = useState(todayIsoDate);
  const [remAssigneeUid, setRemAssigneeUid] = useState('');

  const [submitting, setSubmitting] = useState(false);

  if (!student) return null;

  const studentCalls = calls
    .filter((c) => c.studentId === student.id)
    .sort((a, b) => b.callDate.localeCompare(a.callDate));

  const studentNotes = notes
    .filter((n) => n.studentId === student.id)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const studentReminders = reminders
    .filter((r) => r.studentId === student.id)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return a.dueDate.localeCompare(b.dueDate);
    });

  const openRemindersCount = studentReminders.filter((r) => r.status === 'open').length;

  async function handleAddCall(e: FormEvent) {
    e.preventDefault();
    if (!student || !currentUserUid || !currentUserName || !callSummary.trim()) return;
    setSubmitting(true);
    try {
      await createCallLog({
        studentId: student.id,
        studentName: student.fullName,
        shaliachUid: currentUserUid,
        shaliachName: currentUserName,
        callDate: callDate || todayIsoDate(),
        summary: callSummary,
      });
      setCallSummary('');
      setCallDate(todayIsoDate());
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEditCall(callId: string) {
    if (!editCallSummary.trim()) return;
    setSubmitting(true);
    try {
      await updateCallLog({
        callId,
        callDate: editCallDate,
        summary: editCallSummary,
      });
      setEditingCallId(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!student || !currentUserUid || !currentUserName || !noteContent.trim()) return;
    setSubmitting(true);
    try {
      await createStudentNote({
        studentId: student.id,
        studentName: student.fullName,
        content: noteContent,
        pinned: notePinned,
        authorUid: currentUserUid,
        authorName: currentUserName,
      });
      setNoteContent('');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEditNote(noteId: string) {
    if (!editNoteContent.trim()) return;
    setSubmitting(true);
    try {
      await updateStudentNote({
        noteId,
        content: editNoteContent,
        pinned: editNotePinned,
      });
      setEditingNoteId(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddReminder(e: FormEvent) {
    e.preventDefault();
    if (!student || !currentUserUid || !currentUserName || !remTitle.trim()) return;
    const chosenShaliach = shluchim.find((s) => s.uid === remAssigneeUid);
    const assignedUid = chosenShaliach ? chosenShaliach.uid : currentUserUid;
    const assignedName = chosenShaliach ? chosenShaliach.displayName : currentUserName;

    setSubmitting(true);
    try {
      await createReminder({
        studentId: student.id,
        studentName: student.fullName,
        title: remTitle,
        dueDate: remDueDate || todayIsoDate(),
        assignedUid,
        assignedName,
        createdByUid: currentUserUid,
        createdByName: currentUserName,
      });
      setRemTitle('');
      setRemDueDate(todayIsoDate());
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/25"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-xl bg-white h-full border-r border-[#dadce0] shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        aria-label={student.fullName}
      >
        <div className="px-6 py-5 border-b border-[#e8eaed] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-[#1f1f1f] truncate">
              {student.fullName}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5f6368]">
              <span className="tabular-nums">מס׳ {student.number}</span>
              <span aria-hidden="true">·</span>
              <span>שיעור {student.shiur}</span>
              <span aria-hidden="true">·</span>
              <span>{student.rabbanim}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!canEdit && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3 py-1.5 text-xs font-medium text-[#1a73e8] bg-[#f0f4f9] hover:bg-[#d3e3fd] rounded-lg transition-colors whitespace-nowrap"
              >
                התחבר לעריכה
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="סגור"
              className="p-2 rounded-full text-[#5f6368] hover:bg-[#f1f3f4] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 flex border-b border-[#e8eaed] gap-6">
          <button
            type="button"
            onClick={() => setTab('calls')}
            className={`py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
              tab === 'calls'
                ? 'border-[#1a73e8] text-[#1a73e8]'
                : 'border-transparent text-[#5f6368] hover:text-[#1f1f1f]'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            <span>שיחות</span>
            <span className="tabular-nums text-xs">({studentCalls.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
              tab === 'notes'
                ? 'border-[#1a73e8] text-[#1a73e8]'
                : 'border-transparent text-[#5f6368] hover:text-[#1f1f1f]'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>מידע חשוב</span>
            <span className="tabular-nums text-xs">({studentNotes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('reminders')}
            className={`py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap ${
              tab === 'reminders'
                ? 'border-[#1a73e8] text-[#1a73e8]'
                : 'border-transparent text-[#5f6368] hover:text-[#1f1f1f]'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>תזכורות</span>
            <span className="tabular-nums text-xs">({openRemindersCount})</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {tab === 'calls' && (
            <>
              {canEdit && (
                <form
                  onSubmit={handleAddCall}
                  className="bg-[#f8f9fa] border border-[#dadce0] rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="call-date"
                      className="text-xs font-medium text-[#444746]"
                    >
                      תאריך השיחה
                    </label>
                    <HebrewDatePicker
                      id="call-date"
                      value={callDate}
                      onChange={setCallDate}
                    />
                  </div>
                  <textarea
                    rows={3}
                    required
                    maxLength={2000}
                    value={callSummary}
                    onChange={(e) => setCallSummary(e.target.value)}
                    placeholder="מה דיברתם בשיחה?"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#dadce0] rounded-lg focus:outline-none focus:border-[#1a73e8] resize-y"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting || !callSummary.trim()}
                      className="px-4 py-2 text-sm font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] disabled:opacity-50 rounded-lg transition-colors"
                    >
                      שמור שיחה
                    </button>
                  </div>
                </form>
              )}

              {studentCalls.length === 0 ? (
                <p className="text-sm text-[#5f6368] py-8 text-center">
                  טרם תועדו שיחות עם בחור זה
                </p>
              ) : (
                <div className="divide-y divide-[#e8eaed]">
                  {studentCalls.map((call) => {
                    const isOwner = call.shaliachUid === currentUserUid || isAdmin;
                    const isEditing = editingCallId === call.id;
                    return (
                      <div key={call.id} className="py-4 first:pt-0">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2 text-xs text-[#5f6368]">
                            <span className="font-medium text-[#1f1f1f]">
                              {call.shaliachName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatDisplayDate(call.callDate)}
                            </span>
                          </div>
                          {canEdit && isOwner && !isEditing && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCallId(call.id);
                                  setEditCallDate(call.callDate);
                                  setEditCallSummary(call.summary);
                                }}
                                aria-label="ערוך"
                                className="p-1.5 rounded-lg text-[#5f6368] hover:bg-[#f1f3f4] transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void removeCallLog(call.id)}
                                aria-label="מחק"
                                className="p-1.5 rounded-lg text-[#5f6368] hover:text-[#d93025] hover:bg-[#fce8e6] transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                        {isEditing ? (
                          <div className="space-y-2 mt-2">
                            <HebrewDatePicker
                              value={editCallDate}
                              onChange={setEditCallDate}
                            />
                            <textarea
                              rows={3}
                              maxLength={2000}
                              value={editCallSummary}
                              onChange={(e) => setEditCallSummary(e.target.value)}
                              className="w-full px-3 py-2 text-sm bg-white border border-[#dadce0] rounded-lg"
                            />
                            <div className="flex items-center gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => setEditingCallId(null)}
                                className="px-3 py-1.5 text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4] rounded-lg"
                              >
                                ביטול
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleSaveEditCall(call.id)}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg"
                              >
                                שמור
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-[#1f1f1f] whitespace-pre-wrap leading-relaxed">
                            {call.summary}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'notes' && (
            <>
              {canEdit && (
                <form
                  onSubmit={handleAddNote}
                  className="bg-[#f8f9fa] border border-[#dadce0] rounded-xl p-4 space-y-3"
                >
                  <textarea
                    rows={3}
                    required
                    maxLength={2000}
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder="מידע חשוב שחשוב שהשלוחים ידעו או יזכרו..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#dadce0] rounded-lg focus:outline-none focus:border-[#1a73e8] resize-y"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs text-[#444746] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notePinned}
                        onChange={(e) => setNotePinned(e.target.checked)}
                        className="rounded border-[#dadce0] text-[#1a73e8]"
                      />
                      <span>נעוץ בראש</span>
                    </label>
                    <button
                      type="submit"
                      disabled={submitting || !noteContent.trim()}
                      className="px-4 py-2 text-sm font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] disabled:opacity-50 rounded-lg transition-colors"
                    >
                      הוסף מידע
                    </button>
                  </div>
                </form>
              )}

              {studentNotes.length === 0 ? (
                <p className="text-sm text-[#5f6368] py-8 text-center">
                  אין מידע חשוב רשום
                </p>
              ) : (
                <div className="divide-y divide-[#e8eaed]">
                  {studentNotes.map((note) => {
                    const isOwner = note.authorUid === currentUserUid || isAdmin;
                    const isEditing = editingNoteId === note.id;
                    return (
                      <div key={note.id} className="py-4 first:pt-0">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2 text-xs text-[#5f6368]">
                            {note.pinned && (
                              <Pin className="w-3.5 h-3.5 text-[#1a73e8]" />
                            )}
                            <span className="font-medium text-[#1f1f1f]">
                              {note.authorName}
                            </span>
                            {note.pinned && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#1a73e8]">נעוץ</span>
                              </>
                            )}
                          </div>
                          {canEdit && !isEditing && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void updateStudentNote({
                                    noteId: note.id,
                                    content: note.content,
                                    pinned: !note.pinned,
                                  })
                                }
                                aria-label={note.pinned ? 'בטל נעיצה' : 'נעץ'}
                                className="p-1.5 rounded-lg text-[#5f6368] hover:bg-[#f1f3f4] transition-colors"
                              >
                                {note.pinned ? (
                                  <PinOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Pin className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteId(note.id);
                                  setEditNoteContent(note.content);
                                  setEditNotePinned(note.pinned);
                                }}
                                aria-label="ערוך"
                                className="p-1.5 rounded-lg text-[#5f6368] hover:bg-[#f1f3f4] transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => void removeStudentNote(note.id)}
                                  aria-label="מחק"
                                  className="p-1.5 rounded-lg text-[#5f6368] hover:text-[#d93025] hover:bg-[#fce8e6] transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        {isEditing ? (
                          <div className="space-y-2 mt-2">
                            <textarea
                              rows={3}
                              maxLength={2000}
                              value={editNoteContent}
                              onChange={(e) => setEditNoteContent(e.target.value)}
                              className="w-full px-3 py-2 text-sm bg-white border border-[#dadce0] rounded-lg"
                            />
                            <div className="flex items-center gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => setEditingNoteId(null)}
                                className="px-3 py-1.5 text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4] rounded-lg"
                              >
                                ביטול
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleSaveEditNote(note.id)}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg"
                              >
                                שמור
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-[#1f1f1f] whitespace-pre-wrap leading-relaxed">
                            {note.content}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'reminders' && (
            <>
              {canEdit && (
                <form
                  onSubmit={handleAddReminder}
                  className="bg-[#f8f9fa] border border-[#dadce0] rounded-xl p-4 space-y-3"
                >
                  <input
                    type="text"
                    required
                    maxLength={300}
                    value={remTitle}
                    onChange={(e) => setRemTitle(e.target.value)}
                    placeholder="תזכורת למעקב (לדוגמה: לבדוק איך הסתדר בחברותא)"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#dadce0] rounded-lg focus:outline-none focus:border-[#1a73e8]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="rem-date"
                        className="block text-xs text-[#5f6368] mb-1"
                      >
                        תאריך יעד
                      </label>
                      <HebrewDatePicker
                        id="rem-date"
                        value={remDueDate}
                        onChange={setRemDueDate}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="rem-assignee"
                        className="block text-xs text-[#5f6368] mb-1"
                      >
                        שליח אחראי
                      </label>
                      <select
                        id="rem-assignee"
                        value={remAssigneeUid || currentUserUid || ''}
                        onChange={(e) => setRemAssigneeUid(e.target.value)}
                        className="w-full px-3 py-1.5 text-sm bg-white border border-[#dadce0] rounded-lg focus:outline-none focus:border-[#1a73e8]"
                      >
                        {shluchim.map((s) => (
                          <option key={s.uid} value={s.uid}>
                            {s.displayName}
                          </option>
                        ))}
                        {currentUserUid &&
                          !shluchim.some((s) => s.uid === currentUserUid) && (
                            <option value={currentUserUid}>
                              {currentUserName || 'אני'}
                            </option>
                          )}
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting || !remTitle.trim()}
                      className="px-4 py-2 text-sm font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] disabled:opacity-50 rounded-lg transition-colors"
                    >
                      הוסף תזכורת
                    </button>
                  </div>
                </form>
              )}

              {studentReminders.length === 0 ? (
                <p className="text-sm text-[#5f6368] py-8 text-center">
                  אין תזכורות מעקב
                </p>
              ) : (
                <div className="divide-y divide-[#e8eaed]">
                  {studentReminders.map((rem) => {
                    const overdue = rem.status === 'open' && isOverdue(rem.dueDate);
                    const canDelete =
                      rem.createdByUid === currentUserUid ||
                      rem.assignedUid === currentUserUid ||
                      isAdmin;
                    return (
                      <div
                        key={rem.id}
                        className="py-3.5 first:pt-0 flex items-start justify-between gap-3"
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
                            aria-label={
                              rem.status === 'done' ? 'סמן כפתוחה' : 'סמן כהושלמה'
                            }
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
                              className={`text-sm ${
                                rem.status === 'done'
                                  ? 'line-through text-[#5f6368]'
                                  : 'text-[#1f1f1f]'
                              }`}
                            >
                              {rem.title}
                            </p>
                            <div className="mt-1 flex items-center gap-2 text-xs text-[#5f6368]">
                              <span
                                className={`tabular-nums ${
                                  overdue ? 'text-[#d93025] font-medium' : ''
                                }`}
                              >
                                {formatDisplayDate(rem.dueDate)}
                                {overdue ? ' (באיחור)' : ''}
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
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
