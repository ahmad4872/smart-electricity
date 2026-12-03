import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Printer, Receipt, Search, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { BillSlipModal } from '../../components/BillSlipModal';
import { useAuth } from '../../context/AuthContext';
import { formatPKR } from '../../lib/validation';
import { downloadBillSlipPDF } from '../../lib/pdfSlip';
import { deleteBillRecord, listUserBills } from '../../services/firestoreService';
import { BillRecord } from '../../types';

export const BillHistoryPage: React.FC = () => {
  const { firebaseUser, profile, settings } = useAuth();
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'Residential' | 'Commercial'>('ALL');
  const [monthFilter, setMonthFilter] = useState('');
  const [selectedSlip, setSelectedSlip] = useState<BillRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<BillRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBills = () => {
    if (!firebaseUser) return;
    setLoading(true);
    listUserBills(firebaseUser.uid)
      .then((data) => setBills(data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBills();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser]);

  const filtered = bills.filter((b) => {
    if (categoryFilter !== 'ALL' && b.category !== categoryFilter) return false;
    if (monthFilter && b.billingMonth !== monthFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      return (
        b.billRef.toLowerCase().includes(q) ||
        b.rateName.toLowerCase().includes(q) ||
        (b.notes || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleDelete = async () => {
    if (!confirmDelete || !firebaseUser || !profile) return;
    setDeleting(true);
    try {
      await deleteBillRecord(confirmDelete.id, firebaseUser.uid, profile.email, 'USER');
      setBills((prev) => prev.filter((item) => item.id !== confirmDelete.id));
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout mode="user" title="Bill History & Slip Archive">
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Saved Estimated Bill Records</h2>
              <p className="text-xs text-slate-500">
                Search by Bill Reference (SEBP-YYYY-XXXXXX), filter by category or month, and print
                or download PDF slips.
              </p>
            </div>
            <Link
              to="/user/calculator"
              className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 whitespace-nowrap shrink-0 self-start"
            >
              + New Calculation
            </Link>
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search bill ref or rate..."
                className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', 'Residential', 'Commercial'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                aria-label="Filter by billing month"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              {monthFilter && (
                <button
                  type="button"
                  onClick={() => setMonthFilter('')}
                  className="px-2.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-12 bg-slate-100 rounded animate-pulse" />
              <div className="h-12 bg-slate-100 rounded animate-pulse" />
              <div className="h-12 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-300 rounded-xl">
              <Receipt className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">No matching bill records found</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Try clearing filters or create a new electricity estimate.
              </p>
              <Link
                to="/user/calculator"
                className="inline-flex px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
              >
                Open Electricity Calculator
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Reference</th>
                    <th className="py-2.5 pr-4 font-semibold">Category</th>
                    <th className="py-2.5 pr-4 font-semibold">Date</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Units</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Rate</th>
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
                      <td className="py-3 pr-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        {formatPKR(bill.totalAmount)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedSlip(bill)}
                            title="View & Print Slip"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Slip</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadBillSlipPDF(bill, settings)}
                            title="Download PDF"
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(bill)}
                            title="Delete Bill"
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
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
      </div>

      <BillSlipModal
        bill={selectedSlip}
        settings={settings}
        onClose={() => setSelectedSlip(null)}
      />

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Bill Record?</h3>
            <p className="text-sm text-slate-600 mb-5">
              Permanently remove bill slip <span className="font-mono font-semibold">{confirmDelete.billRef}</span>{' '}
              ({formatPKR(confirmDelete.totalAmount)}) from Firestore?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete Record'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
