import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Calculator,
  CheckCircle2,
  Home,
  Receipt,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { DashboardLayout, PublicLayout } from '../../components/Layout';
import { BillSlipModal } from '../../components/BillSlipModal';
import { useAuth } from '../../context/AuthContext';
import {
  formatPKR,
  generateBillRef,
  validateCalculatorConditions,
} from '../../lib/validation';
import { createBillRecord, listElectricityRates } from '../../services/firestoreService';
import { BillRecord, ConsumerCategory, ElectricityRate } from '../../types';

const FALLBACK_RESIDENTIAL_SUGGESTIONS = [
  { label: 'Lifeline Suggested', rate: 13.84 },
  { label: 'Standard Domestic', rate: 22.95 },
  { label: 'Mid-Tier Domestic', rate: 34.26 },
  { label: 'Peak Domestic', rate: 47.2 },
];

const FALLBACK_COMMERCIAL_SUGGESTIONS = [
  { label: 'Shop / A2 Single-Phase', rate: 46.5 },
  { label: 'Standard Commercial', rate: 58.9 },
  { label: 'Heavy 3-Phase Peak', rate: 66.4 },
];

export const ElectricityCalculatorPage: React.FC = () => {
  const { firebaseUser, profile, settings } = useAuth();
  const [searchParams] = useSearchParams();
  const initialCat = searchParams.get('category');

  const [category, setCategory] = useState<ConsumerCategory | ''>(
    initialCat === 'Commercial' || initialCat === 'Residential'
      ? initialCat
      : profile?.preferredCategory || 'Residential'
  );
  const [unitsRaw, setUnitsRaw] = useState('250');
  const [suggestedRateRaw, setSuggestedRateRaw] = useState('34.26');
  const [fixedChargeRaw, setFixedChargeRaw] = useState(
    String(settings.defaultFixedChargeResidential)
  );
  const [taxPctRaw, setTaxPctRaw] = useState(String(settings.defaultTaxPercentage));
  const [additionalChargesRaw, setAdditionalChargesRaw] = useState('0');
  const [billingDate, setBillingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  const [catalogRates, setCatalogRates] = useState<ElectricityRate[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBill, setSavedBill] = useState<BillRecord | null>(null);
  const [activeSlip, setActiveSlip] = useState<BillRecord | null>(null);
  const [previewResult, setPreviewResult] = useState<{
    units: number;
    perUnitRate: number;
    baseCharges: number;
    fixedCharges: number;
    taxCharges: number;
    additionalCharges: number;
    totalAmount: number;
  } | null>(null);

  useEffect(() => {
    listElectricityRates(true)
      .then((data) => setCatalogRates(data))
      .catch(() => {});
  }, []);

  // Sync default fixed charges when category switches
  const handleSelectCategory = (nextCat: ConsumerCategory) => {
    setCategory(nextCat);
    setFixedChargeRaw(
      String(
        nextCat === 'Commercial'
          ? settings.defaultFixedChargeCommercial
          : settings.defaultFixedChargeResidential
      )
    );
    const firstMatching = catalogRates.find((r) => r.category === nextCat);
    if (firstMatching) {
      setSuggestedRateRaw(String(firstMatching.perUnitRate));
    } else {
      setSuggestedRateRaw(nextCat === 'Commercial' ? '58.9' : '34.26');
    }
    setError(null);
  };

  const validation = validateCalculatorConditions({
    unitsRaw,
    category,
    rateRaw: suggestedRateRaw,
    billingDate,
  });

  const residentialPresets = catalogRates.filter((r) => r.category === 'Residential');
  const commercialPresets = catalogRates.filter((r) => r.category === 'Commercial');

  const handleCalculateAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!validation.passed) {
      setError(validation.errorMessage || 'Please complete all required calculator conditions.');
      return;
    }

    const units = Number(unitsRaw);
    const perUnitRate = Number(suggestedRateRaw);
    const fixedCharges = Math.max(0, Number(fixedChargeRaw) || 0);
    const taxPct = Math.max(0, Math.min(100, Number(taxPctRaw) || 0));
    const additionalCharges = Math.max(0, Number(additionalChargesRaw) || 0);

    const baseCharges = Number((units * perUnitRate).toFixed(2));
    const taxCharges = Number(((baseCharges * taxPct) / 100).toFixed(2));
    const totalAmount = Number(
      (baseCharges + fixedCharges + taxCharges + additionalCharges).toFixed(2)
    );

    setPreviewResult({
      units,
      perUnitRate,
      baseCharges,
      fixedCharges,
      taxCharges,
      additionalCharges,
      totalAmount,
    });

    if (!firebaseUser || !profile) {
      // Allow public visitors to preview calculation cleanly and prompt to sign in to save
      return;
    }

    setSaving(true);
    try {
      const created = await createBillRecord({
        billRef: generateBillRef(),
        userId: firebaseUser.uid,
        customerName: profile.fullName,
        customerEmail: profile.email,
        category: category as ConsumerCategory,
        billingDate,
        billingMonth: billingDate.slice(0, 7),
        units,
        perUnitRate,
        rateSource: 'Suggested Custom Rate',
        rateName: `${category} Custom Suggested Rate`,
        baseCharges,
        fixedCharges,
        taxCharges,
        additionalCharges,
        totalAmount,
        notes: notes.trim(),
      });
      setSavedBill(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save calculation to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const content = (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              Custom Suggested Rate Calculator (PKR)
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              Residential &amp; Commercial Electricity Calculator
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Choose your meter category separately and enter your own suggested PKR/kWh unit rate
              or tap a quick reference rate below.
            </p>
          </div>
          {!firebaseUser && (
            <Link
              to="/login"
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              Sign In to Save Bills
            </Link>
          )}
        </div>

        {/* Separate Residential vs Commercial Meter Selector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <button
            type="button"
            onClick={() => handleSelectCategory('Residential')}
            className={`text-left p-5 rounded-xl border transition-colors ${
              category === 'Residential'
                ? 'bg-emerald-50/70 border-emerald-600 ring-1 ring-emerald-600'
                : 'bg-slate-50 border-slate-200 hover:bg-white'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2.5">
                <Home
                  className={`w-5 h-5 ${
                    category === 'Residential' ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                />
                <span className="font-bold text-slate-900">Residential Meter</span>
              </div>
              <span className="text-xs font-semibold text-emerald-700">
                {category === 'Residential' ? 'Selected' : 'Select'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Domestic household connections · Default fixed charge:{' '}
              {formatPKR(settings.defaultFixedChargeResidential)}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(residentialPresets.length > 0
                ? residentialPresets.map((r) => ({ label: r.tierName.split('(')[0].trim(), rate: r.perUnitRate }))
                : FALLBACK_RESIDENTIAL_SUGGESTIONS
              ).map((preset, idx) => (
                <span
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (category !== 'Residential') handleSelectCategory('Residential');
                    setSuggestedRateRaw(String(preset.rate));
                  }}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-md text-xs font-mono text-slate-700 hover:border-emerald-500 cursor-pointer tabular-nums"
                >
                  Rs. {preset.rate}
                </span>
              ))}
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectCategory('Commercial')}
            className={`text-left p-5 rounded-xl border transition-colors ${
              category === 'Commercial'
                ? 'bg-slate-900 text-white border-slate-900 ring-1 ring-slate-900'
                : 'bg-slate-50 border-slate-200 hover:bg-white'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2.5">
                <Building2
                  className={`w-5 h-5 ${
                    category === 'Commercial' ? 'text-emerald-400' : 'text-slate-600'
                  }`}
                />
                <span className="font-bold">Commercial Meter</span>
              </div>
              <span
                className={`text-xs font-semibold ${
                  category === 'Commercial' ? 'text-emerald-400' : 'text-slate-600'
                }`}
              >
                {category === 'Commercial' ? 'Selected' : 'Select'}
              </span>
            </div>
            <p
              className={`text-xs mb-3 ${
                category === 'Commercial' ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              Shops, offices &amp; 3-phase connections · Default fixed charge:{' '}
              {formatPKR(settings.defaultFixedChargeCommercial)}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(commercialPresets.length > 0
                ? commercialPresets.map((r) => ({ label: r.tierName.split('(')[0].trim(), rate: r.perUnitRate }))
                : FALLBACK_COMMERCIAL_SUGGESTIONS
              ).map((preset, idx) => (
                <span
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (category !== 'Commercial') handleSelectCategory('Commercial');
                    setSuggestedRateRaw(String(preset.rate));
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono cursor-pointer tabular-nums border ${
                    category === 'Commercial'
                      ? 'bg-slate-800 border-slate-700 text-emerald-300 hover:border-emerald-400'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-500'
                  }`}
                >
                  Rs. {preset.rate}
                </span>
              ))}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Calculator Form */}
          <form onSubmit={handleCalculateAndSave} className="lg:col-span-7 space-y-5" noValidate>
            {error && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="calc-units" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Electricity Units (kWh) *
                </label>
                <input
                  id="calc-units"
                  type="number"
                  step="any"
                  min="0"
                  value={unitsRaw}
                  onChange={(e) => setUnitsRaw(e.target.value)}
                  placeholder="e.g. 250"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label htmlFor="calc-rate" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Your Suggested Rate (PKR / kWh) *
                </label>
                <input
                  id="calc-rate"
                  type="number"
                  step="0.01"
                  min="0"
                  value={suggestedRateRaw}
                  onChange={(e) => setSuggestedRateRaw(e.target.value)}
                  placeholder="e.g. 34.26"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="calc-fixed" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Fixed Meter Charge (Rs.)
                </label>
                <input
                  id="calc-fixed"
                  type="number"
                  min="0"
                  step="any"
                  value={fixedChargeRaw}
                  onChange={(e) => setFixedChargeRaw(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label htmlFor="calc-tax" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Estimated Tax / FPA (%)
                </label>
                <input
                  id="calc-tax"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={taxPctRaw}
                  onChange={(e) => setTaxPctRaw(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label htmlFor="calc-extra" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Additional Charges (Rs.)
                </label>
                <input
                  id="calc-extra"
                  type="number"
                  min="0"
                  step="any"
                  value={additionalChargesRaw}
                  onChange={(e) => setAdditionalChargesRaw(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="calc-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Billing Date *
                </label>
                <input
                  id="calc-date"
                  type="date"
                  value={billingDate}
                  onChange={(e) => setBillingDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label htmlFor="calc-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Meter / Feeder Notes (Optional)
                </label>
                <input
                  id="calc-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Farid Town Feeder, AC load"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            {/* Live 4-Condition YES / NO Verification Matrix */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <p className="font-semibold text-slate-800 mb-1">
                Validation Gate Checks (Live YES / NO):
              </p>
              {[
                { label: 'Condition 1: Electricity units entered?', ok: validation.conditions.unitsEntered },
                { label: 'Condition 2: Units greater than zero?', ok: validation.conditions.unitsPositive },
                { label: 'Condition 3: Consumer category selected?', ok: validation.conditions.categorySelected },
                { label: 'Condition 4: Suggested PKR rate available (> 0)?', ok: validation.conditions.rateAvailable },
              ].map((c, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span className="text-slate-700">{c.label}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono font-semibold ${
                      c.ok ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {c.ok ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> YES
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" /> NO
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
            >
              <Calculator className="w-4 h-4" />
              <span>
                {saving
                  ? 'Saving to Firestore...'
                  : firebaseUser
                    ? 'Calculate & Save Estimated Bill'
                    : 'Calculate Estimated Bill Preview'}
              </span>
            </button>
          </form>

          {/* Result Panel */}
          <div className="lg:col-span-5">
            <div className="bg-slate-900 text-white rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-400">ESTIMATED BILL</p>
                  <h3 className="text-lg font-bold mt-0.5">
                    {category || 'Select Category'} Breakdown
                  </h3>
                </div>
                <span className="font-mono text-xs text-slate-400">PKR</span>
              </div>

              {previewResult ? (
                <>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Total Units Consumed</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {previewResult.units.toLocaleString()} kWh
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Per-Unit Suggested Rate</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatPKR(previewResult.perUnitRate)} / kWh
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Base Charges (Units × Rate)</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatPKR(previewResult.baseCharges)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Fixed Meter Charges</span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(previewResult.fixedCharges)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Estimated Taxes &amp; FPA</span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(previewResult.taxCharges)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Additional Charges</span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(previewResult.additionalCharges)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-300">
                      Estimated Total Amount
                    </span>
                    <span className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                      {formatPKR(previewResult.totalAmount)}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-800 text-xs text-slate-300 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Clearly labeled as an <strong>ESTIMATED BILL</strong> — not an official
                      utility bill.
                    </span>
                  </div>

                  {savedBill ? (
                    <button
                      type="button"
                      onClick={() => setActiveSlip(savedBill)}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
                    >
                      <Receipt className="w-4 h-4" />
                      <span>Open Printable Slip &amp; PDF ({savedBill.billRef})</span>
                    </button>
                  ) : (
                    <Link
                      to="/login"
                      className="block text-center w-full py-2.5 px-4 bg-white text-slate-900 text-sm font-semibold rounded-lg hover:bg-slate-100"
                    >
                      Sign In to Save &amp; Print Official Slip
                    </Link>
                  )}
                </>
              ) : (
                <div className="py-10 text-center text-sm text-slate-400">
                  <p>Enter units and your suggested PKR rate, then click Calculate to preview.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <BillSlipModal
        bill={activeSlip}
        settings={settings}
        onClose={() => setActiveSlip(null)}
      />
    </div>
  );

  if (firebaseUser) {
    return (
      <DashboardLayout mode="user" title="Electricity Calculator">
        {content}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">{content}</div>
    </PublicLayout>
  );
};
