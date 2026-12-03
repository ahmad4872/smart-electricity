import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Home,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { BillSlipModal } from '../../components/BillSlipModal';
import { useAuth } from '../../context/AuthContext';
import { formatPKR, generateBillRef } from '../../lib/validation';
import {
  createBillRecord,
  listElectricityRates,
  listUserBills,
} from '../../services/firestoreService';
import { BillRecord, ConsumerCategory, ElectricityRate } from '../../types';

export const BillPredictionPage: React.FC = () => {
  const { firebaseUser, profile, settings } = useAuth();
  const [rates, setRates] = useState<ElectricityRate[]>([]);
  const [history, setHistory] = useState<BillRecord[]>([]);
  const [category, setCategory] = useState<ConsumerCategory>(
    profile?.preferredCategory || 'Residential'
  );
  const [unitsInput, setUnitsInput] = useState('300');
  const [selectedRateId, setSelectedRateId] = useState<string>('');
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [predictionBill, setPredictionBill] = useState<BillRecord | null>(null);
  const [activeSlip, setActiveSlip] = useState<BillRecord | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    Promise.all([listElectricityRates(true), listUserBills(firebaseUser.uid)])
      .then(([r, b]) => {
        setRates(r);
        setHistory(b);
        const match = r.find((item) => item.category === category);
        if (match) setSelectedRateId(match.id);
      })
      .catch(() => {});
  }, [firebaseUser, category]);

  const categoryRates = rates.filter((r) => r.category === category);
  const chosenRate =
    categoryRates.find((r) => r.id === selectedRateId) || categoryRates[0] || null;

  const avgHistoricalUnits =
    history.length > 0
      ? Math.round(history.reduce((s, b) => s + b.units, 0) / history.length)
      : null;

  const handlePredictAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firebaseUser || !profile) return;

    const units = Number(unitsInput);
    if (!unitsInput.trim() || Number.isNaN(units) || units <= 0) {
      return setError('Please enter positive electricity units greater than 0.');
    }
    if (!chosenRate) {
      return setError(
        `Rate Not Available for ${category}. Ask an administrator to initialize PKR rates or use the Custom Rate Calculator.`
      );
    }

    const extra = Math.max(0, Number(additionalCharges) || 0);
    const baseCharges = Number((units * chosenRate.perUnitRate).toFixed(2));
    const fixedCharges = Number(chosenRate.fixedCharge);
    const taxCharges = Number(((baseCharges * chosenRate.taxPercentage) / 100).toFixed(2));
    const totalAmount = Number((baseCharges + fixedCharges + taxCharges + extra).toFixed(2));

    setSaving(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const created = await createBillRecord({
        billRef: generateBillRef(),
        userId: firebaseUser.uid,
        customerName: profile.fullName,
        customerEmail: profile.email,
        category,
        billingDate: today,
        billingMonth: today.slice(0, 7),
        units,
        perUnitRate: chosenRate.perUnitRate,
        rateSource: 'Catalog Rate',
        rateName: chosenRate.tierName,
        baseCharges,
        fixedCharges,
        taxCharges,
        additionalCharges: extra,
        totalAmount,
        notes: 'Smart Bill Prediction using Firestore active catalog tariff',
      });
      setPredictionBill(created);
      setHistory((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save prediction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout mode="user" title="Smart Bill Prediction">
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
            <div>
              <p className="text-xs font-semibold text-emerald-700">
                Firestore Tariff Forecast (PKR)
              </p>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                Predict Next Cycle Electricity Bill
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Select Residential or Commercial category and match your expected kWh usage against
                live Firestore PKR schedules.
              </p>
            </div>
            {avgHistoricalUnits !== null && (
              <button
                type="button"
                onClick={() => setUnitsInput(String(avgHistoricalUnits))}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                Use Historical Avg ({avgHistoricalUnits} kWh)
              </button>
            )}
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form onSubmit={handlePredictAndSave} className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setCategory('Residential')}
                  className={`p-4 rounded-xl border text-left flex items-center gap-3 ${
                    category === 'Residential'
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <Home className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="text-sm font-bold">Residential</p>
                    <p className="text-xs text-slate-500">Domestic meter</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setCategory('Commercial')}
                  className={`p-4 rounded-xl border text-left flex items-center gap-3 ${
                    category === 'Commercial'
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <Building2 className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="text-sm font-bold">Commercial</p>
                    <p
                      className={`text-xs ${
                        category === 'Commercial' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Business / Shop
                    </p>
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pred-units" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Expected Electricity Units (kWh) *
                  </label>
                  <input
                    id="pred-units"
                    type="number"
                    min="1"
                    step="any"
                    value={unitsInput}
                    onChange={(e) => setUnitsInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label htmlFor="pred-extra" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Additional Charges (Rs.)
                  </label>
                  <input
                    id="pred-extra"
                    type="number"
                    min="0"
                    step="any"
                    value={additionalCharges}
                    onChange={(e) => setAdditionalCharges(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <p className="block text-xs font-semibold text-slate-700 mb-2">
                  Applicable {category} Rate Schedule from Firestore
                </p>
                {categoryRates.length === 0 ? (
                  <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    Rate Not Available in Firestore catalog for {category} yet. Ask an Admin to
                    initialize the PKR catalog, or enter any rate in the Electricity Calculator.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {categoryRates.map((rate) => {
                      const active = chosenRate?.id === rate.id;
                      return (
                        <button
                          key={rate.id}
                          type="button"
                          onClick={() => setSelectedRateId(rate.id)}
                          className={`w-full p-3.5 rounded-lg border text-left flex items-center justify-between gap-4 transition-colors ${
                            active
                              ? 'border-emerald-600 bg-emerald-50/60'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{rate.tierName}</p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {rate.minUnits}–{rate.maxUnits} kWh · Fixed {formatPKR(rate.fixedCharge)} ·
                              Tax {rate.taxPercentage}%
                            </p>
                          </div>
                          <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums shrink-0">
                            {formatPKR(rate.perUnitRate)} / kWh
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={saving || !chosenRate}
                className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
              >
                <TrendingUp className="w-4 h-4" />
                <span>{saving ? 'Predicting & Saving...' : 'Run & Save Prediction'}</span>
              </button>
            </form>

            <div className="lg:col-span-5">
              <div className="bg-slate-900 text-white rounded-xl p-6 space-y-4">
                <p className="text-xs font-semibold text-emerald-400">ESTIMATED BILL RESULT</p>
                {predictionBill ? (
                  <>
                    <div className="flex items-center gap-2 text-sm text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Saved to Firestore ({predictionBill.billRef})</span>
                    </div>
                    <div className="space-y-2.5 text-sm pt-2 border-t border-slate-800">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Units Consumed</span>
                        <span className="font-mono tabular-nums">
                          {predictionBill.units.toLocaleString()} kWh
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Per-Unit Rate</span>
                        <span className="font-mono tabular-nums">
                          {formatPKR(predictionBill.perUnitRate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Base Charges</span>
                        <span className="font-mono tabular-nums">
                          {formatPKR(predictionBill.baseCharges)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Additional (Fixed + Tax + Extra)</span>
                        <span className="font-mono tabular-nums">
                          {formatPKR(
                            predictionBill.fixedCharges +
                              predictionBill.taxCharges +
                              predictionBill.additionalCharges
                          )}
                        </span>
                      </div>
                    </div>
                    <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-300">
                        Estimated Total Amount
                      </span>
                      <span className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                        {formatPKR(predictionBill.totalAmount)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSlip(predictionBill)}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2"
                    >
                      <Receipt className="w-4 h-4" />
                      <span>View &amp; Print Bill Slip</span>
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-slate-400 py-8">
                    Select a {category} tariff schedule and click Run &amp; Save Prediction to
                    generate an itemized PKR estimate.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <BillSlipModal
        bill={activeSlip}
        settings={settings}
        onClose={() => setActiveSlip(null)}
      />
    </DashboardLayout>
  );
};
