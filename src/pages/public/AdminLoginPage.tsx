import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { PRIMARY_ADMIN_EMAIL } from '../../lib/firebase';
import { validateEmail } from '../../lib/validation';

export const AdminLoginPage: React.FC = () => {
  const { signInWithGoogle, signInWithEmail, firebaseUser, isAdmin, signOutUser } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleAdminLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await signInWithGoogle(true);
      if (res.isAdmin) {
        navigate('/admin/dashboard');
      } else {
        setError(
          `Signed in as ${res.profile.email}, which does not currently hold active Admin access. You can submit an Admin Access Request from your User Profile.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin Google Sign-In failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const emailErr = validateEmail(email);
    if (emailErr) return setError(emailErr);
    if (!password) return setError('Password is required.');

    setSubmitting(true);
    try {
      const res = await signInWithEmail({ email, password, rememberMe: true });
      if (res.isAdmin) {
        navigate('/admin/dashboard');
      } else {
        setError(
          `Account ${res.profile.email} is registered as a Consumer (USER), not an authorized Administrator.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Administrator sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="py-12 px-4 sm:px-6 lg:px-8 flex justify-center">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-700">Restricted Access</p>
              <h1 className="text-xl font-bold text-slate-900">Administrator Portal Login</h1>
            </div>
          </div>

          <p className="text-sm text-slate-600 mb-5">
            Authorized administrators only. Primary verified administrator ({PRIMARY_ADMIN_EMAIL})
            and approved admins can sign in seamlessly with Google.
          </p>

          {firebaseUser && isAdmin && (
            <div className="mb-5 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between gap-3">
              <span>Already signed in as Admin.</span>
              <Link
                to="/admin/dashboard"
                className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                Open Console →
              </Link>
            </div>
          )}

          {firebaseUser && !isAdmin && (
            <div className="mb-5 p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <p>
                Signed in as consumer <strong>{firebaseUser.email}</strong>. Need administrator
                access?
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/user/profile"
                  className="px-3 py-1.5 bg-slate-900 text-white font-semibold rounded-lg"
                >
                  Request Admin Access
                </Link>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="px-3 py-1.5 border border-amber-300 bg-white text-amber-900 font-semibold rounded-lg"
                >
                  Sign Out First
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleAdminLogin}
            className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2.5 mb-5"
          >
            <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 text-xs font-bold flex items-center justify-center">
              G
            </span>
            <span>Sign in with Google (Recommended for Admin)</span>
          </button>

          <div className="relative flex py-2 items-center mb-5">
            <div className="flex-grow border-t border-slate-200" />
            <span className="flex-shrink mx-3 text-xs text-slate-400">
              or authorized email credentials
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <form onSubmit={handleEmailAdminLogin} className="space-y-4" noValidate>
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admin Email *
              </label>
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={PRIMARY_ADMIN_EMAIL}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admin Password *
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Verifying Admin...' : 'Verify & Open Admin Console'}
            </button>
          </form>

          <p className="mt-6 pt-5 border-t border-slate-200 text-center text-xs text-slate-600">
            Regular consumer?{' '}
            <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
              Go to Consumer Login
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
};
