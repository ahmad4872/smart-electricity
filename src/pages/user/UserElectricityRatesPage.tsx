import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Calculator, Home, Search } from 'lucide-react';
import { DashboardLayout, PublicLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { formatPKR } from '../../lib/validation';
import { listElectricityRates } from '../../services/firestoreService';
import { ElectricityRate } from '../../types';

export const UserElectricityRatesPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [rates, setRates] = useState<ElectricityRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    listElectricityRates(true)
      .then((data) => setRates(data))
      .finally(() => setLoading(false));
  }, []);

  const filtered = rates.filter((r) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      r.tierName.toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q)
    );
  });

  const residential = filtered.filter((r) => r.category === 'Residential');
  const commercial = filtered.filter((r) => r.category === 'Commercial');

  const renderTable = (items: ElectricityRate[], categoryLabel: 'Residential' | 'Commercial') => {
    if (items.length === 0) {
      return (
        <div className="p-6 text-sm text-slate-500 text-center border border-dashed border-slate-200 rounded-lg">
          No active {categoryLabel} rate schedules match your search. You can enter any custom
          suggested PKR rate in the Calculator.
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2.5 pr-4 font-semibold">Schedule Name</th>
              <th className="py-2.5 pr-4 font-semibold">Unit Band</th>
              <th className="py-2.5 pr-4 font-semibold text-right">Rate (PKR/kWh)</th>
              <th className="py-2.5 pr-4 font-semibold text-right">Fixed Charge</th>
              <th className="py-2.5 pr-4 font-semibold text-right">Est. Tax</th>
              <th className="py-2.5 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((rate) => (
              <tr key={rate.id} className="hover:bg-slate-50">
                <td className="py-3 pr-4">
                  <p className="font-semibold text-slate-900">{rate.tierName}</p>
                  {rate.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{rate.description}</p>
                  )}
                </td>
                <td className="py-3 pr-4 font-mono text-xs text-slate-700 tabular-nums">
                  {rate.minUnits} – {rate.maxUnits} kWh
                </td>
                <td className="py-3 pr-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                  {formatPKR(rate.perUnitRate)}
                </td>
                <td className="py-3 pr-4 text-right font-mono text-slate-700 tabular-nums">
                  {formatPKR(rate.fixedCharge)}
                </td>
                <td className="py-3 pr-4 text-right font-mono text-slate-700 tabular-nums">
                  {rate.taxPercentage}%
                </td>
                <td className="py-3 text-right">
                  <Link
                    to={`/user/calculator?category=${categoryLabel}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-emerald-700 whitespace-nowrap"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Calculate</span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const inner = (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Separate Residential &amp; Commercial PKR Reference Schedules
          </h2>
          <p className="text-xs text-slate-500">
            Live rates maintained in Cloud Firestore by administrators.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tariff schedule..."
            className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
      </div>

      {loading ? (
        <div className="h-56 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-200">
              <Home className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">
                Residential Electricity Rates (PKR)
              </h3>
            </div>
            {renderTable(residential, 'Residential')}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-200">
              <Building2 className="w-5 h-5 text-slate-900" />
              <h3 className="text-base font-bold text-slate-900">
                Commercial Electricity Rates (PKR)
              </h3>
            </div>
            {renderTable(commercial, 'Commercial')}
          </div>
        </>
      )}
    </div>
  );

  if (firebaseUser) {
    return (
      <DashboardLayout mode="user" title="Electricity Rate Information (PKR)">
        {inner}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">{inner}</div>
    </PublicLayout>
  );
};
