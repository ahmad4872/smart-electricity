import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, Doughnut } from 'react-chartjs-2';
import { BarChart3, Download } from 'lucide-react';
import '../../lib/chartSetup';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { formatPKR } from '../../lib/validation';
import { listUserBills } from '../../services/firestoreService';
import { BillRecord } from '../../types';

export const UsageReportPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    listUserBills(firebaseUser.uid)
      .then((data) => setBills(data))
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  const resBills = bills.filter((b) => b.category === 'Residential');
  const comBills = bills.filter((b) => b.category === 'Commercial');
  const resTotal = resBills.reduce((s, b) => s + b.totalAmount, 0);
  const comTotal = comBills.reduce((s, b) => s + b.totalAmount, 0);
  const totalUnits = bills.reduce((s, b) => s + b.units, 0);
  const totalAmount = resTotal + comTotal;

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

  const labels = Array.from(monthlyMap.keys());

  const exportCsv = () => {
    const header = [
      'Bill Reference',
      'Category',
      'Billing Date',
      'Units (kWh)',
      'Per Unit Rate (PKR)',
      'Base Charges',
      'Fixed Charges',
      'Tax Charges',
      'Additional Charges',
      'Total Estimated (PKR)',
    ];
    const rows = bills.map((b) => [
      b.billRef,
      b.category,
      b.billingDate,
      b.units,
      b.perUnitRate,
      b.baseCharges,
      b.fixedCharges,
      b.taxCharges,
      b.additionalCharges,
      b.totalAmount,
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `electricity-usage-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout mode="user" title="Electricity Usage Reports">
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Consumption &amp; Expenditure Analytics (PKR)
            </h2>
            <p className="text-xs text-slate-500">
              Visual breakdown across Residential and Commercial electricity estimates.
            </p>
          </div>
          {bills.length > 0 && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 self-start"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV Report</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : bills.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <BarChart3 className="w-9 h-9 text-slate-400 mx-auto mb-3" />
            <p className="text-base font-bold text-slate-900">No usage report data yet</p>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              Save calculations in the Electricity Calculator to generate usage analytics.
            </p>
            <Link
              to="/user/calculator"
              className="inline-flex px-5 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg"
            >
              Go to Calculator
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 font-medium">Total Units Analyzed</p>
                <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {totalUnits.toLocaleString()} kWh
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 font-medium">Total Estimated Spend</p>
                <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
                  {formatPKR(totalAmount)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 font-medium">Effective Avg Rate</p>
                <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {totalUnits > 0 ? formatPKR(totalAmount / totalUnits) : 'Rs. 0.00'} / kWh
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
                <h3 className="text-base font-bold text-slate-900 mb-4">
                  Monthly Units (kWh) &amp; Spend (PKR)
                </h3>
                <div className="h-72">
                  <Bar
                    data={{
                      labels,
                      datasets: [
                        {
                          label: 'Total Bill (PKR)',
                          data: labels.map((m) => Math.round(monthlyMap.get(m)?.amount || 0)),
                          backgroundColor: '#0f172a',
                          borderRadius: 6,
                        },
                        {
                          label: 'Units (kWh)',
                          data: labels.map((m) => monthlyMap.get(m)?.units || 0),
                          backgroundColor: '#16a34a',
                          borderRadius: 6,
                        },
                      ],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false }}
                  />
                </div>
              </div>

              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
                <h3 className="text-base font-bold text-slate-900 mb-4">
                  Spend by Category (PKR)
                </h3>
                <div className="h-60 flex items-center justify-center">
                  <Doughnut
                    data={{
                      labels: ['Residential', 'Commercial'],
                      datasets: [
                        {
                          data: [Math.round(resTotal), Math.round(comTotal)],
                          backgroundColor: ['#16a34a', '#0f172a'],
                          borderWidth: 0,
                        },
                      ],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false }}
                  />
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Residential ({resBills.length} bills)</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatPKR(resTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Commercial ({comBills.length} bills)</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatPKR(comTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};
