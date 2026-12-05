import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Receipt,
  Search,
  Settings2,
  ShieldCheck,
  ShieldOff,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { BillSlipModal } from '../../components/BillSlipModal';
import { useAuth } from '../../context/AuthContext';
import { PRIMARY_ADMIN_EMAIL } from '../../lib/firebase';
import { formatPKR } from '../../lib/validation';
import {
  approveAdminRequest,
  listAdminRequests,
  listAdmins,
  listAllUsers,
  listUserBills,
  rejectAdminRequest,
  revokeAdminAccess,
  updateAdminPermissions,
  updateUserStatusByAdmin,
} from '../../services/firestoreService';
import {
  ADMIN_PERMISSION_META,
  ADMIN_ROLE_PRESETS,
  AdminAccessRequest,
  AdminPermission,
  AdminRecord,
  ALL_ADMIN_PERMISSIONS,
  BillRecord,
  UserProfile,
} from '../../types';

interface PermissionModalState {
  mode: 'approve' | 'edit';
  targetUid: string;
  targetEmail: string;
  targetName: string;
  requestedScope?: string;
  requestReason?: string;
  permissions: AdminPermission[];
  roleLabel: string;
}

export const ManageUsersPage: React.FC = () => {
  const { firebaseUser, profile, settings, hasAdminPermission } = useAuth();
  const canManageAdmins = hasAdminPermission('manage_admins');
  const canManageUsers = hasAdminPermission('manage_users');
  const canViewBills = hasAdminPermission('view_bills');

  const [tab, setTab] = useState<'users' | 'requests' | 'admins'>(
    canManageUsers ? 'users' : 'requests'
  );
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [requests, setRequests] = useState<AdminAccessRequest[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'deactivated'>('ALL');
  const [detailUser, setDetailUser] = useState<UserProfile | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Granular permission assignment / edit modal
  const [permModal, setPermModal] = useState<PermissionModalState | null>(null);

  // Consumer bill history inspection modal
  const [historyUser, setHistoryUser] = useState<UserProfile | null>(null);
  const [historyBills, setHistoryBills] = useState<BillRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [activeSlip, setActiveSlip] = useState<BillRecord | null>(null);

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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load directory data.');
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
    if (!firebaseUser || !profile || !canManageUsers) return;
    if (target.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
      return setFeedback('Primary super admin cannot be deactivated.');
    }
    if (target.uid === firebaseUser.uid) {
      return setFeedback('You cannot deactivate your own active session.');
    }
    const nextStatus = target.status === 'active' ? 'deactivated' : 'active';
    setBusyId(target.uid);
    setErrorMsg(null);
    try {
      await updateUserStatusByAdmin(target.uid, nextStatus, firebaseUser.uid, profile.email);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, status: nextStatus } : u))
      );
      setFeedback(`Updated ${target.email} status to ${nextStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update user status.');
    } finally {
      setBusyId(null);
    }
  };

  const openApproveModal = (params: {
    targetUid: string;
    targetEmail: string;
    targetName: string;
    requestedScope?: string;
    requestReason?: string;
  }) => {
    const matchedPreset =
      ADMIN_ROLE_PRESETS.find((p) => p.label === params.requestedScope) || ADMIN_ROLE_PRESETS[0];
    setPermModal({
      mode: 'approve',
      targetUid: params.targetUid,
      targetEmail: params.targetEmail,
      targetName: params.targetName,
      requestedScope: params.requestedScope,
      requestReason: params.requestReason,
      permissions: [...matchedPreset.permissions],
      roleLabel: matchedPreset.label,
    });
  };

  const openEditPermissionsModal = (adm: AdminRecord) => {
    const currentPerms =
      adm.permissions && adm.permissions.length > 0 ? adm.permissions : [...ALL_ADMIN_PERMISSIONS];
    setPermModal({
      mode: 'edit',
      targetUid: adm.uid,
      targetEmail: adm.email,
      targetName: adm.fullName,
      permissions: [...currentPerms],
      roleLabel: adm.roleLabel || 'Authorized Admin',
    });
  };

  const handleConfirmPermissionsModal = async () => {
    if (!firebaseUser || !profile || !permModal || !canManageAdmins) return;
    if (permModal.permissions.length === 0) {
      setErrorMsg('Select at least one authorization permission for this administrator.');
      return;
    }

    setBusyId(permModal.targetUid);
    setErrorMsg(null);
    try {
      if (permModal.mode === 'approve') {
        await approveAdminRequest({
          targetUid: permModal.targetUid,
          targetEmail: permModal.targetEmail,
          targetName: permModal.targetName,
          adminUid: firebaseUser.uid,
          adminEmail: profile.email,
          permissions: permModal.permissions,
          roleLabel: permModal.roleLabel,
        });
        setFeedback(
          `Approved ${permModal.targetEmail} as "${permModal.roleLabel}" (${permModal.permissions.length} permission${permModal.permissions.length === 1 ? '' : 's'}).`
        );
      } else {
        await updateAdminPermissions({
          targetUid: permModal.targetUid,
          targetEmail: permModal.targetEmail,
          permissions: permModal.permissions,
          roleLabel: permModal.roleLabel,
          adminUid: firebaseUser.uid,
          adminEmail: profile.email,
        });
        setFeedback(
          `Updated permissions for ${permModal.targetEmail} to "${permModal.roleLabel}".`
        );
      }
      setPermModal(null);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save admin permissions.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectRequest = async (req: AdminAccessRequest) => {
    if (!firebaseUser || !profile || !canManageAdmins) return;
    setBusyId(req.uid);
    setErrorMsg(null);
    try {
      await rejectAdminRequest({
        targetUid: req.uid,
        targetEmail: req.email,
        adminUid: firebaseUser.uid,
        adminEmail: profile.email,
      });
      await loadAll();
      setFeedback(`Rejected admin request from ${req.email}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reject request.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeAdmin = async (targetUid: string, targetEmail: string) => {
    if (!firebaseUser || !profile || !canManageAdmins) return;
    if (targetUid === firebaseUser.uid) {
      return setFeedback('You cannot revoke your own admin access.');
    }
    if (targetEmail.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
      return setFeedback('Primary super administrator access cannot be revoked.');
    }
    setBusyId(targetUid);
    setErrorMsg(null);
    try {
      await revokeAdminAccess({
        targetUid,
        targetEmail,
        adminUid: firebaseUser.uid,
        adminEmail: profile.email,
      });
      await loadAll();
      setFeedback(`Revoked Administrator access from ${targetEmail}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to revoke admin access.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenUserHistory = async (targetUser: UserProfile) => {
    if (!canViewBills) return;
    setHistoryUser(targetUser);
    setHistoryBills([]);
    setHistoryLoading(true);
    try {
      const bills = await listUserBills(targetUser.uid);
      setHistoryBills(bills);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch user bill history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <DashboardLayout mode="admin" title="Manage Users & Admin Access">
      <div className="space-y-6">
        {/* Segmented Tabs */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'users' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Registered Users ({users.length})
            </button>
            {canManageAdmins && (
              <>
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
              </>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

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
                            <div className="inline-flex flex-wrap justify-end items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDetailUser(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Details</span>
                              </button>
                              {canViewBills && (
                                <button
                                  type="button"
                                  onClick={() => void handleOpenUserHistory(u)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Bill History</span>
                                </button>
                              )}
                              {canManageAdmins && !isTargetAdmin && u.status === 'active' && (
                                <button
                                  type="button"
                                  disabled={busyId === u.uid}
                                  onClick={() =>
                                    openApproveModal({
                                      targetUid: u.uid,
                                      targetEmail: u.email,
                                      targetName: u.fullName,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-md"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Make Admin</span>
                                </button>
                              )}
                              {canManageUsers && !isProtected && (
                                <button
                                  type="button"
                                  disabled={busyId === u.uid}
                                  onClick={() => void handleToggleUserStatus(u)}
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

        {tab === 'requests' && canManageAdmins && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Administrator Access Requests
            </h3>
            {requests.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No administrator access requests submitted yet. Prospective admins can submit a
                Request for an Admin from the Admin Login page.
              </p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 border border-slate-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold mb-1">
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
                        {req.requestedScope && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-800">
                              Requested: {req.requestedScope}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        {req.fullName} ({req.email})
                      </p>
                      <p className="text-xs text-slate-600 mt-1">{req.reason}</p>
                      {req.grantedPermissions && req.grantedPermissions.length > 0 && (
                        <p className="text-[11px] text-emerald-700 font-medium mt-1.5">
                          Granted:{' '}
                          {req.grantedPermissions
                            .map((p) => ADMIN_PERMISSION_META[p]?.label || p)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {req.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === req.uid}
                            onClick={() =>
                              openApproveModal({
                                targetUid: req.uid,
                                targetEmail: req.email,
                                targetName: req.fullName,
                                requestedScope: req.requestedScope,
                                requestReason: req.reason,
                              })
                            }
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                          >
                            Approve &amp; Set Permissions
                          </button>
                          <button
                            type="button"
                            disabled={busyId === req.uid}
                            onClick={() => void handleRejectRequest(req)}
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
                            onClick={() => void handleRevokeAdmin(req.uid, req.email)}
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

        {tab === 'admins' && canManageAdmins && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Active Administrator Registry &amp; Permissions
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
                      <th className="py-2.5 pr-4 font-semibold">Assigned Role</th>
                      <th className="py-2.5 pr-4 font-semibold">Allowed Actions</th>
                      <th className="py-2.5 pr-4 font-semibold">Granted By</th>
                      <th className="py-2.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {admins.map((adm) => {
                      const isProtected =
                        adm.uid === firebaseUser?.uid ||
                        adm.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
                      const perms =
                        adm.permissions && adm.permissions.length > 0
                          ? adm.permissions
                          : ALL_ADMIN_PERMISSIONS;
                      return (
                        <tr key={adm.uid} className="hover:bg-slate-50">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-slate-900">{adm.fullName}</p>
                            <p className="text-xs text-slate-500">{adm.email}</p>
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-emerald-700">
                            {adm.roleLabel || adm.accessLevel}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-700 max-w-xs">
                            {adm.accessLevel === 'SUPER_ADMIN'
                              ? 'All Administrative Modules (Super Admin)'
                              : perms.map((p) => ADMIN_PERMISSION_META[p]?.label || p).join(' · ')}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600">{adm.grantedByEmail}</td>
                          <td className="py-3 text-right">
                            {isProtected ? (
                              <span className="text-xs text-slate-400">Protected</span>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === adm.uid}
                                  onClick={() => openEditPermissionsModal(adm)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-md"
                                >
                                  <Settings2 className="w-3.5 h-3.5" />
                                  <span>Permissions</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === adm.uid}
                                  onClick={() => void handleRevokeAdmin(adm.uid, adm.email)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold rounded-md"
                                >
                                  <ShieldOff className="w-3.5 h-3.5" />
                                  <span>Revoke</span>
                                </button>
                              </div>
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

      {/* Granular Admin Permissions Modal */}
      {permModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 my-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-semibold text-emerald-700">
                  {permModal.mode === 'approve'
                    ? 'Approve & Authorize Admin Scope'
                    : 'Update Admin Authorization'}
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  {permModal.targetName} ({permModal.targetEmail})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPermModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {permModal.requestedScope && (
              <div className="mb-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <p>
                  <strong>Applicant Requested:</strong> {permModal.requestedScope}
                </p>
                {permModal.requestReason && (
                  <p className="mt-1 text-slate-600">
                    <strong>Reason:</strong> {permModal.requestReason}
                  </p>
                )}
              </div>
            )}

            <div className="mb-4">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Suggested Role Presets (select what this admin is allowed to perform):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ADMIN_ROLE_PRESETS.map((preset) => {
                  const isActivePreset = permModal.roleLabel === preset.label;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setPermModal((prev) =>
                          prev
                            ? {
                                ...prev,
                                roleLabel: preset.label,
                                permissions: [...preset.permissions],
                              }
                            : prev
                        )
                      }
                      className={`text-left p-3 rounded-lg border transition-colors ${
                        isActivePreset
                          ? 'bg-emerald-50 border-emerald-600 ring-1 ring-emerald-600'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900">{preset.label}</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">{preset.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role Title Label
              </label>
              <input
                type="text"
                value={permModal.roleLabel}
                onChange={(e) =>
                  setPermModal((prev) => (prev ? { ...prev, roleLabel: e.target.value } : prev))
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="mb-5">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Custom Module Permissions ({permModal.permissions.length} selected):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {ALL_ADMIN_PERMISSIONS.map((perm) => {
                  const checked = permModal.permissions.includes(perm);
                  const meta = ADMIN_PERMISSION_META[perm];
                  return (
                    <label
                      key={perm}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs ${
                        checked
                          ? 'bg-emerald-50/50 border-emerald-300'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setPermModal((prev) => {
                            if (!prev) return prev;
                            const exists = prev.permissions.includes(perm);
                            const nextPerms = exists
                              ? prev.permissions.filter((p) => p !== perm)
                              : [...prev.permissions, perm];
                            return { ...prev, permissions: nextPerms };
                          });
                        }}
                        className="mt-0.5 rounded border-slate-300 text-emerald-600"
                      />
                      <div>
                        <p className="font-semibold text-slate-900">{meta.label}</p>
                        <p className="text-[11px] text-slate-500">{meta.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPermModal(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === permModal.targetUid || permModal.permissions.length === 0}
                onClick={() => void handleConfirmPermissionsModal()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-60"
              >
                {busyId === permModal.targetUid
                  ? 'Saving...'
                  : permModal.mode === 'approve'
                    ? 'Approve & Grant Selected Permissions'
                    : 'Save Updated Permissions'}
              </button>
            </div>
          </div>
        </div>
      )}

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
            {canViewBills && (
              <div className="mt-5 pt-4 border-t border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const u = detailUser;
                    setDetailUser(null);
                    void handleOpenUserHistory(u);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Inspect Customer Bill History</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Consumer Bill History Modal */}
      {historyUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-6 my-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-semibold text-emerald-700">Customer Bill History</p>
                <h3 className="text-lg font-bold text-slate-900">
                  {historyUser.fullName} ({historyUser.email})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHistoryUser(null)}
                className="p-1.5 text-slate-400 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {historyLoading ? (
              <div className="h-40 bg-slate-100 rounded-lg animate-pulse" />
            ) : historyBills.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                This consumer has not saved any electricity bill calculations yet.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Bill Ref</th>
                      <th className="py-2 pr-3 font-semibold">Date</th>
                      <th className="py-2 pr-3 font-semibold">Category</th>
                      <th className="py-2 pr-3 font-semibold text-right">Units</th>
                      <th className="py-2 pr-3 font-semibold text-right">Total (PKR)</th>
                      <th className="py-2 font-semibold text-right">Slip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historyBills.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-mono text-xs text-slate-800">{b.billRef}</td>
                        <td className="py-2.5 pr-3 font-mono text-xs text-slate-600 tabular-nums">
                          {b.billingDate}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-slate-700">{b.category}</td>
                        <td className="py-2.5 pr-3 font-mono text-xs text-right tabular-nums">
                          {b.units.toLocaleString()} kWh
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-xs font-bold text-emerald-700 text-right tabular-nums">
                          {formatPKR(b.totalAmount)}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveSlip(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-md"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>View Slip</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <BillSlipModal
        bill={activeSlip}
        settings={settings}
        onClose={() => setActiveSlip(null)}
      />
    </DashboardLayout>
  );
};
