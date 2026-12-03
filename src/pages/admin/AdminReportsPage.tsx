import React, { useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { Download } from 'lucide-react';
import '../../lib/chartSetup';
import { DashboardLayout } from '../../components/Layout';
import { formatPKR } from '../../lib/validation';
import {
  listAllBills,
  listContactInquiries,
  updateContactInquiryStatus,
} from '../../services/firestoreService';
import { BillRecord, ContactInquiry } from '../../types';

export const AdminReportsPage: React.FC = () => {
  const [period, setPeriod] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([listAllBills(), listContactInquiries()])
      .then(([b, inq]) => {
        setBills(b);
        setInquiries(inq);
      })
      .finally(() => setLoading(false));
  }, []);

  // Aggregate by daily / monthly / yearly
  const bucketMap = new Map<string, { count: number; units: number; total: number }>();
  bills.forEach((b) => {
    const key =
      period === 'daily'
        ? b.billingDate
        : period === 'monthly'
          ? b.billingMonth
          : b.billingDate.slice(0, 4);
    const prev = bucketMap.get(key) || { count: 0, units: 0, total: 0 };
    bucketMap.set(key, {
      count: prev.count + 1,
      units: prev.units + b.units,
      total: prev.total + b.totalAmount,
    });
  });

  const keys = Array.from(bucketMap.keys()).sort();

  const exportSummaryCsv = () => {
    const header = ['Period', 'Bills Count', 'Total Units (kWh)', 'Total Estimated (PKR)'];
    const rows = keys.map((k) => {
      const v = bucketMap.get(k)!;
      return [k, v.count, v.units, v.total.toFixed(2)];
    });
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-${period}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleInquiryStatus = async (inq: ContactInquiry, status: 'new' | 'reviewed' | 'resolved') => {
    await updateContactInquiryStatus(inq, status);
    setInquiries((prev) => prev.map((i) => (i.id === inq.id ? { ...i, status } : i)));
  };

  return (
    <DashboardLayout mode="admin" title="Reports & Feeder Inquiries">
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Daily, Monthly &amp; Yearly Estimation Reports (PKR)
              </h2>
              <p className="text-xs text-slate-500">
                Live aggregation over all Firestore bill records.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['daily', 'monthly', 'yearly'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize ${
                      period === p ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              {keys.length > 0 && (
                <button
                  type="button"
                  onClick={exportSummaryCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="h-64 bg-slate-100 rounded-lg animate-pulse" />
          ) : keys.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">
              No bill estimates logged yet for report generation.
            </p>
          ) : (
            <>
              <div className="h-64">
                <Bar
                  data={{
                    labels: keys,
                    datasets: [
                      {
                        label: 'Estimated Total (PKR)',
                        data: keys.map((k) => Math.round(bucketMap.get(k)!.total)),
                        backgroundColor: '#0f172a',
                        borderRadius: 6,
                      },
                      {
                        label: 'Units (kWh)',
                        data: keys.map((k) => bucketMap.get(k)!.units),
                        backgroundColor: '#16a34a',
                        borderRadius: 6,
                      },
                    ],
                  }}
                  options={{ responsive: true, maintainAspectRatio: false }}
                />
              </div>

              <div className="overflow-x-auto pt-4 border-t border-slate-200">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4 font-semibold capitalize">{period} Period</th>
                      <th className="py-2 pr-4 font-semibold text-right">Bills Count</th>
                      <th className="py-2 pr-4 font-semibold text-right">Total kWh</th>
                      <th className="py-2 font-semibold text-right">Total Estimated (PKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {keys.map((k) => {
                      const v = bucketMap.get(k)!;
                      return (
                        <tr key={k}>
                          <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                            {k}
                          </td>
                          <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                            {v.count}
                          </td>
                          <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                            {v.units.toLocaleString()} kWh
                          </td>
                          <td className="py-2.5 text-right font-mono font-bold text-emerald-700 tabular-nums">
                            {formatPKR(v.total)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Contact Inquiries Section */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-bold text-slate-900 mb-4">
            Submitted Feeder &amp; Contact Inquiries ({inquiries.length})
          </h3>
          {inquiries.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No contact inquiries received yet.
            </p>
          ) : (
            <div className="space-y-3">
              {inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="p-4 border border-slate-200 rounded-xl flex flex-col md:flex-row md:items-start justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                      <span className="font-semibold text-slate-900">{inq.feederTopic}</span>
                      <span aria-hidden="true">·</span>
                      <span>{inq.email}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{inq.phone}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {inq.subject} — {inq.fullName}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">{inq.message}</p>
                  </div>
                  <select
                    value={inq.status}
                    onChange={(e) =>
                      handleInquiryStatus(
                        inq,
                        e.target.value as 'new' | 'reviewed' | 'resolved'
                      )
                    }
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white shrink-0"
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
