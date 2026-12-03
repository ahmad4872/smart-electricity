import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { PublicLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { validateEmail } from '../../lib/validation';

export const ForgotPasswordPage: React.FC = () => {
  const { sendResetPasswordEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const emailErr = validateEmail(email);
    if (emailErr) return setError(emailErr);

    setSubmitting(true);
    try {
      await sendResetPasswordEmail(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="py-14 px-4 sm:px-6 lg:px-8 flex justify-center">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-900 flex items-center justify-center mb-4">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-1">Reset Your Password</h1>
          <p className="text-sm text-slate-600 mb-6">
            Enter your registered email address and Firebase will send a secure password reset link.
          </p>

          {sent && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-sm text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Password reset instructions sent to <strong>{email}</strong>. Check your inbox or
                spam folder.
              </span>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Registered Email Address *
              </label>
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Sending Link...' : 'Send Reset Link'}
            </button>
          </form>

          <p className="mt-6 pt-5 border-t border-slate-200 text-center text-xs text-slate-600">
            Remembered your password?{' '}
            <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
};
