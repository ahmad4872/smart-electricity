import React, { useState } from 'react';
import { CheckCircle2, KeyRound, MailCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { validatePassword } from '../../lib/validation';

export const UserSettingsPage: React.FC = () => {
  const { firebaseUser, profile, changeUserPassword, resendVerificationEmail } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [verifySent, setVerifySent] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const isPasswordProvider = firebaseUser?.providerData.some(
    (p) => p.providerId === 'password'
  );

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const check = validatePassword(newPassword);
    if (!check.valid) return setError(check.error || 'Invalid password.');
    if (newPassword !== confirmPassword) {
      return setError('Confirmation password does not match.');
    }

    setSaving(true);
    try {
      await changeUserPassword(newPassword);
      setSuccess('Password updated successfully.');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout mode="user" title="Account Settings">
      <div className="max-w-2xl space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <MailCheck className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">Account Security &amp; Status</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Account Role</p>
              <p className="font-bold text-slate-900 mt-0.5">{profile?.role || 'USER'}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Email Verification</p>
              <p className="font-bold text-slate-900 mt-0.5">
                {firebaseUser?.emailVerified ? 'Verified' : 'Pending Verification'}
              </p>
            </div>
          </div>

          {firebaseUser && !firebaseUser.emailVerified && (
            <div className="space-y-2">
              {verifyError && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  {verifyError}
                </p>
              )}
              {verifySent && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                  Verification email sent! Please check your inbox and reload after verifying.
                </p>
              )}
              <button
                type="button"
                disabled={sendingVerify || verifySent}
                onClick={async () => {
                  setVerifyError(null);
                  setSendingVerify(true);
                  try {
                    await resendVerificationEmail();
                    setVerifySent(true);
                  } catch (err) {
                    setVerifyError(
                      err instanceof Error
                        ? err.message
                        : 'Unable to send verification email right now.'
                    );
                  } finally {
                    setSendingVerify(false);
                  }
                }}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-60"
              >
                {sendingVerify
                  ? 'Sending...'
                  : verifySent
                    ? 'Verification Email Sent'
                    : 'Resend Verification Email'}
              </button>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2.5 mb-2">
            <KeyRound className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">Change Password</h2>
          </div>

          {!isPasswordProvider ? (
            <p className="text-sm text-slate-600">
              You signed in using Google authentication. Manage your password directly through your
              Google Account security settings.
            </p>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-4 mt-4">
              {success && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-sm text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{success}</span>
                </div>
              )}
              {error && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  New Password *
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars, upper, lower & number"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
              >
                {saving ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
