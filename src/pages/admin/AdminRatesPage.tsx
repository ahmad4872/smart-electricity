import React, { useEffect, useState } from 'react';
import { Building2, Edit2, Home, Plus, Trash2, X } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { formatPKR } from '../../lib/validation';
import {
  deleteElectricityRate,
  listElectricityRates,
  saveElectricityRate,
} from '../../services/firestoreService';
import { ConsumerCategory, ElectricityRate } from '../../types';

export const AdminRatesPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const [rates, setRates] = useState<ElectricityRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);

  const [category, setCategory] = useState<ConsumerCategory>('Residential');
  const [tierName, setTierName] = useState('');
  const [minUnits, setMinUnits] = useState('0');
  const [maxUnits, setMaxUnits] = useState('100');
  const [perUnitRate, setPerUnitRate] = useState('22.95');
  const [fixedCharge, setFixedCharge] = useState('200');
  const [taxPercentage, setTaxPercentage] = useState('18');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ElectricityRate | null>(null);

  const loadRates = () => {
    setLoading(true);
    listElectricityRates(false)
      .then((data) => setRates(data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRates();
  }, []);

  const openNew = (cat: ConsumerCategory) => {
    setEditingId(undefined);
    setCategory(cat);
    setTierName('');
    setMinUnits('0');
    setMaxUnits(cat === 'Commercial' ? '500' : '200');
    setPerUnitRate(cat === 'Commercial' ? '46.50' : '22.95');
    setFixedCharge(cat === 'Commercial' ? '1000' : '250');
    setTaxPercentage('18');
    setDescription('');
    setIsActive(true);
    setError(null);
    setShowForm(true);
  };

  const openEdit = (rate: ElectricityRate) => {
    setEditingId(rate.id);
    setCategory(rate.category);
    setTierName(rate.tierName);
    setMinUnits(String(rate.minUnits));
    setMaxUnits(String(rate.maxUnits));
    setPerUnitRate(String(rate.perUnitRate));
    setFixedCharge(String(rate.fixedCharge));
    setTaxPercentage(String(rate.taxPercentage));
    setDescription(rate.description || '');
    setIsActive(rate.isActive);
    setError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firebaseUser || !profile) return;

    if (tierName.trim().length < 2) return setError('Schedule name is required.');
    const min = Number(minUnits);
    const max = Number(maxUnits);
    const rateVal = Number(perUnitRate);
    const fixed = Number(fixedCharge);
    const tax = Number(taxPercentage);
    if (Number.isNaN(min) || min < 0 || Number.isNaN(max) || max < min) {
      return setError('Max units must be greater than or equal to min units.');
    }
    if (Number.isNaN(rateVal) || rateVal <= 0) {
      return setError('Per-unit rate (PKR) must be greater than zero.');
    }
    if (Number.isNaN(fixed) || fixed < 0 || Number.isNaN(tax) || tax < 0 || tax > 100) {
      return setError('Fixed charge must be >= 0 and tax must be 0–100%.');
    }

    setSaving(true);
    try {
      await saveElectricityRate(
        {
          category,
          tierName,
          minUnits: min,
          maxUnits: max,
          perUnitRate: rateVal,
          fixedCharge: fixed,
          taxPercentage: tax,
          description,
          isActive,
        },
        editingId,
        firebaseUser.uid,
        profile.email
      );
      setShowForm(false);
      loadRates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save rate.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (rate: ElectricityRate) => {
    if (!firebaseUser || !profile) return;
    await saveElectricityRate(
      {
        category: rate.category,
        tierName: rate.tierName,
        minUnits: rate.minUnits,
        maxUnits: rate.maxUnits,
        perUnitRate: rate.perUnitRate,
        fixedCharge: rate.fixedCharge,
        taxPercentage: rate.taxPercentage,
        description: rate.description || '',
        isActive: !rate.isActive,
      },
      rate.id,
      firebaseUser.uid,
      profile.email
    );
    loadRates();
  };

  const handleDelete = async () => {
    if (!confirmDelete || !firebaseUser || !profile) return;
    await deleteElectricityRate(confirmDelete.id, firebaseUser.uid, profile.email);
    setConfirmDelete(null);
    loadRates();
  };

  const residential = rates.filter((r) => r.category === 'Residential');
  const commercial = rates.filter((r) => r.category === 'Commercial');

  const renderSection = (items: ElectricityRate[], cat: ConsumerCategory) => (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          {cat === 'Residential' ? (
            <Home className="w-5 h-5 text-emerald-600" />
          ) : (
            <Building2 className="w-5 h-5 text-slate-900" />
          )}
          <div>
            <h3 className="text-base font-bold text-slate-900">{cat} Tariff Schedules (PKR)</h3>
            <p className="text-xs text-slate-500">{items.length} schedule(s) in Firestore</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openNew(cat)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add {cat} Rate</span>
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">
          No {cat} rates configured yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Schedule</th>
                <th className="py-2.5 pr-4 font-semibold">Units</th>
                <th className="py-2.5 pr-4 font-semibold text-right">PKR / kWh</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Fixed</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((rate) => (
                <tr key={rate.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-semibold text-slate-900">{rate.tierName}</td>
                  <td className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-600">
                    {rate.minUnits}–{rate.maxUnits}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                    {formatPKR(rate.perUnitRate)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700">
                    {formatPKR(rate.fixedCharge)}
                  </td>
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(rate)}
                      className={`text-xs font-semibold ${
                        rate.isActive ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {rate.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(rate)}
                        className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-md"
                        title="Edit rate"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(rate)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                        title="Delete rate"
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
  );

  return (
    <DashboardLayout mode="admin" title="Electricity Rate Management (PKR)">
      <div className="space-y-6">
        {loading ? (
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : (
          <>
            {renderSection(residential, 'Residential')}
            {renderSection(commercial, 'Commercial')}
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 my-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Tariff Rate (PKR)' : 'Add Tariff Rate (PKR)'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1.5 text-slate-400 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Consumer Category *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(['Residential', 'Commercial'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border ${
                        category === cat
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Schedule / Tier Name *
                </label>
                <input
                  type="text"
                  value={tierName}
                  onChange={(e) => setTierName(e.target.value)}
                  placeholder="e.g. Residential Mid-Tier Domestic (201–300 kWh)"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Min Units (kWh)
                  </label>
                  <input
                    type="number"
                    value={minUnits}
                    onChange={(e) => setMinUnits(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Max Units (kWh)
                  </label>
                  <input
                    type="number"
                    value={maxUnits}
                    onChange={(e) => setMaxUnits(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Rate (PKR/kWh) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={perUnitRate}
                    onChange={(e) => setPerUnitRate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fixed (Rs.)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={fixedCharge}
                    onChange={(e) => setFixedCharge(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tax (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={taxPercentage}
                    onChange={(e) => setTaxPercentage(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Active &amp; visible to consumers</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                >
                  {saving ? 'Saving...' : 'Save Rate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Rate Schedule?</h3>
            <p className="text-sm text-slate-600 mb-5">
              Remove <strong>{confirmDelete.tierName}</strong> from Firestore?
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
