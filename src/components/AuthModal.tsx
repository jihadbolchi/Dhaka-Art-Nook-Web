import { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../firebase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthSuccess?: (user: User, isNewAccount: boolean) => void;
}

type AuthMode = 'signin' | 'signup' | 'reset';

function formatAuthError(
  err: unknown,
  context: 'google' | 'email' | 'reset'
): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = `${code} ${err instanceof Error ? err.message : String(err)}`;

  if (msg.includes('auth/unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Sign-in is not authorized for "${host}". Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, or sign in with Email & Password.`;
  }
  if (msg.includes('auth/popup-blocked')) {
    return 'Browser pop-up was blocked. Please allow pop-ups for this site and click Continue with Google again (or use Email & Password below).';
  }
  if (
    msg.includes('auth/popup-closed-by-user') ||
    msg.includes('auth/cancelled-popup-request')
  ) {
    return 'Google sign-in window was closed before completing sign-in. Please try again.';
  }
  if (msg.includes('auth/account-exists-with-different-credential')) {
    return 'An account already exists with this email using Email & Password. Please sign in with your password instead.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    if (context === 'google') {
      return 'Google sign-in is currently disabled in Firebase Console (Authentication → Sign-in method → Google).';
    }
    return 'Email/Password sign-in needs to be enabled in Firebase Console (Authentication → Sign-in method → Email/Password).';
  }
  if (
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'Incorrect email address or password. Please try again.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Please choose a password with at least 6 characters.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (msg.includes('auth/network-request-failed')) {
    return 'Network error while connecting to authentication service. Please check your internet connection and try again.';
  }
  if (msg.includes('auth/web-storage-unsupported')) {
    return 'Browser storage is restricted in this privacy mode. Please enable cookies/site storage or open in a standard browser tab.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

export function AuthModal({ open, onClose, onAuthSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setMode('signin');
      setErrorMsg(null);
      setSuccessMsg(null);
      setPassword('');
      setLoading(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleGoogle = async () => {
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithGoogle();
      if (cred?.user) {
        onAuthSuccess?.(cred.user, false);
        onClose();
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'google'));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setErrorMsg('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Please choose a password with at least 6 characters.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordReset(cleanEmail);
        setSuccessMsg(
          'Password reset email sent. Check your inbox to choose a new password.'
        );
        return;
      }

      if (mode === 'signin') {
        const cred = await signInWithEmail(cleanEmail, password);
        onAuthSuccess?.(cred.user, false);
      } else {
        const cred = await signUpWithEmail(name, cleanEmail, password);
        onAuthSuccess?.(cred.user, true);
      }
      onClose();
    } catch (err) {
      setErrorMsg(formatAuthError(err, mode === 'reset' ? 'reset' : 'email'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 no-print overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Account Sign In"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-7 shadow-2xl space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-xl text-[#0F172A]">
              {mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Reset Password'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F8FAFC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode !== 'reset' && (
          <>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F8FAFC] border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors ${
                  mode === 'signin'
                    ? 'bg-[#00685B] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors ${
                  mode === 'signup'
                    ? 'bg-[#00685B] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Sign Up
              </button>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogle}
              className="w-full h-11 px-4 bg-white border border-slate-300 hover:border-[#00685B] rounded-lg font-semibold text-sm text-[#0F172A] flex items-center justify-center gap-2.5 transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.19 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.03 14.04c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.18H1.03C.37 7.5 0 8.98 0 10.68s.37 3.18 1.03 4.5l4-1.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.79 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.09 15.3 0 12 0 7.21 0 3.05 2.81 1.03 6.82l4 3.14c.98-2.94 3.73-5.21 6.97-5.21Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-slate-200" />
              <span className="px-3 text-xs text-[#64748B]">or use email &amp; password</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>
          </>
        )}

        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-semibold text-[#0F172A] mb-1"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm focus:bg-white focus:outline-none focus:border-[#00685B]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[#0F172A] mb-1"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-10 px-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm focus:bg-white focus:outline-none focus:border-[#00685B]"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-xs font-medium text-[#00685B] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={
                    mode === 'signin' ? 'current-password' : 'new-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-10 pl-3 pr-10 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm focus:bg-white focus:outline-none focus:border-[#00685B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium break-words"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3 bg-[#00685B]/10 border border-[#00685B]/20 rounded-lg text-xs text-[#00685B] font-medium break-words"
            >
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-[#00685B] hover:bg-[#005248] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In with Email'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="text-center text-xs text-[#64748B]">
          {mode === 'signin' ? (
            <>
              New to Dhaka Art Nook?{' '}
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="font-semibold text-[#00685B] hover:underline"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-semibold text-[#00685B] hover:underline"
              >
                Sign In
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
