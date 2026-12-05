import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowRight,
  Bell,
  Copy,
  ExternalLink,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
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

function getFirstName(rawName: string | null | undefined): string {
  const cleaned = (rawName || '').trim();
  if (!cleaned) return '';
  const base = cleaned.includes('@') ? cleaned.split('@')[0] : cleaned;
  return base.split(/\s+/)[0] || base;
}

function isHiddenAdminProfile(
  profile: ShaliachProfile,
  currentAdminUid?: string | null
): boolean {
  if (currentAdminUid && profile.uid === currentAdminUid) return true;
  if (profile.uid === 'TkpEq49JEIYUsctw7sgcyCIkH5N2') return true;
  const uname = profile.username.trim().toLowerCase();
  const dname = profile.displayName.trim().toLowerCase();
  if (uname === ADMIN_EMAIL || dname === ADMIN_EMAIL) return true;
  if (uname === 'yossigoshen770' || dname === 'yossigoshen770') return true;
  if (uname === 'מנהל' || dname === 'מנהל') return true;
  if (uname === 'יוסי גושן' || dname === 'יוסי גושן') return true;
  if (uname === 'yossi goshen' || dname === 'yossi goshen') return true;
  return false;
}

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
  const [viewHistory, setViewHistory] = useState<NavView[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [rulesPending, setRulesPending] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (!userMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [userMenuOpen]);

  const isAdmin = Boolean(
    user &&
      (user.email?.toLowerCase() === ADMIN_EMAIL || isAdminDoc)
  );

  useEffect(() => {
    if (!isAdmin || !user) return;
    const staleAdminDocs = shluchim.filter((s) =>
      isHiddenAdminProfile(s, user.uid)
    );
    for (const stale of staleAdminDocs) {
      void deleteDoc(doc(db, 'shluchim', stale.uid)).catch(() => {
        // Non-fatal cleanup
      });
    }
  }, [isAdmin, user, shluchim]);

  const visibleShluchim = useMemo(
    () =>
      shluchim.filter(
        (s) => !isHiddenAdminProfile(s, isAdmin && user ? user.uid : null)
      ),
    [shluchim, isAdmin, user]
  );

  const currentShaliach = useMemo(
    () => (user ? shluchim.find((s) => s.uid === user.uid) ?? null : null),
    [user, shluchim]
  );

  const canEdit = Boolean(authReady && user && (currentShaliach || isAdmin));

  const currentUserName = isAdmin
    ? 'מנהל'
    : currentShaliach?.displayName ||
      user?.displayName ||
      user?.email?.split('@')[0] ||
      null;

  const firstName = getFirstName(currentUserName);

  function navigateToView(nextView: NavView) {
    if (nextView === 'students') {
      setActiveView('students');
      setViewHistory([]);
      setSelectedStudentId(null);
      return;
    }
    if (nextView !== activeView) {
      setViewHistory((prev) => [...prev.slice(-15), activeView]);
      setActiveView(nextView);
    }
    setSelectedStudentId(null);
  }

  const canGoBack = Boolean(
    authModalOpen ||
      mobileMenuOpen ||
      selectedStudentId ||
      viewHistory.length > 0 ||
      activeView !== 'students'
  );

  function handleBack() {
    if (authModalOpen) {
      setAuthModalOpen(false);
      return;
    }
    if (mobileMenuOpen) {
      setMobileMenuOpen(false);
      return;
    }
    if (selectedStudentId) {
      setSelectedStudentId(null);
      return;
    }
    if (viewHistory.length > 0) {
      const prev = viewHistory[viewHistory.length - 1];
      setViewHistory((h) => h.slice(0, -1));
      setActiveView(prev);
      return;
    }
    if (activeView !== 'students') {
      setActiveView('students');
    }
  }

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
    { id: 'calls', label: 'שיחות אחרונות', count: String(calls.length), icon: MessageCircle },
    { id: 'shluchim', label: 'שלוחים', count: String(visibleShluchim.length), icon: UserCheck },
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
        <div className="flex items-center gap-1.5 min-w-0">
          {canGoBack && (
            <button
              type="button"
              onClick={handleBack}
              aria-label="חזור אחורה"
              className="p-2 rounded-full text-[#444746] hover:bg-[#e8eaed] transition-colors shrink-0"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          )}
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
              navigateToView('students');
            }}
            aria-label="דף הבית"
            className="flex items-center shrink-0"
          >
            <img
              src="/logo.jpeg"
              alt="לוגו"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-[#e8eaed] bg-white shrink-0"
            />
          </a>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <div ref={userMenuRef} className="relative flex items-center gap-2.5">
              {firstName && (
                <span className="text-xs sm:text-sm font-medium text-[#1f1f1f] truncate max-w-[140px]">
                  שלום {firstName}
                </span>
              )}
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                aria-label="תפריט משתמש"
                aria-expanded={userMenuOpen}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#d3e3fd] hover:bg-[#c2d7fa] text-[#041e49] flex items-center justify-center text-xs sm:text-sm font-semibold shrink-0 transition-colors"
              >
                {firstName?.slice(0, 1) || currentUserName?.slice(0, 1) || 'ש'}
              </button>

              {userMenuOpen && (
                <div className="absolute left-0 top-full mt-2 w-44 bg-white border border-[#dadce0] rounded-xl shadow-lg py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-[#e8eaed] text-xs text-[#5f6368] truncate">
                    {currentUserName || firstName}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      void logoutShaliach();
                    }}
                    className="w-full px-3.5 py-2 text-xs sm:text-sm font-medium text-[#d93025] hover:bg-[#fce8e6]/60 flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>יציאה</span>
                  </button>
                </div>
              )}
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
              <img
                src="/logo.jpeg"
                alt="לוגו"
                className="w-8 h-8 rounded-lg object-cover border border-[#e8eaed] bg-white"
              />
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
                      navigateToView(item.id);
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
                  onClick={() => navigateToView(item.id)}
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

          {!selectedStudent && activeView !== 'students' && (
            <h1 className="text-lg font-semibold text-[#1f1f1f]">{viewTitle}</h1>
          )}

          {selectedStudent && (
            <StudentDrawer
              student={selectedStudent}
              calls={calls}
              notes={notes}
              reminders={reminders}
              shluchim={visibleShluchim}
              currentUserUid={user?.uid ?? null}
              currentUserName={currentUserName}
              canEdit={canEdit}
              isAdmin={isAdmin}
              onClose={() => setSelectedStudentId(null)}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}

          {activeView === 'students' && (
            <div className={selectedStudent ? 'hidden' : ''}>
              <StudentsTable
                students={STUDENTS}
                calls={calls}
                notes={notes}
                reminders={reminders}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                loading={dataLoading}
                onSelectStudent={(s) => {
                  setSelectedStudentId(s.id);
                  window.scrollTo({ top: 0 });
                }}
              />
            </div>
          )}

          {!selectedStudent && activeView === 'reminders' && (
            <RemindersView
              reminders={reminders}
              currentUserUid={user?.uid ?? null}
              canEdit={canEdit}
              isAdmin={isAdmin}
              onSelectStudent={(s) => {
                setSelectedStudentId(s.id);
                window.scrollTo({ top: 0 });
              }}
            />
          )}

          {!selectedStudent && activeView === 'calls' && (
            <CallsFeedView
              calls={calls}
              shluchim={visibleShluchim}
              searchQuery={searchQuery}
              onSelectStudent={(s) => {
                setSelectedStudentId(s.id);
                window.scrollTo({ top: 0 });
              }}
            />
          )}

          {!selectedStudent && activeView === 'shluchim' && (
            <ShluchimView
              shluchim={visibleShluchim}
              calls={calls}
              notes={notes}
              isAdmin={isAdmin}
            />
          )}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
