import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Search,
  ShieldCheck,
  ShieldOff,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { PRIMARY_ADMIN_EMAIL } from '../../lib/firebase';
import {
  approveAdminRequest,
  listAdminRequests,
  listAdmins,
  listAllUsers,
  rejectAdminRequest,
  revokeAdminAccess,
  updateUserStatusByAdmin,
} from '../../services/firestoreService';
import { AdminAccessRequest, AdminRecord, UserProfile } from '../../types';

export const ManageUsersPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const [tab, setTab] = useState<'users' | 'requests' | 'admins'>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [requests, setRequests] = useState<AdminAccessRequest[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'deactivated'>('ALL');
  const [detailUser, setDetailUser] = useState<UserProfile | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [u, req, adm] = await Promise.all([
        listAllUsers(),
        listAdminRequests(),
        listAdmins(),
      ]);
      setUsers(u);
      setRequests(req);
      setAdmins(adm);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const filteredUsers = users.filter((u) => {
    if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeAdminUids = new Set(admins.map((a) => a.uid));
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  const handleToggleUserStatus = async (target: UserProfile) => {
    if (!firebaseUser || !profile) return;
    if (target.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
      return setFeedback('Primary super admin cannot be deactivated.');
    }
    if (target.uid === firebaseUser.uid) {
      return setFeedback('You cannot deactivate your own active session.');
    }
    const nextStatus = target.status === 'active' ? 'deactivated' : 'active';
    setBusyId(target.uid);
    try {
      await updateUserStatusByAdmin(target.uid, nextStatus, firebaseUser.uid, profile.email);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, status: nextStatus } : u))
      );
      setFeedback(`Updated ${target.email} status to ${nextStatus}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleGrantAdmin = async (targetUid: string, targetEmail: string, targetName: string) => {
    if (!firebaseUser || !profile) return;
    setBusyId(targetUid);
    try {
      await approveAdminRequest({
        targetUid,
        targetEmail,
        targetName,
        adminUid: firebaseUser.uid,
        adminEmail: profile.email,
      });
      await loadAll();
      setFeedback(`Granted Administrator access to ${targetEmail}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectRequest = async (req: AdminAccessRequest) => {
    if (!firebaseUser || !profile) return;
    setBusyId(req.uid);
    try {
      await rejectAdminRequest({
        targetUid: req.uid,
        targetEmail: req.email,
        adminUid: firebaseUser.uid,
        adminEmail: profile.email,
      });
      await loadAll();
      setFeedback(`Rejected admin request from ${req.email}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeAdmin = async (targetUid: string, targetEmail: string) => {
    if (!firebaseUser || !profile) return;
    if (targetUid === firebaseUser.uid) {
      return setFeedback('You cannot revoke your own admin access.');
    }
    if (targetEmail.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
      return setFeedback('Primary super administrator access cannot be revoked.');
    }
    setBusyId(targetUid);
    try {
      await revokeAdminAccess({
        targetUid,
        targetEmail,
        adminUid: firebaseUser.uid,
        adminEmail: profile.email,
      });
      await loadAll();
      setFeedback(`Revoked Administrator access from ${targetEmail}.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout mode="admin" title="Manage Users & Admin Access">
      <div className="space-y-6">
        {/* Segmented Tabs */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'users' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Registered Users ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'requests' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Admin Requests ({pendingCount} Pending)
            </button>
            <button
              type="button"
              onClick={() => setTab('admins')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'admins' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Active Admins ({admins.length})
            </button>
          </div>
        </div>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-sm text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{feedback}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold text-emerald-700"
            >
              Dismiss
            </button>
          </div>
        )}

        {tab === 'users' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by full name, email, or phone..."
                  className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['ALL', 'active', 'deactivated'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize ${
                      statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="h-44 bg-slate-100 rounded-lg animate-pulse" />
            ) : filteredUsers.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No matching users found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">User</th>
                      <th className="py-2.5 pr-4 font-semibold">Phone</th>
                      <th className="py-2.5 pr-4 font-semibold">Role</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => {
                      const isTargetAdmin =
                        activeAdminUids.has(u.uid) ||
                        u.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
                      const isProtected =
                        u.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() ||
                        u.uid === firebaseUser?.uid;
                      return (
                        <tr key={u.uid} className="hover:bg-slate-50">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-slate-900">{u.fullName}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-700 tabular-nums">
                            {u.phone || '—'}
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-slate-800">
                            {isTargetAdmin ? 'ADMIN' : u.role}
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold">
                            <span
                              className={
                                u.status === 'active' ? 'text-emerald-700' : 'text-red-600'
                              }
                            >
                              {u.status === 'active' ? 'Active' : 'Deactivated'}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDetailUser(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Details</span>
                              </button>
                              {!isTargetAdmin && u.status === 'active' && (
                                <button
                                  type="button"
                                  disabled={busyId === u.uid}
                                  onClick={() => handleGrantAdmin(u.uid, u.email, u.fullName)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-md"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Make Admin</span>
                                </button>
                              )}
                              {!isProtected && (
                                <button
                                  type="button"
                                  disabled={busyId === u.uid}
                                  onClick={() => handleToggleUserStatus(u)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md ${
                                    u.status === 'active'
                                      ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  }`}
                                >
                                  {u.status === 'active' ? (
                                    <>
                                      <UserX className="w-3.5 h-3.5" />
                                      <span>Deactivate</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="w-3.5 h-3.5" />
                                      <span>Activate</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'requests' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Administrator Access Requests
            </h3>
            {requests.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No administrator access requests submitted yet. Users can request access from their
                User Profile page.
              </p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 border border-slate-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold mb-1">
                        <span
                          className={
                            req.status === 'pending'
                              ? 'text-amber-700'
                              : req.status === 'approved'
                                ? 'text-emerald-700'
                                : 'text-red-700'
                          }
                        >
                          Status: {req.status.toUpperCase()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600">{req.department}</span>
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        {req.fullName} ({req.email})
                      </p>
                      <p className="text-xs text-slate-600 mt-1">{req.reason}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {req.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === req.uid}
                            onClick={() =>
                              handleGrantAdmin(req.uid, req.email, req.fullName)
                            }
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                          >
                            Approve Admin
                          </button>
                          <button
                            type="button"
                            disabled={busyId === req.uid}
                            onClick={() => handleRejectRequest(req)}
                            className="px-3.5 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-lg"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {req.status === 'approved' &&
                        req.uid !== firebaseUser?.uid &&
                        req.email.toLowerCase() !== PRIMARY_ADMIN_EMAIL.toLowerCase() && (
                          <button
                            type="button"
                            disabled={busyId === req.uid}
                            onClick={() => handleRevokeAdmin(req.uid, req.email)}
                            className="px-3.5 py-2 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold rounded-lg"
                          >
                            Revoke Access
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'admins' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Active Administrator Registry
            </h3>
            {admins.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No admin records written yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Administrator</th>
                      <th className="py-2.5 pr-4 font-semibold">Access Level</th>
                      <th className="py-2.5 pr-4 font-semibold">Granted By</th>
                      <th className="py-2.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {admins.map((adm) => {
                      const isProtected =
                        adm.uid === firebaseUser?.uid ||
                        adm.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
                      return (
                        <tr key={adm.uid} className="hover:bg-slate-50">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-slate-900">{adm.fullName}</p>
                            <p className="text-xs text-slate-500">{adm.email}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-emerald-700">
                            {adm.accessLevel}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600">{adm.grantedByEmail}</td>
                          <td className="py-3 text-right">
                            {isProtected ? (
                              <span className="text-xs text-slate-400">Protected</span>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === adm.uid}
                                onClick={() => handleRevokeAdmin(adm.uid, adm.email)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold rounded-md"
                              >
                                <ShieldOff className="w-3.5 h-3.5" />
                                <span>Revoke Admin</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* User Detail Modal */}
      {detailUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">User Account Details</h3>
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="p-1.5 text-slate-400 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Full Name:</span>
                <span className="font-semibold text-slate-900">{detailUser.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Email:</span>
                <span className="font-medium text-slate-900">{detailUser.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Phone:</span>
                <span className="font-mono text-slate-900">{detailUser.phone || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Role / Status:</span>
                <span className="font-semibold text-slate-900">
                  {detailUser.role} · {detailUser.status}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Preferred Category:</span>
                <span className="text-slate-900">{detailUser.preferredCategory || 'Residential'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Meter Ref:</span>
                <span className="font-mono text-slate-900">{detailUser.meterNumber || '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 shrink-0">Address:</span>
                <span className="text-right text-slate-900">{detailUser.address || '—'}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
