import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import {
  AlertCircle,
  Bell,
  Calculator,
  FileText,
  Lightbulb,
  Receipt,
  TrendingUp,
  Zap,
} from 'lucide-react';
import '../../lib/chartSetup';
import { DashboardLayout } from '../../components/Layout';
import { BillSlipModal } from '../../components/BillSlipModal';
import { useAuth } from '../../context/AuthContext';
import { formatPKR } from '../../lib/validation';
import {
  listEnergySavingTips,
  listUserBills,
  listUserNotifications,
} from '../../services/firestoreService';
import { BillRecord, EnergySavingTip, NotificationItem } from '../../types';

export const UserDashboardPage: React.FC = () => {
  const { firebaseUser, profile, settings, resendVerificationEmail } = useAuth();
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [tips, setTips] = useState<EnergySavingTip[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBill, setSelectedBill] = useState<BillRecord | null>(null);
  const [verifySent, setVerifySent] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    setLoading(true);
    Promise.all([
      listUserBills(firebaseUser.uid),
      listUserNotifications(firebaseUser.uid),
      listEnergySavingTips(true),
    ])
      .then(([b, n, t]) => {
        if (!active) return;
        setBills(b);
        setNotifs(n);
        setTips(t);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const totalUnits = bills.reduce((sum, b) => sum + b.units, 0);
  const totalSpend = bills.reduce((sum, b) => sum + b.totalAmount, 0);
  const latestBill = bills[0] || null;
  const avgBill = bills.length > 0 ? totalSpend / bills.length : 0;
  const unreadCount = notifs.filter((n) => !n.isRead).length;

  // Group last 6 months chronologically
  const monthlyMap = new Map<string, { units: number; amount: number }>();
  [...bills]
    .sort((a, b) => a.billingMonth.localeCompare(b.billingMonth))
    .forEach((b) => {
      const prev = monthlyMap.get(b.billingMonth) || { units: 0, amount: 0 };
      monthlyMap.set(b.billingMonth, {
        units: prev.units + b.units,
        amount: prev.amount + b.totalAmount,
      });
    });

  const months = Array.from(monthlyMap.keys()).slice(-6);
  const chartData = {
    labels: months,
    datasets: [
      {
        label: 'Estimated Bill (PKR)',
        data: months.map((m) => Math.round(monthlyMap.get(m)?.amount || 0)),
        backgroundColor: '#0f172a',
        borderRadius: 6,
      },
      {
        label: 'Units (kWh)',
        data: months.map((m) => monthlyMap.get(m)?.units || 0),
        backgroundColor: '#16a34a',
        borderRadius: 6,
      },
    ],
  };

  return (
    <DashboardLayout mode="user" title="Consumer Dashboard">
      <div className="space-y-6">
        {firebaseUser && !firebaseUser.emailVerified && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-amber-900">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Verify your email address ({firebaseUser.email})</p>
                <p className="text-xs text-amber-800">
                  {verifyError
                    ? verifyError
                    : verifySent
                      ? 'Verification email sent! Please check your inbox and reload after verifying.'
                      : 'Please verify your email to keep full account recovery and security active.'}
                </p>
              </div>
            </div>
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
                    err instanceof Error ? err.message : 'Unable to send verification email right now.'
                  );
                } finally {
                  setSendingVerify(false);
                }
              }}
              className="px-3.5 py-2 bg-amber-900 text-white text-xs font-semibold rounded-lg hover:bg-amber-800 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {sendingVerify ? 'Sending...' : verifySent ? 'Email Sent' : 'Resend Verification'}
            </button>
          </div>
        )}

        {/* Welcome Strip */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              {profile?.preferredCategory || 'Residential'} Consumer Account · PKR
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              Welcome back, {profile?.fullName || 'Consumer'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {profile?.meterNumber
                ? `Active Meter Ref: ${profile.meterNumber}`
                : 'Add your meter reference in User Profile for personalized slips.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/user/calculator"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 transition-colors"
            >
              <Calculator className="w-4 h-4" />
              <span>Custom Rate Calculator</span>
            </Link>
            <Link
              to="/user/bill-prediction"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
              <span>Smart Prediction</span>
            </Link>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Latest Estimated Bill</span>
              <Receipt className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
              {latestBill ? formatPKR(latestBill.totalAmount) : 'Rs. 0.00'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {latestBill ? `${latestBill.billRef} · ${latestBill.billingDate}` : 'No bills saved yet'}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Total Units Tracked</span>
              <Zap className="w-4 h-4 text-slate-800" />
            </div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
              {totalUnits.toLocaleString()} kWh
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Across {bills.length} saved calculation{bills.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Average Estimate</span>
              <FileText className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
              {formatPKR(avgBill)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Mean per saved bill cycle</p>
          </div>

          <Link
            to="/user/notifications"
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-400 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Unread Notifications</span>
              <Bell className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
              {unreadCount}
            </p>
            <p className="text-xs text-emerald-700 font-medium mt-1">View inbox →</p>
          </Link>
        </div>

        {/* Chart + Energy Tip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Monthly Consumption &amp; Estimated PKR Trend
                </h3>
                <p className="text-xs text-slate-500">Live aggregation from your Firestore bills</p>
              </div>
              <Link
                to="/user/usage-report"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Full Report →
              </Link>
            </div>

            {loading ? (
              <div className="h-64 bg-slate-100 rounded-lg animate-pulse" />
            ) : months.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-300 rounded-lg p-6">
                <Calculator className="w-8 h-8 text-slate-400 mb-2" />
                <p className="text-sm font-semibold text-slate-800">No bill analytics yet</p>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Calculate your first electricity estimate to populate consumption charts.
                </p>
                <Link
                  to="/user/calculator"
                  className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                >
                  Calculate First Bill
                </Link>
              </div>
            ) : (
              <div className="h-64">
                <Bar
                  data={chartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'top' } },
                  }}
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-emerald-700 font-semibold text-xs mb-3">
                <Lightbulb className="w-4 h-4" />
                <span>Featured Energy Saving Guidance</span>
              </div>
              {tips.length > 0 ? (
                <div className="space-y-4">
                  {tips.slice(0, 2).map((tip) => (
                    <div key={tip.id} className="pb-4 border-b border-slate-100 last:border-0">
                      <p className="text-sm font-bold text-slate-900">{tip.title}</p>
                      <p className="text-xs text-emerald-700 font-medium mt-0.5">
                        {tip.category} · Est. {tip.estimatedSavingsPct}% reduction
                      </p>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {tip.description}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No energy-saving tips published yet. Check back soon or explore the Saving Tips
                  section.
                </p>
              )}
            </div>
            <Link
              to="/user/saving-tips"
              className="mt-4 inline-flex items-center text-xs font-semibold text-slate-900 hover:text-emerald-700"
            >
              Browse All Saving Tips →
            </Link>
          </div>
        </div>

        {/* Recent Bill Records */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">Recent Estimated Bills</h3>
            <Link
              to="/user/bill-history"
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              View All History →
            </Link>
          </div>

          {bills.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              You haven&apos;t generated any estimated bills yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Bill Ref</th>
                    <th className="py-2.5 pr-4 font-semibold">Category</th>
                    <th className="py-2.5 pr-4 font-semibold">Billing Date</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Units</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Rate (PKR)</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Estimated Total</th>
                    <th className="py-2.5 font-semibold text-right">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bills.slice(0, 5).map((bill) => (
                    <tr key={bill.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {bill.billRef}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{bill.category}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-600 tabular-nums">
                        {bill.billingDate}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">
                        {bill.units.toLocaleString()} kWh
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">
                        {formatPKR(bill.perUnitRate)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatPKR(bill.totalAmount)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedBill(bill)}
                          className="text-xs font-semibold text-slate-900 hover:text-emerald-700"
                        >
                          View Slip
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

      <BillSlipModal
        bill={selectedBill}
        settings={settings}
        onClose={() => setSelectedBill(null)}
      />
    </DashboardLayout>
  );
};
