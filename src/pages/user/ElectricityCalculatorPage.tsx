import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Calculator,
  CheckCircle2,
  Home,
  Lightbulb,
  Plus,
  Receipt,
  ShieldAlert,
  Sliders,
  Trash2,
  Wallet,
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

interface AppliancePreset {
  id: string;
  name: string;
  watts: number;
  defaultHoursPerDay: number;
  guidance: string;
}

interface SelectedAppliance {
  rowId: string;
  name: string;
  watts: number;
  qty: number;
  hoursPerDay: number;
  guidance: string;
}

const APPLIANCE_CATALOG: AppliancePreset[] = [
  {
    id: 'acdc_fan',
    name: 'AC/DC Inverter Fan',
    watts: 30,
    defaultHoursPerDay: 12,
    guidance: 'Modern AC/DC ceiling fans consume only ~0.03 units/hr (vs 0.08 units/hr for old fans).',
  },
  {
    id: 'std_fan',
    name: 'Standard Ceiling Fan',
    watts: 80,
    defaultHoursPerDay: 12,
    guidance: 'Older AC induction fan uses ~0.08 units/hr. Upgrading to AC/DC saves ~62% fan power.',
  },
  {
    id: 'room_cooler',
    name: 'Room Air Cooler',
    watts: 180,
    defaultHoursPerDay: 8,
    guidance: 'Evaporative air cooler draws ~0.18 units/hr — a low-cost alternative to ACs.',
  },
  {
    id: 'inverter_ac',
    name: '1.5 Ton Inverter AC',
    watts: 1200,
    defaultHoursPerDay: 6,
    guidance: 'Runs at ~1.20 units/hr average at 26°C; lowers draw by ~35% after room cools.',
  },
  {
    id: 'non_inv_ac',
    name: '1.5 Ton Non-Inverter AC',
    watts: 1800,
    defaultHoursPerDay: 6,
    guidance: 'Fixed-speed compressor draws ~1.80 units/hr continuously during peak hours.',
  },
  {
    id: 'fridge',
    name: 'Inverter Refrigerator',
    watts: 140,
    defaultHoursPerDay: 16,
    guidance: 'Averages ~0.14 units/hr across daily compressor duty cycles (~2.2 kWh/day).',
  },
  {
    id: 'lights_tv',
    name: 'LED Lights & TV Load',
    watts: 100,
    defaultHoursPerDay: 6,
    guidance: '5–6 LED bulbs + Smart TV draw roughly 0.10 units/hr combined.',
  },
  {
    id: 'water_motor',
    name: 'Water Pump / Motor (1 HP)',
    watts: 750,
    defaultHoursPerDay: 1,
    guidance: 'Draws ~0.75 units/hr. Operate outside evening peak tariff hours (6–10 PM).',
  },
  {
    id: 'iron',
    name: 'Electric Iron',
    watts: 1000,
    defaultHoursPerDay: 0.5,
    guidance: 'Draws ~1.00 unit/hr. Ironing clothes in a single batch avoids repeated reheating.',
  },
  {
    id: 'washing_machine',
    name: 'Washing Machine',
    watts: 500,
    defaultHoursPerDay: 1,
    guidance: 'Draws ~0.50 units/hr on standard cycle; run full loads in morning hours.',
  },
];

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
  const [monthlyBudgetRaw, setMonthlyBudgetRaw] = useState('15000');
  const [billingDate, setBillingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  // Appliance-by-appliance estimator state
  const [selectedAppliances, setSelectedAppliances] = useState<SelectedAppliance[]>([
    {
      rowId: 'app_init_1',
      name: 'AC/DC Inverter Fan',
      watts: 30,
      qty: 3,
      hoursPerDay: 12,
      guidance: APPLIANCE_CATALOG[0].guidance,
    },
    {
      rowId: 'app_init_2',
      name: 'LED Lights & TV Load',
      watts: 100,
      qty: 1,
      hoursPerDay: 6,
      guidance: APPLIANCE_CATALOG[6].guidance,
    },
    {
      rowId: 'app_init_3',
      name: '1.5 Ton Inverter AC',
      watts: 1200,
      qty: 1,
      hoursPerDay: 5,
      guidance: APPLIANCE_CATALOG[3].guidance,
    },
  ]);
  const [daysInMonth, setDaysInMonth] = useState('30');
  const [customAppName, setCustomAppName] = useState('');
  const [customAppWatts, setCustomAppWatts] = useState('');
  const [customAppHours, setCustomAppHours] = useState('4');
  const [applianceMsg, setApplianceMsg] = useState<string | null>(null);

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
    monthlyBudget?: number;
    budgetRemaining?: number;
    taxPct: number;
  } | null>(null);

  useEffect(() => {
    listElectricityRates(true)
      .then((data) => setCatalogRates(data))
      .catch(() => {});
  }, []);

  const daysCount = Math.max(1, Math.min(31, Number(daysInMonth) || 30));

  const applianceStats = useMemo(() => {
    const itemsWithUnits = selectedAppliances.map((item) => {
      const unitsPerHourPerUnit = item.watts / 1000;
      const dailyUnits = (item.watts * item.qty * item.hoursPerDay) / 1000;
      const monthlyUnits = dailyUnits * daysCount;
      return {
        ...item,
        unitsPerHour: unitsPerHourPerUnit * item.qty,
        dailyUnits,
        monthlyUnits,
      };
    });
    const totalDailyUnits = itemsWithUnits.reduce((acc, i) => acc + i.dailyUnits, 0);
    const totalMonthlyUnits = itemsWithUnits.reduce((acc, i) => acc + i.monthlyUnits, 0);
    return {
      items: itemsWithUnits,
      totalDailyUnits: Number(totalDailyUnits.toFixed(2)),
      totalMonthlyUnits: Number(totalMonthlyUnits.toFixed(1)),
    };
  }, [selectedAppliances, daysCount]);

  const buildApplianceSummary = (): string => {
    if (applianceStats.items.length === 0) return '';
    const parts = applianceStats.items.map(
      (i) => `${i.qty}x ${i.name} (${i.watts}W, ${i.hoursPerDay}h/d)`
    );
    const summary = `${parts.join(', ')} · ${applianceStats.totalDailyUnits} kWh/day`;
    return summary.slice(0, 500);
  };

  const handleAddPresetAppliance = (preset: AppliancePreset) => {
    setApplianceMsg(null);
    const existing = selectedAppliances.find((a) => a.name === preset.name && a.watts === preset.watts);
    if (existing) {
      setSelectedAppliances((prev) =>
        prev.map((a) => (a.rowId === existing.rowId ? { ...a, qty: a.qty + 1 } : a))
      );
      return;
    }
    setSelectedAppliances((prev) => [
      ...prev,
      {
        rowId: `app_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: preset.name,
        watts: preset.watts,
        qty: 1,
        hoursPerDay: preset.defaultHoursPerDay,
        guidance: preset.guidance,
      },
    ]);
  };

  const handleAddCustomAppliance = () => {
    const cleanName = customAppName.trim();
    const wattsNum = Number(customAppWatts);
    const hoursNum = Number(customAppHours);
    if (!cleanName || !Number.isFinite(wattsNum) || wattsNum <= 0 || wattsNum > 20000) {
      setApplianceMsg('Enter a valid appliance name and wattage (1–20,000 W).');
      return;
    }
    const clampedHours = Number.isFinite(hoursNum) ? Math.max(0.25, Math.min(24, hoursNum)) : 4;
    setSelectedAppliances((prev) => [
      ...prev,
      {
        rowId: `app_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName.slice(0, 60),
        watts: wattsNum,
        qty: 1,
        hoursPerDay: clampedHours,
        guidance: `Consumes ${(wattsNum / 1000).toFixed(2)} units/hr per appliance.`,
      },
    ]);
    setCustomAppName('');
    setCustomAppWatts('');
    setCustomAppHours('4');
    setApplianceMsg(null);
  };

  const handleApplyApplianceUnits = () => {
    if (applianceStats.totalMonthlyUnits <= 0) {
      setApplianceMsg('Add at least one appliance with running hours above 0.');
      return;
    }
    setUnitsRaw(String(Math.round(applianceStats.totalMonthlyUnits)));
    setApplianceMsg(
      `Applied ${Math.round(applianceStats.totalMonthlyUnits)} monthly kWh (${applianceStats.totalDailyUnits} kWh/day) to the bill calculator.`
    );
  };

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

  // Dynamic appliance & budget saving recommendations
  const smartSavingRecommendations = useMemo(() => {
    const rate = Number(suggestedRateRaw) || 34.26;
    const taxPct = Math.max(0, Math.min(100, Number(taxPctRaw) || 0));
    const effectivePerUnitCost = rate * (1 + taxPct / 100);
    const tips: Array<{ title: string; detail: string; monthlyPkrSaved: number }> = [];

    const sortedByLoad = [...applianceStats.items].sort((a, b) => b.monthlyUnits - a.monthlyUnits);

    sortedByLoad.forEach((item) => {
      if (item.name.toLowerCase().includes('standard ceiling fan') && item.watts >= 60) {
        const savedUnitsPerMonth = ((item.watts - 30) * item.qty * item.hoursPerDay * daysCount) / 1000;
        const savedPkr = Math.round(savedUnitsPerMonth * effectivePerUnitCost);
        if (savedPkr > 0) {
          tips.push({
            title: `Switch ${item.qty}x ${item.name} to AC/DC Inverter Fan (30W)`,
            detail: `Saves ${(item.watts - 30) / 1000} kWh/hr per fan — ${savedUnitsPerMonth.toFixed(1)} kWh fewer per month.`,
            monthlyPkrSaved: savedPkr,
          });
        }
      }

      if (item.hoursPerDay >= 2 && item.monthlyUnits >= 15) {
        const cutHours = item.hoursPerDay >= 6 ? 2 : 1;
        const savedUnits = ((item.watts * item.qty * cutHours) / 1000) * daysCount;
        const savedPkr = Math.round(savedUnits * effectivePerUnitCost);
        if (savedPkr >= 100) {
          tips.push({
            title: `Reduce ${item.name} by ${cutHours} hr${cutHours > 1 ? 's' : ''}/day (from ${item.hoursPerDay}h to ${Math.max(0.5, item.hoursPerDay - cutHours)}h)`,
            detail: `Cuts ${savedUnits.toFixed(1)} kWh/month from your highest load schedule.`,
            monthlyPkrSaved: savedPkr,
          });
        }
      }
    });

    if (tips.length === 0) {
      const targetCutUnits = Math.max(10, Math.round((Number(unitsRaw) || 200) * 0.15));
      tips.push({
        title: 'Reduce cooling & peak-hour loads by ~15%',
        detail: `Shaving ${targetCutUnits} kWh during 6 PM – 10 PM lowers both energy cost and tax slabs.`,
        monthlyPkrSaved: Math.round(targetCutUnits * effectivePerUnitCost),
      });
    }

    return tips.slice(0, 4);
  }, [applianceStats.items, daysCount, suggestedRateRaw, taxPctRaw, unitsRaw]);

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

    const parsedBudget =
      monthlyBudgetRaw.trim() !== '' && Number.isFinite(Number(monthlyBudgetRaw))
        ? Math.max(0, Number(monthlyBudgetRaw))
        : undefined;
    const budgetRemaining =
      parsedBudget !== undefined ? Number((parsedBudget - totalAmount).toFixed(2)) : undefined;

    setPreviewResult({
      units,
      perUnitRate,
      baseCharges,
      fixedCharges,
      taxCharges,
      additionalCharges,
      totalAmount,
      monthlyBudget: parsedBudget,
      budgetRemaining,
      taxPct,
    });

    if (!firebaseUser || !profile) {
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
        ...(parsedBudget !== undefined ? { monthlyBudget: parsedBudget } : {}),
        ...(budgetRemaining !== undefined ? { budgetRemaining } : {}),
        ...(buildApplianceSummary() ? { applianceSummary: buildApplianceSummary() } : {}),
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
      {/* Appliance-by-Appliance Load Estimator Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              Step 1 · Appliance-Wise Daily &amp; Monthly Unit Estimator
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 flex items-center gap-2">
              <Sliders className="w-5 h-5 text-emerald-600" />
              Estimate Units from Your Appliances (Fan, Cooler, AC, Motor)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Select appliances to see 1-day and monthly kWh consumption with realistic hourly unit
              suggestions (e.g., modern AC/DC fans use only 0.03 units/hr).
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <p className="text-xs text-slate-500">1-Day Estimate</p>
              <p className="text-base font-bold font-mono text-slate-900 tabular-nums">
                {applianceStats.totalDailyUnits} kWh
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div className="text-right">
              <p className="text-xs text-slate-500">{daysCount}-Day Total</p>
              <p className="text-base font-bold font-mono text-emerald-700 tabular-nums">
                {Math.round(applianceStats.totalMonthlyUnits)} kWh
              </p>
            </div>
          </div>
        </div>

        {/* Quick Appliance Suggestions Bar */}
        <div className="mb-5">
          <p className="text-xs font-semibold text-slate-700 mb-2">
            Tap to add Pakistani household appliances (includes hourly kWh rate):
          </p>
          <div className="flex flex-wrap gap-2">
            {APPLIANCE_CATALOG.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleAddPresetAppliance(preset)}
                title={preset.guidance}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-400 rounded-lg text-xs font-medium text-slate-800 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                <span>{preset.name}</span>
                <span className="font-mono text-slate-500">
                  ({(preset.watts / 1000).toFixed(2)} u/hr)
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Appliances List */}
        {applianceStats.items.length > 0 ? (
          <div className="overflow-x-auto border border-slate-200 rounded-xl mb-5">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Appliance &amp; Guidance</th>
                  <th className="py-2.5 px-3 font-semibold">Watts</th>
                  <th className="py-2.5 px-3 font-semibold">Qty</th>
                  <th className="py-2.5 px-3 font-semibold">Hours / Day</th>
                  <th className="py-2.5 px-3 font-semibold text-right">1-Day kWh</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{daysCount}-Day kWh</th>
                  <th className="py-2.5 px-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applianceStats.items.map((item) => (
                  <tr key={item.rowId} className="hover:bg-slate-50/60">
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{item.guidance}</p>
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min="1"
                        max="20000"
                        value={item.watts}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value) || 0);
                          setSelectedAppliances((prev) =>
                            prev.map((a) => (a.rowId === item.rowId ? { ...a, watts: v } : a))
                          );
                        }}
                        className="w-20 px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={item.qty}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value) || 1);
                          setSelectedAppliances((prev) =>
                            prev.map((a) => (a.rowId === item.rowId ? { ...a, qty: v } : a))
                          );
                        }}
                        className="w-16 px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min="0"
                        max="24"
                        step="0.5"
                        value={item.hoursPerDay}
                        onChange={(e) => {
                          const v = Math.max(0, Math.min(24, Number(e.target.value) || 0));
                          setSelectedAppliances((prev) =>
                            prev.map((a) => (a.rowId === item.rowId ? { ...a, hoursPerDay: v } : a))
                          );
                        }}
                        className="w-18 px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                      {item.dailyUnits.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {item.monthlyUnits.toFixed(1)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedAppliances((prev) => prev.filter((a) => a.rowId !== item.rowId))
                        }
                        aria-label={`Remove ${item.name}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 mb-5">
            No appliances selected. Tap any appliance above or add your own custom wattage below.
          </div>
        )}

        {/* Custom Appliance & Apply Action Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Custom Appliance
              </label>
              <input
                type="text"
                value={customAppName}
                onChange={(e) => setCustomAppName(e.target.value)}
                placeholder="e.g. Dispenser"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Watts (W)
              </label>
              <input
                type="number"
                min="1"
                value={customAppWatts}
                onChange={(e) => setCustomAppWatts(e.target.value)}
                placeholder="e.g. 450"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Hours / Day
              </label>
              <input
                type="number"
                min="0.5"
                max="24"
                step="0.5"
                value={customAppHours}
                onChange={(e) => setCustomAppHours(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleAddCustomAppliance}
                className="w-full px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                + Add Custom
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="calc-days" className="text-xs font-semibold text-slate-700">
                Billing Days:
              </label>
              <input
                id="calc-days"
                type="number"
                min="1"
                max="31"
                value={daysInMonth}
                onChange={(e) => setDaysInMonth(e.target.value)}
                className="w-16 px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyApplianceUnits}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              <Calculator className="w-3.5 h-3.5" />
              Apply {Math.round(applianceStats.totalMonthlyUnits)} kWh to Bill Calculator
            </button>
          </div>
        </div>

        {applianceMsg && (
          <div className="mt-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {applianceMsg}
          </div>
        )}
      </div>

      {/* Main Custom Rate & Budget Calculator */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              Step 2 · Custom Suggested Rate &amp; Monthly Budget Planner (PKR)
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              Residential &amp; Commercial Electricity Calculator
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Choose your meter category, enter your units and monthly budget, and check your
              remaining balance plus appliance-level saving tips.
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
                ? residentialPresets.map((r) => ({
                    label: r.tierName.split('(')[0].trim(),
                    rate: r.perUnitRate,
                  }))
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
                ? commercialPresets.map((r) => ({
                    label: r.tierName.split('(')[0].trim(),
                    rate: r.perUnitRate,
                  }))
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                  Suggested Rate (PKR/kWh) *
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

              <div>
                <label htmlFor="calc-budget" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Monthly Budget (PKR)
                </label>
                <input
                  id="calc-budget"
                  type="number"
                  step="any"
                  min="0"
                  value={monthlyBudgetRaw}
                  onChange={(e) => setMonthlyBudgetRaw(e.target.value)}
                  placeholder="e.g. 15000"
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

          {/* Result Panel & Budget Savings Planner */}
          <div className="lg:col-span-5 space-y-4">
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

                  {/* Budget vs Bill Balance Card */}
                  {previewResult.monthlyBudget !== undefined &&
                    previewResult.budgetRemaining !== undefined && (
                      <div
                        className={`p-4 rounded-xl border ${
                          previewResult.budgetRemaining >= 0
                            ? 'bg-emerald-950/60 border-emerald-700'
                            : 'bg-amber-950/60 border-amber-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                            <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                            Your Monthly Budget
                          </span>
                          <span className="font-mono tabular-nums text-white">
                            {formatPKR(previewResult.monthlyBudget)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">
                            {previewResult.budgetRemaining >= 0
                              ? 'Remaining Balance (Savings)'
                              : 'Over Budget Deficit'}
                          </span>
                          <span
                            className={`text-base font-bold font-mono tabular-nums ${
                              previewResult.budgetRemaining >= 0
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }`}
                          >
                            {previewResult.budgetRemaining >= 0 ? '+' : '-'}
                            {formatPKR(Math.abs(previewResult.budgetRemaining))}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-1.5">
                          {previewResult.budgetRemaining >= 0
                            ? `After paying your estimated bill, you retain ${formatPKR(previewResult.budgetRemaining)} inside your monthly budget.`
                            : `Your estimated bill exceeds your budget by ${formatPKR(Math.abs(previewResult.budgetRemaining))}. Use the appliance reduction tips below to bring it down.`}
                        </p>
                      </div>
                    )}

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
                  <p>Enter units, budget, and suggested PKR rate, then click Calculate to preview.</p>
                </div>
              )}
            </div>

            {/* Targeted Appliance & Budget Saving Tips */}
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-emerald-700" />
                <h4 className="text-sm font-bold text-slate-900">
                  Personalized Appliance Saving Suggestions
                </h4>
              </div>
              <div className="space-y-2.5">
                {smartSavingRecommendations.map((tip, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-white border border-emerald-200/80 rounded-lg text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-900">{tip.title}</p>
                      <span className="font-mono font-bold text-emerald-700 shrink-0 tabular-nums">
                        Save ~{formatPKR(tip.monthlyPkrSaved)}/mo
                      </span>
                    </div>
                    <p className="text-slate-600 mt-1">{tip.detail}</p>
                  </div>
                ))}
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
