import { useState, type FormEvent } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { loginShaliach, loginWithGoogle, registerShaliach } from '../lib/authHelpers';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  function mapAuthError(err: unknown): string {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return 'יש להפעיל Email/Password ב-Firebase Console תחת Authentication';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'שם משתמש זה כבר רשום במערכת';
    }
    if (
      msg.includes('auth/invalid-credential') ||
      msg.includes('auth/wrong-password') ||
      msg.includes('auth/user-not-found')
    ) {
      return 'שם משתמש או סיסמה שגויים';
    }
    if (msg.includes('auth/weak-password')) {
      return 'הסיסמה חייבת להכיל לפחות 6 תווים';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'חלון ההתחברות נסגר לפני השלמת הפעולה';
    }
    if (msg.includes('auth/popup-blocked')) {
      return 'הדפדפן חסם את חלון ההתחברות, יש לאפשר חלונות קופצים';
    }
    if (msg.includes('auth/unauthorized-domain')) {
      return 'הדומיין הנוכחי אינו מאושר ב-Firebase Authentication';
    }
    return 'ההתחברות נכשלה, נסה שוב';
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');
    if (!username.trim() || !password) {
      setErrorMsg('נא למלא שם משתמש וסיסמה');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await loginShaliach({ username, password });
      } else {
        await registerShaliach({ username, password });
      }
      onClose();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setErrorMsg('');
    setLoading(true);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/operation-not-allowed')) {
        setErrorMsg('יש להפעיל Google Sign-In ב-Firebase Console תחת Authentication');
      } else {
        setErrorMsg(mapAuthError(err));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white border border-[#dadce0] rounded-2xl w-full max-w-sm max-h-[92vh] overflow-y-auto shadow-lg">
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="חזור"
              className="p-1.5 rounded-full text-[#444746] hover:bg-[#f1f3f4] transition-colors"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <h2 id="auth-modal-title" className="text-lg font-semibold text-[#1f1f1f]">
              {mode === 'login' ? 'כניסה' : 'הרשמה'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור"
            className="p-2 rounded-full text-[#5f6368] hover:bg-[#f1f3f4] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-1 pb-4">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-medium text-[#1f1f1f] bg-white border border-[#dadce0] hover:bg-[#f8f9fa] disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-2.5"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            התחברות עם Google
          </button>

          <div className="relative flex items-center pt-4">
            <div className="flex-1 border-t border-[#e8eaed]" />
            <span className="px-3 text-xs text-[#5f6368]">או עם שם משתמש</span>
            <div className="flex-1 border-t border-[#e8eaed]" />
          </div>
        </div>

        <div className="px-6 flex border-b border-[#e8eaed] gap-4">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'border-[#1a73e8] text-[#1a73e8]'
                : 'border-transparent text-[#5f6368] hover:text-[#1f1f1f]'
            }`}
          >
            כניסה
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              mode === 'register'
                ? 'border-[#1a73e8] text-[#1a73e8]'
                : 'border-transparent text-[#5f6368] hover:text-[#1f1f1f]'
            }`}
          >
            הרשמה
          </button>
        </div>

        <form onSubmit={handleSubmit} autoComplete="on" className="p-6 space-y-4">
          <div>
            <label
              htmlFor="auth-username"
              className="block text-xs font-medium text-[#444746] mb-1.5"
            >
              שם משתמש
            </label>
            <input
              id="auth-username"
              name="username"
              type="text"
              autoComplete="username"
              required
              maxLength={50}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="שם משתמש"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#dadce0] rounded-lg focus:outline-none focus:border-[#1a73e8] focus:ring-1 focus:ring-[#1a73e8]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-[#444746] mb-1.5"
            >
              סיסמה
            </label>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="לפחות 6 תווים"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#dadce0] rounded-lg focus:outline-none focus:border-[#1a73e8] focus:ring-1 focus:ring-[#1a73e8]"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-[#d93025] bg-[#fce8e6] px-3 py-2 rounded-lg" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] disabled:opacity-50 rounded-lg transition-colors"
          >
            {loading ? 'מתחבר...' : mode === 'login' ? 'התחבר' : 'צור חשבון'}
          </button>
        </form>
      </div>
    </div>
  );
}
