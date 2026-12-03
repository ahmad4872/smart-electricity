import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar } from 'react-chartjs-2';
import { ArrowDownRight, ArrowUpRight, FileText } from 'lucide-react';
import '../../lib/chartSetup';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { formatPKR } from '../../lib/validation';
import { listUserBills } from '../../services/firestoreService';
import { BillRecord } from '../../types';

export const MonthlyComparisonPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthA, setMonthA] = useState('');
  const [monthB, setMonthB] = useState('');

  useEffect(() => {
    if (!firebaseUser) return;
    listUserBills(firebaseUser.uid)
      .then((data) => {
        setBills(data);
        const uniqueMonths = Array.from(new Set(data.map((b) => b.billingMonth))).sort();
        if (uniqueMonths.length >= 2) {
          setMonthA(uniqueMonths[uniqueMonths.length - 2]);
          setMonthB(uniqueMonths[uniqueMonths.length - 1]);
        } else if (uniqueMonths.length === 1) {
          setMonthA(uniqueMonths[0]);
          setMonthB(uniqueMonths[0]);
        }
      })
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  const uniqueMonths = Array.from(new Set(bills.map((b) => b.billingMonth))).sort();

  const summarize = (month: string) => {
    const matching = bills.filter((b) => b.billingMonth === month);
    const units = matching.reduce((s, b) => s + b.units, 0);
    const total = matching.reduce((s, b) => s + b.totalAmount, 0);
    const avgRate = units > 0 ? total / units : 0;
    return { count: matching.length, units, total, avgRate };
  };

  const sumA = summarize(monthA);
  const sumB = summarize(monthB);
  const unitsDelta = sumB.units - sumA.units;
  const amountDelta = sumB.total - sumA.total;
  const pctChange = sumA.total > 0 ? ((amountDelta / sumA.total) * 100).toFixed(1) : '0.0';

  return (
    <DashboardLayout mode="user" title="Monthly Comparison">
      <div className="space-y-6">
        {loading ? (
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : uniqueMonths.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <FileText className="w-9 h-9 text-slate-400 mx-auto mb-3" />
            <p className="text-base font-bold text-slate-900">No monthly records to compare yet</p>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              Save calculations across different billing dates to compare month-over-month trends.
            </p>
            <Link
              to="/user/calculator"
              className="inline-flex px-5 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg"
            >
              Calculate Bill
            </Link>
          </div>
        ) : (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-4">
                Compare Two Billing Months (PKR)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Baseline Month (Period A)
                  </label>
                  <select
                    value={monthA}
                    onChange={(e) => setMonthA(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {uniqueMonths.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Comparison Month (Period B)
                  </label>
                  <select
                    value={monthB}
                    onChange={(e) => setMonthB(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {uniqueMonths.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500">{monthA} Total</p>
                <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {formatPKR(sumA.total)}
                </p>
                <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {sumA.units.toLocaleString()} kWh ({sumA.count} bill{sumA.count === 1 ? '' : 's'})
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500">{monthB} Total</p>
                <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                  {formatPKR(sumB.total)}
                </p>
                <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {sumB.units.toLocaleString()} kWh ({sumB.count} bill{sumB.count === 1 ? '' : 's'})
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500">Period Variance (B vs A)</p>
                <div className="flex items-center gap-1.5 mt-1">
                  {amountDelta > 0 ? (
                    <ArrowUpRight className="w-5 h-5 text-red-600" />
                  ) : (
                    <ArrowDownRight className="w-5 h-5 text-emerald-600" />
                  )}
                  <p
                    className={`text-2xl font-bold font-mono tabular-nums ${
                      amountDelta > 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {amountDelta >= 0 ? '+' : ''}
                    {formatPKR(amountDelta)}
                  </p>
                </div>
                <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {unitsDelta >= 0 ? '+' : ''}
                  {unitsDelta.toLocaleString()} kWh ({pctChange}%)
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-slate-900 mb-4">
                Side-by-Side Comparison Chart
              </h3>
              <div className="h-72">
                <Bar
                  data={{
                    labels: [monthA, monthB],
                    datasets: [
                      {
                        label: 'Estimated Bill (PKR)',
                        data: [Math.round(sumA.total), Math.round(sumB.total)],
                        backgroundColor: '#0f172a',
                        borderRadius: 6,
                      },
                      {
                        label: 'Units Consumed (kWh)',
                        data: [sumA.units, sumB.units],
                        backgroundColor: '#16a34a',
                        borderRadius: 6,
                      },
                    ],
                  }}
                  options={{ responsive: true, maintainAspectRatio: false }}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};
