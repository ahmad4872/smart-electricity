import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { PublicLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { PRIMARY_ADMIN_EMAIL } from '../../lib/firebase';
import { validateEmail } from '../../lib/validation';
import {
  getUserAdminRequest,
  submitAdminAccessRequest,
} from '../../services/firestoreService';
import { ADMIN_ROLE_PRESETS, AdminAccessRequest } from '../../types';

export const AdminLoginPage: React.FC = () => {
  const {
    signInWithGoogle,
    signInWithEmail,
    firebaseUser,
    profile,
    isAdmin,
    signOutUser,
  } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'request'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admin access request state
  const [existingRequest, setExistingRequest] = useState<AdminAccessRequest | null>(null);
  const [loadingReq, setLoadingReq] = useState(false);
  const [department, setDepartment] = useState('Tariff & Billing Operations');
  const [requestedScope, setRequestedScope] = useState(ADMIN_ROLE_PRESETS[0].label);
  const [reason, setReason] = useState('');
  const [reqFeedback, setReqFeedback] = useState<string | null>(null);
  const [reqError, setReqError] = useState<string | null>(null);

  const loadExistingRequest = useCallback(async (uid: string) => {
    setLoadingReq(true);
    try {
      const req = await getUserAdminRequest(uid);
      setExistingRequest(req);
      if (req) {
        setDepartment(req.department || 'Tariff & Billing Operations');
        if (req.requestedScope) setRequestedScope(req.requestedScope);
        setReason(req.reason || '');
      }
    } catch {
      // Ignore read fallback if none exists
    } finally {
      setLoadingReq(false);
    }
  }, []);

  useEffect(() => {
    if (firebaseUser && !isAdmin) {
      void loadExistingRequest(firebaseUser.uid);
    } else {
      setExistingRequest(null);
    }
  }, [firebaseUser, isAdmin, loadExistingRequest]);

  const handleGoogleAuth = async (targetMode: 'login' | 'request') => {
    setError(null);
    setReqError(null);
    setSubmitting(true);
    try {
      const res = await signInWithGoogle(true);
      if (res.isAdmin) {
        navigate('/admin/dashboard');
      } else if (targetMode === 'request') {
        await loadExistingRequest(res.profile.uid);
      } else {
        setMode('request');
        setError(
          `Signed in as ${res.profile.email}, which does not hold Admin privileges yet. Submit your "Request for an Admin" below for approval.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (targetMode === 'request') setReqError(msg);
      else setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent, targetMode: 'login' | 'request') => {
    e.preventDefault();
    setError(null);
    setReqError(null);
    const emailErr = validateEmail(email);
    if (emailErr) {
      if (targetMode === 'request') setReqError(emailErr);
      else setError(emailErr);
      return;
    }
    if (!password) {
      if (targetMode === 'request') setReqError('Password is required.');
      else setError('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signInWithEmail({ email, password, rememberMe: true });
      if (res.isAdmin) {
        navigate('/admin/dashboard');
      } else if (targetMode === 'request') {
        await loadExistingRequest(res.profile.uid);
      } else {
        setMode('request');
        setError(
          `Account ${res.profile.email} is currently a Consumer account. You can submit a Request for an Admin below.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (targetMode === 'request') setReqError(msg);
      else setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitAdminRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);
    setReqFeedback(null);
    if (!firebaseUser || !profile) {
      return setReqError('Please sign in first to submit your administrator request.');
    }
    if (department.trim().length < 2) {
      return setReqError('Please enter your department or operational unit.');
    }
    if (reason.trim().length < 10) {
      return setReqError('Please explain why you need admin access (at least 10 characters).');
    }

    setSubmitting(true);
    try {
      const isResubmit =
        existingRequest?.status === 'rejected' || existingRequest?.status === 'revoked';
      await submitAdminAccessRequest({
        uid: firebaseUser.uid,
        fullName: profile.fullName,
        email: profile.email,
        department,
        requestedScope,
        reason,
        isResubmit,
      });
      await loadExistingRequest(firebaseUser.uid);
      setReqFeedback(
        'Your request for an Admin role has been submitted. Once an existing administrator approves your request and assigns permissions, you can sign in here.'
      );
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'Unable to submit admin request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="py-12 px-4 sm:px-6 lg:px-8 flex justify-center">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-700">Restricted Access</p>
              <h1 className="text-xl font-bold text-slate-900">Administrator Portal</h1>
            </div>
          </div>

          {/* Mode Tabs: Admin Sign In vs Request for an Admin */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Admin Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('request');
                setReqError(null);
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
                mode === 'request' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Request for an Admin</span>
            </button>
          </div>

          {firebaseUser && isAdmin && (
            <div className="mb-5 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between gap-3">
              <span>Already signed in as Admin ({firebaseUser.email}).</span>
              <Link
                to="/admin/dashboard"
                className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                Open Console →
              </Link>
            </div>
          )}

          {mode === 'login' ? (
            <>
              <p className="text-sm text-slate-600 mb-5">
                Authorized administrators only. Primary super administrator ({PRIMARY_ADMIN_EMAIL})
                and approved staff admins can sign in below.
              </p>

              {firebaseUser && !isAdmin && (
                <div className="mb-5 p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <p>
                    Signed in as <strong>{firebaseUser.email}</strong> (Consumer). Want to become
                    an authorized administrator?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setMode('request')}
                      className="px-3 py-1.5 bg-slate-900 text-white font-semibold rounded-lg"
                    >
                      Open Request for an Admin Form
                    </button>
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
                onClick={() => void handleGoogleAuth('login')}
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

              <form onSubmit={(e) => void handleEmailAuth(e, 'login')} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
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
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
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
            </>
          ) : (
            <div className="space-y-5">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                New administrators cannot auto-enroll. Submit a <strong>Request for an Admin</strong>{' '}
                below — an existing authorized administrator will review your request and choose your
                allowed permissions (e.g., Rate Manager Only or Full Admin).
              </div>

              {reqError && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {reqError}
                </div>
              )}

              {reqFeedback && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{reqFeedback}</span>
                </div>
              )}

              {!firebaseUser ? (
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-slate-800">
                    Step 1: Verify your identity before submitting an Admin Request
                  </p>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleGoogleAuth('request')}
                    className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2.5"
                  >
                    <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 text-xs font-bold flex items-center justify-center">
                      G
                    </span>
                    <span>Continue with Google to Request Admin</span>
                  </button>

                  <div className="relative flex py-1 items-center">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="flex-shrink mx-3 text-xs text-slate-400">
                      or sign in with registered email
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  <form
                    onSubmit={(e) => void handleEmailAuth(e, 'request')}
                    className="space-y-3"
                    noValidate
                  >
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Your registered email address"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your account password"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                    >
                      {submitting ? 'Signing in...' : 'Sign In & Load Request Form'}
                    </button>
                  </form>
                  <p className="text-xs text-slate-500 text-center">
                    Do not have an account yet?{' '}
                    <Link to="/signup" className="text-emerald-700 font-semibold hover:underline">
                      Register first
                    </Link>
                  </p>
                </div>
              ) : isAdmin ? null : loadingReq ? (
                <div className="h-32 bg-slate-100 rounded-lg animate-pulse" />
              ) : existingRequest?.status === 'pending' ? (
                <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                      <Clock className="w-4 h-4 text-amber-700" />
                      <span>Request Status: PENDING APPROVAL</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="text-xs font-semibold text-amber-900 underline"
                    >
                      Sign Out
                    </button>
                  </div>
                  <div className="text-xs text-amber-900 space-y-1">
                    <p>
                      <strong>Applicant:</strong> {existingRequest.fullName} ({existingRequest.email})
                    </p>
                    <p>
                      <strong>Department:</strong> {existingRequest.department}
                    </p>
                    {existingRequest.requestedScope && (
                      <p>
                        <strong>Requested Role Scope:</strong> {existingRequest.requestedScope}
                      </p>
                    )}
                    <p>
                      <strong>Reason:</strong> {existingRequest.reason}
                    </p>
                  </div>
                  <p className="text-xs text-amber-800 pt-1">
                    An existing Admin must open <strong>Manage Users → Admin Requests</strong> to
                    approve your account and assign your permissions.
                  </p>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSubmitAdminRequest(e)} className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{profile?.fullName}</p>
                      <p className="text-slate-500">{firebaseUser.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="text-slate-600 hover:text-slate-900 font-semibold"
                    >
                      Switch Account
                    </button>
                  </div>

                  {(existingRequest?.status === 'rejected' ||
                    existingRequest?.status === 'revoked') && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Previous request status: <strong>{existingRequest.status.toUpperCase()}</strong>
                        . You can update your details and resubmit below.
                      </span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="req-dept"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Department / Feeder Unit *
                    </label>
                    <input
                      id="req-dept"
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="e.g. Tariff Rate Desk, MEPCO Sahiwal"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req-scope"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Requested Role / Authorization Scope *
                    </label>
                    <select
                      id="req-scope"
                      value={requestedScope}
                      onChange={(e) => setRequestedScope(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                      {ADMIN_ROLE_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.label}>
                          {preset.label} — {preset.description}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="req-reason"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Justification / Operational Reason *
                    </label>
                    <textarea
                      id="req-reason"
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Explain why you require administrator privileges and which modules you will manage..."
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Submitting Request...'
                        : existingRequest
                          ? 'Resubmit Request for Admin'
                          : 'Submit Request for an Admin'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}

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
