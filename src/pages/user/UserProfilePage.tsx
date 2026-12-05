import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { validateFullName, validatePhone } from '../../lib/validation';
import {
  getUserAdminRequest,
  submitAdminAccessRequest,
} from '../../services/firestoreService';
import { ADMIN_ROLE_PRESETS, AdminAccessRequest } from '../../types';

export const UserProfilePage: React.FC = () => {
  const { firebaseUser, profile, isAdmin, updateUserProfileData } = useAuth();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [meterNumber, setMeterNumber] = useState(profile?.meterNumber || '');
  const [preferredCategory, setPreferredCategory] = useState<'Residential' | 'Commercial'>(
    profile?.preferredCategory || 'Residential'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Admin Access Request State
  const [adminReq, setAdminReq] = useState<AdminAccessRequest | null>(null);
  const [department, setDepartment] = useState('Feeder Billing Operations');
  const [requestedScope, setRequestedScope] = useState(ADMIN_ROLE_PRESETS[0].label);
  const [reason, setReason] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqMsg, setReqMsg] = useState<string | null>(null);
  const [reqErr, setReqErr] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setPhone(profile.phone || '');
    setAddress(profile.address || '');
    setMeterNumber(profile.meterNumber || '');
    setPreferredCategory(profile.preferredCategory || 'Residential');
  }, [profile]);

  useEffect(() => {
    if (!firebaseUser) return;
    getUserAdminRequest(firebaseUser.uid)
      .then((req) => setAdminReq(req))
      .catch(() => {});
  }, [firebaseUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    const nameErr = validateFullName(fullName);
    if (nameErr) return setError(nameErr);
    if (phone.trim()) {
      const phoneErr = validatePhone(phone);
      if (phoneErr) return setError(phoneErr);
    }

    setSaving(true);
    try {
      await updateUserProfileData({
        fullName,
        phone,
        address,
        meterNumber,
        preferredCategory,
      });
      setSavedMsg('Profile information saved to Firestore.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqErr(null);
    setReqMsg(null);
    if (!firebaseUser || !profile) return;
    if (department.trim().length < 2) {
      return setReqErr('Please enter your department or role.');
    }
    if (reason.trim().length < 10) {
      return setReqErr('Please provide at least 10 characters explaining why admin access is needed.');
    }

    setReqSubmitting(true);
    try {
      await submitAdminAccessRequest({
        uid: firebaseUser.uid,
        fullName: profile.fullName,
        email: profile.email,
        department,
        requestedScope,
        reason,
        isResubmit: Boolean(adminReq && (adminReq.status === 'rejected' || adminReq.status === 'revoked')),
      });
      const fresh = await getUserAdminRequest(firebaseUser.uid);
      setAdminReq(fresh);
      setReqMsg('Admin access request submitted for review.');
    } catch (err) {
      setReqErr(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setReqSubmitting(false);
    }
  };

  return (
    <DashboardLayout mode="user" title="User Profile">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Form */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-1">Consumer Profile Information</h2>
          <p className="text-xs text-slate-500 mb-6">
            Details here automatically appear on your generated PKR bill slips.
          </p>

          {savedMsg && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-sm text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{savedMsg}</span>
            </div>
          )}
          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address (Verified Account)
                </label>
                <input
                  type="email"
                  disabled
                  value={profile?.email || ''}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-100 text-slate-500 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+92 300 6900118"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Meter Reference Number
                </label>
                <input
                  type="text"
                  value={meterNumber}
                  onChange={(e) => setMeterNumber(e.target.value)}
                  placeholder="e.g. MEPCO-14-15241-0092"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Preferred Consumer Category
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(['Residential', 'Commercial'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPreferredCategory(cat)}
                    className={`py-2.5 px-4 text-sm font-semibold rounded-lg border ${
                      preferredCategory === cat
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Feeder / Street Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Farid Town, Sahiwal, Punjab"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving Profile...' : 'Save Profile Changes'}</span>
            </button>
          </form>
        </div>

        {/* Request Admin Access Card */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">Administrator Access</h2>
          </div>

          {isAdmin ? (
            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              Your account already holds active <strong>Administrator</strong> access. You can
              manage users, approve/revoke admin requests, and configure rates from the Admin
              Console.
            </div>
          ) : adminReq && adminReq.status === 'pending' ? (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-1">
              <p className="font-semibold">Admin Request Pending Approval</p>
              <p className="text-xs">Department: {adminReq.department}</p>
              <p className="text-xs">
                An active administrator will review your request in Manage Users &amp; Admins.
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                Authorized staff can request administrator privileges here. Existing admins can
                approve or revoke access at any time.
              </p>

              {adminReq && (adminReq.status === 'rejected' || adminReq.status === 'revoked') && (
                <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700">
                  Previous request status: <strong className="uppercase">{adminReq.status}</strong>.
                  You may submit an updated request below.
                </div>
              )}

              {reqMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {reqMsg}
                </div>
              )}
              {reqErr && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {reqErr}
                </div>
              )}

              <form onSubmit={handleRequestAdmin} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department / Unit *
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Requested Role Scope *
                  </label>
                  <select
                    value={requestedScope}
                    onChange={(e) => setRequestedScope(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {ADMIN_ROLE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.label}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Justification *
                  </label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Explain your operational role (e.g., Sahiwal tariff updates or consumer support)..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={reqSubmitting}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg disabled:opacity-60"
                >
                  {reqSubmitting ? 'Submitting Request...' : 'Submit Admin Access Request'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
