import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import {
  Activity,
  CheckCircle2,
  Database,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';
import '../../lib/chartSetup';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { formatPKR } from '../../lib/validation';
import {
  initializePKRCatalog,
  listActivityLogs,
  listAdminRequests,
  listAllBills,
  listAllUsers,
  listElectricityRates,
} from '../../services/firestoreService';
import {
  ActivityLog,
  ADMIN_PERMISSION_META,
  AdminAccessRequest,
  BillRecord,
  ElectricityRate,
  UserProfile,
} from '../../types';

export const AdminDashboardPage: React.FC = () => {
  const {
    firebaseUser,
    profile,
    isBootstrapAdmin,
    adminRecord,
    adminPermissions,
    adminRoleLabel,
    hasAdminPermission,
    refreshSettings,
  } = useAuth();

  const canManageUsers = hasAdminPermission('manage_users');
  const canManageAdmins = hasAdminPermission('manage_admins');
  const canViewBills = hasAdminPermission('view_bills') || hasAdminPermission('manage_reports');
  const canManageRates = hasAdminPermission('manage_rates');
  const canSeedCatalog =
    hasAdminPermission('manage_rates') && hasAdminPermission('manage_settings');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [rates, setRates] = useState<ElectricityRate[]>([]);
  const [requests, setRequests] = useState<AdminAccessRequest[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [u, b, r, req, l] = await Promise.all([
        canManageUsers || canManageAdmins ? listAllUsers() : Promise.resolve([]),
        canViewBills ? listAllBills() : Promise.resolve([]),
        listElectricityRates(false),
        canManageAdmins ? listAdminRequests() : Promise.resolve([]),
        listActivityLogs(12),
      ]);
      setUsers(u);
      setBills(b);
      setRates(r);
      setRequests(req);
      setLogs(l);
    } finally {
      setLoading(false);
    }
  }, [canManageUsers, canManageAdmins, canViewBills]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleInitCatalog = async () => {
    if (!firebaseUser || !profile || !canSeedCatalog) return;
    setSeeding(true);
    setSeedMessage(null);
    try {
      await initializePKRCatalog(firebaseUser.uid, profile.email);
      await refreshSettings();
      await loadData();
      setSeedMessage(
        'PKR Catalog initialized: Residential & Commercial tariffs, energy-saving tips, and Sahiwal feeder settings are now live in Firestore.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const totalRevenuePKR = bills.reduce((s, b) => s + b.totalAmount, 0);
  const totalUnits = bills.reduce((s, b) => s + b.units, 0);
  const pendingReqCount = requests.filter((r) => r.status === 'pending').length;

  const monthlyMap = new Map<string, { res: number; com: number }>();
  [...bills]
    .sort((a, b) => a.billingMonth.localeCompare(b.billingMonth))
    .forEach((b) => {
      const prev = monthlyMap.get(b.billingMonth) || { res: 0, com: 0 };
      if (b.category === 'Residential') prev.res += b.totalAmount;
      else prev.com += b.totalAmount;
      monthlyMap.set(b.billingMonth, prev);
    });
  const months = Array.from(monthlyMap.keys()).slice(-6);

  const isRestrictedAdmin = !isBootstrapAdmin && adminRecord?.accessLevel !== 'SUPER_ADMIN';

  return (
    <DashboardLayout mode="admin" title="Administrator Dashboard">
      <div className="space-y-6">
        {/* Catalog / Role Header Banner */}
        <div className="bg-slate-900 text-white rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-400">
              {adminRoleLabel} · Firebase Console Operations
            </p>
            <h2 className="text-xl font-bold mt-0.5">
              Smart Electricity Bill Predictor — Admin Overview
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              {rates.length === 0
                ? 'No tariff schedules detected in Firestore yet.'
                : `${rates.length} tariff schedules active across Residential & Commercial categories.`}
            </p>
          </div>
          {canSeedCatalog ? (
            <button
              type="button"
              disabled={seeding}
              onClick={handleInitCatalog}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 self-start lg:self-auto"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Initializing Catalog...' : 'Initialize PKR Catalog'}</span>
            </button>
          ) : canManageRates ? (
            <Link
              to="/admin/electricity-rates"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
            >
              <Zap className="w-4 h-4" />
              <span>Open Rate Management</span>
            </Link>
          ) : null}
        </div>

        {/* Scoped Role Notice for Secondary Admins */}
        {isRestrictedAdmin && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-xs text-emerald-950">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Assigned Admin Scope: {adminRoleLabel}</p>
              <p className="mt-0.5 text-emerald-900">
                Authorized modules:{' '}
                {adminPermissions.map((p) => ADMIN_PERMISSION_META[p]?.label || p).join(' · ')}
              </p>
            </div>
          </div>
        )}

        {seedMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{seedMessage}</span>
          </div>
        )}

        {/* Permitted Admin KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {canManageUsers || canManageAdmins ? (
            <Link
              to="/admin/manage-users"
              className="bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 transition-colors"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Registered Users</span>
                <Users className="w-4 h-4 text-slate-900" />
              </div>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                {users.length}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {users.filter((u) => u.status === 'active').length} active accounts
              </p>
            </Link>
          ) : (
            <Link
              to="/admin/electricity-rates"
              className="bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 transition-colors"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Active Tariff Slabs</span>
                <Zap className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                {rates.filter((r) => r.isActive).length}
              </p>
              <p className="text-xs text-emerald-700 mt-1">Manage PKR tariff schedule →</p>
            </Link>
          )}

          {canViewBills && (
            <>
              <Link
                to="/admin/bill-management"
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 transition-colors"
              >
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Estimated Volume (PKR)</span>
                  <Receipt className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-2">
                  {formatPKR(totalRevenuePKR)}
                </p>
                <p className="text-xs text-slate-500 mt-1">{bills.length} total bill estimates</p>
              </Link>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Total kWh Modeled</span>
                  <Zap className="w-4 h-4 text-slate-900" />
                </div>
                <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                  {totalUnits.toLocaleString()} kWh
                </p>
                <p className="text-xs text-slate-500 mt-1">Across all feeders</p>
              </div>
            </>
          )}

          {canManageAdmins && (
            <Link
              to="/admin/manage-users"
              className="bg-white border border-slate-200 rounded-xl p-5 hover:border-amber-400 transition-colors"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Pending Admin Requests</span>
                <ShieldAlert className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                {pendingReqCount}
              </p>
              <p className="text-xs text-emerald-700 font-medium mt-1">Review requests →</p>
            </Link>
          )}
        </div>

        {/* Charts + Audit Log */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {canViewBills && (
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-slate-900 mb-4">
                Residential vs Commercial Estimated Volume (PKR)
              </h3>
              {loading ? (
                <div className="h-64 bg-slate-100 rounded-lg animate-pulse" />
              ) : months.length === 0 ? (
                <div className="h-64 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
                  No consumer bill calculations recorded yet.
                </div>
              ) : (
                <div className="h-64">
                  <Bar
                    data={{
                      labels: months,
                      datasets: [
                        {
                          label: 'Residential (PKR)',
                          data: months.map((m) => Math.round(monthlyMap.get(m)?.res || 0)),
                          backgroundColor: '#16a34a',
                          borderRadius: 6,
                        },
                        {
                          label: 'Commercial (PKR)',
                          data: months.map((m) => Math.round(monthlyMap.get(m)?.com || 0)),
                          backgroundColor: '#0f172a',
                          borderRadius: 6,
                        },
                      ],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false }}
                  />
                </div>
              )}
            </div>
          )}

          <div
            className={`${
              canViewBills ? 'lg:col-span-5' : 'lg:col-span-12'
            } bg-white border border-slate-200 rounded-xl p-6`}
          >
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-4 h-4 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">Recent Audit Activity</h3>
            </div>
            {logs.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No audit entries yet.</p>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="pb-3 border-b border-slate-100 last:border-0 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                      <span className="text-slate-500">{log.actorRole}</span>
                    </div>
                    <p className="text-slate-600 mt-0.5">{log.details}</p>
                    <p className="text-slate-400 mt-0.5 truncate">{log.actorEmail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
