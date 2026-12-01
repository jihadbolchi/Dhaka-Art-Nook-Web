import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import { verifyAdminPassword } from '../services/dbService';

interface AdminAuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminAuthModal({
  open,
  onClose,
  onSuccess,
}: AdminAuthModalProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setShowPassword(false);
    setErrorMsg(null);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setErrorMsg('Please enter the admin password.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const ok = await verifyAdminPassword(password);
      if (ok) {
        setPassword('');
        onSuccess();
      } else {
        setErrorMsg('Incorrect admin password. Please try again.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to verify password right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-auth-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#FDFBF7]/92 backdrop-blur-xl border border-white/85 rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.18)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/70 bg-white/55 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B6E68]/12 text-[#0B6E68] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="admin-auth-title"
                className="font-display font-bold text-base text-[#0F172A]"
              >
                Admin Access
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Dhaka Art Nook Store Management
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin access modal"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-white/80 hover:text-[#0F172A] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label
              htmlFor="admin-password-input"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Admin Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="admin-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                autoFocus
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter store admin password"
                className="w-full h-11 pl-10 pr-11 bg-white/85 border border-white/95 rounded-xl text-sm text-[#0F172A] placeholder:text-[#64748B] shadow-xs focus:bg-white focus:outline-none focus:border-[#0B6E68]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#0B6E68] rounded-lg"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-50/95 border border-red-200 rounded-xl text-xs font-medium text-red-700"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-11 rounded-xl border border-slate-200/90 bg-white/70 hover:bg-white text-sm font-semibold text-[#475569] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 h-11 bg-[#0B6E68] hover:bg-[#085550] text-white font-semibold text-sm rounded-xl shadow-xs transition-colors disabled:opacity-60"
            >
              {submitting ? 'Verifying...' : 'Unlock Admin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
