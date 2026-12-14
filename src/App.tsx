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
  History,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BackupsView } from './components/BackupsView';
import { CallsFeedView } from './components/CallsFeedView';
import { RemindersView } from './components/RemindersView';
import { ShluchimView } from './components/ShluchimView';
import { StudentDrawer } from './components/StudentDrawer';
import { StudentsTable } from './components/StudentsTable';
import { FIRESTORE_RULES_TEXT } from './data/firestoreRulesText';
import { STUDENTS } from './data/students';
import { ADMIN_EMAIL, auth, db } from './firebase';
import { encodeUsernameToEmail, logoutShaliach } from './lib/authHelpers';
import {
  ensureDaily0001Backup,
  setLiveBackupSource,
} from './lib/backupService';
import { copyTextSafely } from './lib/copyText';
import type {
  BackupSnapshot,
  CallLog,
  NavView,
  Reminder,
  ShaliachProfile,
  StudentNote,
} from './types';

const ADMIN_USERNAME_EMAIL = encodeUsernameToEmail('מנהל');
const ADMIN_LEGACY_UID = 'TkpEq49JEIYUsctw7sgcyCIkH5N2';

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
  const [cloudBackups, setCloudBackups] = useState<BackupSnapshot[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [activeView, setActiveView] = useState<NavView>('students');
  const [viewHistory, setViewHistory] = useState<NavView[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [rulesPending, setRulesPending] = useState(false);
  const [backupsRulesPending, setBackupsRulesPending] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);
  const [showRulesText, setShowRulesText] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!active) return;
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setIsAdminDoc(false);
        return;
      }
      void getDoc(doc(db, 'admins', u.uid))
        .then((snap) => {
          if (active) setIsAdminDoc(snap.exists());
        })
        .catch(() => {
          if (active) setIsAdminDoc(false);
        });
    });

    void auth.authStateReady().then(() => {
      if (!active) return;
      setUser(auth.currentUser);
      setAuthReady(true);
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;

    if (!user) {
      setShluchim([]);
      setCalls([]);
      setNotes([]);
      setReminders([]);
      setRulesPending(false);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    const uid = user.uid;

    const failedPermissionPaths = new Set<string>();
    const markPathOk = (path: string) => {
      failedPermissionPaths.delete(path);
      if (failedPermissionPaths.size === 0) {
        setRulesPending(false);
      }
    };

    const onSnapshotPermissionError = (err: unknown, path: string) => {
      setDataLoading(false);
      const msg = err instanceof Error ? err.message : String(err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'permission-denied' ||
        msg.includes('Missing or insufficient permissions')
      ) {
        failedPermissionPaths.add(path);
        setRulesPending(true);
      }
      console.warn(`Firestore snapshot issue for ${path}:`, msg);
    };

    const shluchimQuery = query(
      collection(db, 'shluchim'),
      where('isPublicViewable', '==', true),
      limit(100)
    );
    const unsubShluchim = onSnapshot(
      shluchimQuery,
      (snap) => {
        markPathOk('shluchim');
        const list = snap.docs.map((d) => d.data() as ShaliachProfile);
        setShluchim(
          list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'he'))
        );
      },
      (err) => onSnapshotPermissionError(err, 'shluchim')
    );

    const publicCallsMap = new Map<string, CallLog>();
    const myCallsMap = new Map<string, CallLog>();
    const syncCalls = () => {
      const merged = new Map<string, CallLog>(publicCallsMap);
      for (const [id, item] of myCallsMap) merged.set(id, item);
      setCalls(Array.from(merged.values()));
    };

    const unsubPublicCalls = onSnapshot(
      query(
        collection(db, 'calls'),
        where('isPublicViewable', '==', true),
        limit(300)
      ),
      (snap) => {
        markPathOk('calls');
        publicCallsMap.clear();
        for (const d of snap.docs) {
          publicCallsMap.set(d.id, { id: d.id, ...(d.data() as Omit<CallLog, 'id'>) });
        }
        syncCalls();
        setDataLoading(false);
      },
      (err) => onSnapshotPermissionError(err, 'calls')
    );

    const unsubMyCalls = onSnapshot(
      query(
        collection(db, 'calls'),
        where('shaliachUid', '==', uid),
        limit(300)
      ),
      (snap) => {
        markPathOk('calls_mine');
        myCallsMap.clear();
        for (const d of snap.docs) {
          myCallsMap.set(d.id, { id: d.id, ...(d.data() as Omit<CallLog, 'id'>) });
        }
        syncCalls();
      },
      (err) => onSnapshotPermissionError(err, 'calls_mine')
    );

    const publicNotesMap = new Map<string, StudentNote>();
    const myNotesMap = new Map<string, StudentNote>();
    const syncNotes = () => {
      const merged = new Map<string, StudentNote>(publicNotesMap);
      for (const [id, item] of myNotesMap) merged.set(id, item);
      setNotes(Array.from(merged.values()));
    };

    const unsubPublicNotes = onSnapshot(
      query(
        collection(db, 'notes'),
        where('isPublicViewable', '==', true),
        limit(300)
      ),
      (snap) => {
        markPathOk('notes');
        publicNotesMap.clear();
        for (const d of snap.docs) {
          publicNotesMap.set(d.id, { id: d.id, ...(d.data() as Omit<StudentNote, 'id'>) });
        }
        syncNotes();
      },
      (err) => onSnapshotPermissionError(err, 'notes')
    );

    const unsubMyNotes = onSnapshot(
      query(
        collection(db, 'notes'),
        where('authorUid', '==', uid),
        limit(300)
      ),
      (snap) => {
        markPathOk('notes_mine');
        myNotesMap.clear();
        for (const d of snap.docs) {
          myNotesMap.set(d.id, { id: d.id, ...(d.data() as Omit<StudentNote, 'id'>) });
        }
        syncNotes();
      },
      (err) => onSnapshotPermissionError(err, 'notes_mine')
    );

    const publicRemindersMap = new Map<string, Reminder>();
    const myRemindersMap = new Map<string, Reminder>();
    const syncReminders = () => {
      const merged = new Map<string, Reminder>(publicRemindersMap);
      for (const [id, item] of myRemindersMap) merged.set(id, item);
      setReminders(Array.from(merged.values()));
    };

    const unsubPublicReminders = onSnapshot(
      query(
        collection(db, 'reminders'),
        where('isPublicViewable', '==', true),
        limit(300)
      ),
      (snap) => {
        markPathOk('reminders');
        publicRemindersMap.clear();
        for (const d of snap.docs) {
          publicRemindersMap.set(d.id, { id: d.id, ...(d.data() as Omit<Reminder, 'id'>) });
        }
        syncReminders();
      },
      (err) => onSnapshotPermissionError(err, 'reminders')
    );

    const unsubMyReminders = onSnapshot(
      query(
        collection(db, 'reminders'),
        where('createdByUid', '==', uid),
        limit(300)
      ),
      (snap) => {
        markPathOk('reminders_mine');
        myRemindersMap.clear();
        for (const d of snap.docs) {
          myRemindersMap.set(d.id, { id: d.id, ...(d.data() as Omit<Reminder, 'id'>) });
        }
        syncReminders();
      },
      (err) => onSnapshotPermissionError(err, 'reminders_mine')
    );

    return () => {
      unsubShluchim();
      unsubPublicCalls();
      unsubMyCalls();
      unsubPublicNotes();
      unsubMyNotes();
      unsubPublicReminders();
      unsubMyReminders();
    };
  }, [authReady, user?.uid]);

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
      (user.email?.toLowerCase() === ADMIN_EMAIL ||
        user.email?.toLowerCase() === ADMIN_USERNAME_EMAIL ||
        user.uid === ADMIN_LEGACY_UID ||
        isAdminDoc)
  );

  useEffect(() => {
    if (!isAdmin) {
      setCloudBackups([]);
      setBackupsRulesPending(false);
      if (activeView === 'backups') {
        setActiveView('students');
      }
      return;
    }

    const backupsQuery = query(collection(db, 'backups'), limit(100));
    const unsubBackups = onSnapshot(
      backupsQuery,
      (snap) => {
        setBackupsRulesPending(false);
        setCloudBackups(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BackupSnapshot, 'id'>),
            source: 'cloud',
          }))
        );
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (
          code === 'permission-denied' ||
          msg.includes('Missing or insufficient permissions')
        ) {
          setBackupsRulesPending(true);
        }
      }
    );

    return () => unsubBackups();
  }, [isAdmin, activeView]);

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

  useEffect(() => {
    setLiveBackupSource({
      calls,
      notes,
      reminders,
      actorUid: user?.uid ?? null,
      actorName: currentUserName,
      dataReady: !dataLoading,
    });
  }, [calls, notes, reminders, user?.uid, currentUserName, dataLoading]);

  useEffect(() => {
    if (!canEdit || dataLoading) return;
    void ensureDaily0001Backup();
    const timer = window.setInterval(() => {
      void ensureDaily0001Backup();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [canEdit, dataLoading]);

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
    { id: 'reminders', label: 'תזכורות', count: user ? String(openRemindersCount) : '', icon: Bell },
    { id: 'calls', label: 'שיחות אחרונות', count: user ? String(calls.length) : '', icon: MessageCircle },
    { id: 'shluchim', label: 'שלוחים', count: user ? String(visibleShluchim.length) : '', icon: UserCheck },
    ...(isAdmin
      ? [
          {
            id: 'backups' as NavView,
            label: 'גיבוי ושחזור',
            count: String(cloudBackups.length),
            icon: History,
          },
        ]
      : []),
  ];

  const viewTitle =
    activeView === 'reminders'
      ? 'תזכורות למעקב'
      : activeView === 'calls'
        ? 'שיחות אחרונות'
        : activeView === 'backups'
          ? 'גיבוי ושחזור'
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
                <div className="absolute left-0 top-full mt-2 w-48 bg-white border border-[#dadce0] rounded-xl shadow-lg py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-[#e8eaed] text-xs text-[#5f6368] truncate">
                    {currentUserName || firstName}
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigateToView('backups');
                      }}
                      className="w-full px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1f1f1f] hover:bg-[#f1f3f4] flex items-center gap-2 transition-colors"
                    >
                      <History className="w-4 h-4 shrink-0 text-[#1a73e8]" />
                      <span>גיבוי ושחזור</span>
                    </button>
                  )}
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
          ) : authReady ? (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>התחברות</span>
            </button>
          ) : (
            <div className="w-20 h-8" aria-hidden="true" />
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
            <div className="bg-white border border-[#dadce0] rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-[#1f1f1f]">
                  יש לפרסם את כללי ה-Firestore Rules בפרויקט shluchimoffice-elad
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
              authReady={authReady}
              isAuthenticated={Boolean(user)}
              isAdmin={isAdmin}
              onClose={() => setSelectedStudentId(null)}
              onOpenAuth={() => setAuthModalOpen(true)}
              onPermissionDenied={() => setRulesPending(true)}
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
                authReady={authReady}
                isAuthenticated={Boolean(user)}
                onOpenAuth={() => setAuthModalOpen(true)}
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
              authReady={authReady}
              isAuthenticated={Boolean(user)}
              isAdmin={isAdmin}
              onOpenAuth={() => setAuthModalOpen(true)}
              onPermissionDenied={() => setRulesPending(true)}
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
              authReady={authReady}
              isAuthenticated={Boolean(user)}
              onOpenAuth={() => setAuthModalOpen(true)}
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
              authReady={authReady}
              isAuthenticated={Boolean(user)}
              isAdmin={isAdmin}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}

          {!selectedStudent && isAdmin && user && activeView === 'backups' && (
            <BackupsView
              cloudBackups={cloudBackups}
              calls={calls}
              notes={notes}
              reminders={reminders}
              currentUserUid={user.uid}
              currentUserName={currentUserName || 'מנהל'}
              backupsRulesPending={backupsRulesPending}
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
