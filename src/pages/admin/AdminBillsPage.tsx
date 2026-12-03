import React, { useEffect, useState } from 'react';
import { Download, Printer, Search, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { BillSlipModal } from '../../components/BillSlipModal';
import { useAuth } from '../../context/AuthContext';
import { formatPKR } from '../../lib/validation';
import { downloadBillSlipPDF } from '../../lib/pdfSlip';
import { deleteBillRecord, listAllBills } from '../../services/firestoreService';
import { BillRecord } from '../../types';

export const AdminBillsPage: React.FC = () => {
  const { firebaseUser, profile, settings } = useAuth();
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'ALL' | 'Residential' | 'Commercial'>('ALL');
  const [selectedSlip, setSelectedSlip] = useState<BillRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<BillRecord | null>(null);

  useEffect(() => {
    listAllBills()
      .then((data) => setBills(data))
      .finally(() => setLoading(false));
  }, []);

  const filtered = bills.filter((b) => {
    if (category !== 'ALL' && b.category !== category) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        b.billRef.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerEmail.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleDelete = async () => {
    if (!confirmDelete || !firebaseUser || !profile) return;
    await deleteBillRecord(confirmDelete.id, firebaseUser.uid, profile.email, 'ADMIN');
    setBills((prev) => prev.filter((b) => b.id !== confirmDelete.id));
    setConfirmDelete(null);
  };

  return (
    <DashboardLayout mode="admin" title="Bill Management">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bill ref, customer name, or email..."
              className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['ALL', 'Residential', 'Commercial'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  category === cat ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-48 bg-slate-100 rounded-lg animate-pulse" />
        ) : filtered.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No bill records found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Reference</th>
                  <th className="py-2.5 pr-4 font-semibold">Consumer</th>
                  <th className="py-2.5 pr-4 font-semibold">Category</th>
                  <th className="py-2.5 pr-4 font-semibold">Date</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Units</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Total (PKR)</th>
                  <th className="py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {bill.billRef}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{bill.customerName}</p>
                      <p className="text-xs text-slate-500">{bill.customerEmail}</p>
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{bill.category}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600 tabular-nums">
                      {bill.billingDate}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {bill.units.toLocaleString()} kWh
                    </td>
                    <td className="py-3 pr-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                      {formatPKR(bill.totalAmount)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSlip(bill)}
                          className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-md"
                          title="View & Print Slip"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadBillSlipPDF(bill, settings)}
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                          title="Download PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(bill)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                          title="Delete record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BillSlipModal
        bill={selectedSlip}
        settings={settings}
        onClose={() => setSelectedSlip(null)}
      />

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Consumer Bill?</h3>
            <p className="text-sm text-slate-600 mb-5">
              Remove <span className="font-mono font-semibold">{confirmDelete.billRef}</span> from
              Firestore?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
