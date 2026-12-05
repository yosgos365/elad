import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Bell,
  Copy,
  ExternalLink,
  LogIn,
  LogOut,
  Menu,
  PhoneCall,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { CallsFeedView } from './components/CallsFeedView';
import { RemindersView } from './components/RemindersView';
import { ShluchimView } from './components/ShluchimView';
import { StudentDrawer } from './components/StudentDrawer';
import { StudentsTable } from './components/StudentsTable';
import { FIRESTORE_RULES_TEXT } from './data/firestoreRulesText';
import { STUDENTS } from './data/students';
import { ADMIN_EMAIL, auth, db } from './firebase';
import { logoutShaliach } from './lib/authHelpers';
import type {
  CallLog,
  NavView,
  Reminder,
  ShaliachProfile,
  StudentNote,
} from './types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  const [shluchim, setShluchim] = useState<ShaliachProfile[]>([]);
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [activeView, setActiveView] = useState<NavView>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rulesPending, setRulesPending] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setIsAdminDoc(false);
        return;
      }
      void getDoc(doc(db, 'admins', u.uid))
        .then((snap) => setIsAdminDoc(snap.exists()))
        .catch(() => setIsAdminDoc(false));
    });
    return unsub;
  }, []);

  useEffect(() => {
    const onSnapshotPermissionError = (err: unknown, path: string) => {
      setDataLoading(false);
      setRulesPending(true);
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Firestore rules pending for ${path}:`, msg);
    };

    const shluchimQuery = query(
      collection(db, 'shluchim'),
      where('isPublicViewable', '==', true),
      limit(100)
    );
    const unsubShluchim = onSnapshot(
      shluchimQuery,
      (snap) => {
        setRulesPending(false);
        const list = snap.docs.map((d) => d.data() as ShaliachProfile);
        setShluchim(
          list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'he'))
        );
      },
      (err) => onSnapshotPermissionError(err, 'shluchim')
    );

    const callsQuery = query(
      collection(db, 'calls'),
      where('isPublicViewable', '==', true),
      limit(300)
    );
    const unsubCalls = onSnapshot(
      callsQuery,
      (snap) => {
        setRulesPending(false);
        setCalls(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CallLog, 'id'>),
          }))
        );
        setDataLoading(false);
      },
      (err) => onSnapshotPermissionError(err, 'calls')
    );

    const notesQuery = query(
      collection(db, 'notes'),
      where('isPublicViewable', '==', true),
      limit(300)
    );
    const unsubNotes = onSnapshot(
      notesQuery,
      (snap) => {
        setNotes(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StudentNote, 'id'>),
          }))
        );
      },
      (err) => onSnapshotPermissionError(err, 'notes')
    );

    const remindersQuery = query(
      collection(db, 'reminders'),
      where('isPublicViewable', '==', true),
      limit(300)
    );
    const unsubReminders = onSnapshot(
      remindersQuery,
      (snap) => {
        setReminders(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Reminder, 'id'>),
          }))
        );
      },
      (err) => onSnapshotPermissionError(err, 'reminders')
    );

    return () => {
      unsubShluchim();
      unsubCalls();
      unsubNotes();
      unsubReminders();
    };
  }, []);

  const isAdmin = Boolean(
    user &&
      ((user.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified) ||
        isAdminDoc)
  );

  const currentShaliach = useMemo(
    () => (user ? shluchim.find((s) => s.uid === user.uid) ?? null : null),
    [user, shluchim]
  );

  const canEdit = Boolean(authReady && user && (currentShaliach || isAdmin));

  const currentUserName =
    currentShaliach?.displayName ||
    (isAdmin ? 'מנהל' : null) ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    null;

  const selectedStudent = useMemo(
    () => STUDENTS.find((s) => s.id === selectedStudentId) ?? null,
    [selectedStudentId]
  );

  const openRemindersCount = useMemo(
    () => reminders.filter((r) => r.status === 'open').length,
    [reminders]
  );

  const navItems: {
    id: NavView;
    label: string;
    count: string;
    icon: typeof Users;
  }[] = [
    { id: 'students', label: 'בחורים', count: String(STUDENTS.length), icon: Users },
    { id: 'reminders', label: 'תזכורות', count: String(openRemindersCount), icon: Bell },
    { id: 'calls', label: 'שיחות אחרונות', count: String(calls.length), icon: PhoneCall },
    { id: 'shluchim', label: 'שלוחים', count: String(shluchim.length), icon: UserCheck },
  ];

  const viewTitle =
    activeView === 'reminders'
      ? 'תזכורות למעקב'
      : activeView === 'calls'
        ? 'שיחות אחרונות'
        : 'שלוחים';

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f9fa] text-[#1f1f1f]">
      <header className="h-14 lg:h-16 bg-[#f8f9fa] border-b border-[#e8eaed] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="תפריט"
            className="lg:hidden p-2 rounded-full text-[#444746] hover:bg-[#e8eaed] transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('students');
              setSelectedStudentId(null);
            }}
            className="flex items-center gap-2 whitespace-nowrap min-w-0"
          >
            <img
              src="/logo.jpeg"
              alt="Shluchim Office - Total Elad"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-[#e8eaed] bg-white shrink-0"
            />
            <span className="text-sm sm:text-lg font-medium tracking-tight text-[#1f1f1f] font-[var(--font-display)] truncate">
              Shluchim Office - Total Elad
            </span>
          </a>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-[#1f1f1f]">
                <span className="w-8 h-8 rounded-full bg-[#d3e3fd] text-[#041e49] flex items-center justify-center text-xs font-semibold shrink-0">
                  {currentUserName?.slice(0, 1) || 'ש'}
                </span>
                <span className="hidden sm:inline truncate max-w-[140px]">
                  {currentUserName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void logoutShaliach()}
                className="px-2.5 py-1.5 text-xs font-medium text-[#444746] hover:bg-[#e8eaed] rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">יציאה</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>התחברות</span>
            </button>
          )}
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-black/30"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-64 bg-white h-full p-3 shadow-xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-3 py-2 mb-2 border-b border-[#e8eaed]">
              <div className="flex items-center gap-2">
                <img
                  src="/logo.jpeg"
                  alt="Shluchim Office"
                  className="w-7 h-7 rounded-md object-cover border border-[#e8eaed] bg-white"
                />
                <span className="text-sm font-medium text-[#1f1f1f] font-[var(--font-display)]">
                  Shluchim Office
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="סגור תפריט"
                className="p-1.5 rounded-full text-[#5f6368] hover:bg-[#f1f3f4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full px-4 py-2.5 rounded-full text-sm font-medium flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-[#d3e3fd] text-[#041e49]'
                        : 'text-[#444746] hover:bg-[#f1f3f4]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <span className="text-xs tabular-nums">{item.count}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        <aside className="hidden lg:block w-60 shrink-0 p-3">
          <nav className="space-y-1 sticky top-20" aria-label="ניווט ראשי">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`w-full px-4 py-2.5 rounded-full text-sm font-medium flex items-center justify-between transition-colors ${
                    active
                      ? 'bg-[#d3e3fd] text-[#041e49]'
                      : 'text-[#444746] hover:bg-[#e8eaed]/70'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-xs tabular-nums">{item.count}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 p-3 sm:p-4 lg:p-6 space-y-4">
          {rulesPending && (
            <div className="bg-white border border-[#dadce0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-[#1f1f1f]">
                יש לפרסם את כללי ה-Firestore Rules בפרויקט shluchimoffice-elad
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(FIRESTORE_RULES_TEXT);
                    setCopiedRules(true);
                    setTimeout(() => setCopiedRules(false), 2500);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-[#1a73e8] bg-[#f0f4f9] hover:bg-[#d3e3fd] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedRules ? 'הועתק' : 'העתק Rules'}</span>
                </button>
                <a
                  href="https://console.firebase.google.com/project/shluchimoffice-elad/firestore/rules"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>פתח Firestore Rules</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {activeView !== 'students' && (
            <h1 className="text-lg font-semibold text-[#1f1f1f]">{viewTitle}</h1>
          )}

          {activeView === 'students' && (
            <StudentsTable
              students={STUDENTS}
              calls={calls}
              notes={notes}
              reminders={reminders}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              loading={dataLoading}
              onSelectStudent={(s) => setSelectedStudentId(s.id)}
            />
          )}

          {activeView === 'reminders' && (
            <RemindersView
              reminders={reminders}
              currentUserUid={user?.uid ?? null}
              canEdit={canEdit}
              isAdmin={isAdmin}
              onSelectStudent={(s) => setSelectedStudentId(s.id)}
            />
          )}

          {activeView === 'calls' && (
            <CallsFeedView
              calls={calls}
              shluchim={shluchim}
              searchQuery={searchQuery}
              onSelectStudent={(s) => setSelectedStudentId(s.id)}
            />
          )}

          {activeView === 'shluchim' && (
            <ShluchimView
              shluchim={shluchim}
              calls={calls}
              notes={notes}
              isAdmin={isAdmin}
            />
          )}
        </main>
      </div>

      <StudentDrawer
        student={selectedStudent}
        calls={calls}
        notes={notes}
        reminders={reminders}
        shluchim={shluchim}
        currentUserUid={user?.uid ?? null}
        currentUserName={currentUserName}
        canEdit={canEdit}
        isAdmin={isAdmin}
        onClose={() => setSelectedStudentId(null)}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
