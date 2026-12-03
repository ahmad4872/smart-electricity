import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Home,
  Printer,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { PublicLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { listElectricityRates } from '../../services/firestoreService';
import { ElectricityRate } from '../../types';
import { formatPKR } from '../../lib/validation';

export const HomePage: React.FC = () => {
  const { firebaseUser, settings } = useAuth();
  const [rates, setRates] = useState<ElectricityRate[]>([]);
  const [loadingRates, setLoadingRates] = useState(true);

  useEffect(() => {
    let active = true;
    listElectricityRates(true)
      .then((data) => {
        if (active) setRates(data);
      })
      .catch(() => {
        // Fallback cleanly to empty state
      })
      .finally(() => {
        if (active) setLoadingRates(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const residentialRates = rates.filter((r) => r.category === 'Residential');
  const commercialRates = rates.filter((r) => r.category === 'Commercial');

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 mb-4">
                <span>Pakistan PKR Tariff Engine</span>
                <span aria-hidden="true">·</span>
                <span>{settings.feederRegion}</span>
              </div>
              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-tight mb-5"
                style={{ textWrap: 'balance' }}
              >
                Predict residential and commercial electricity bills in PKR before the meter reads.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed mb-8 max-w-xl">
                Calculate estimated electricity costs with your own suggested per-unit rate or
                schedule guidelines, track monthly kWh variance, and export printable PDF bill slips
                for planning.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  to={firebaseUser ? '/user/calculator' : '/signup'}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{firebaseUser ? 'Open Bill Calculator' : 'Create Consumer Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/user/calculator"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Calculator className="w-4 h-4 text-emerald-600" />
                  <span>Try PKR Calculator</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_energy_grid_1796313040355.jpg"
                  alt="Modern solar-assisted electrical substation and commercial operations complex"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/15 to-transparent flex items-end p-6">
                  <div className="text-white">
                    <p className="text-xs text-emerald-300 font-medium">
                      Residential &amp; Commercial Metering
                    </p>
                    <p className="text-base font-semibold mt-0.5">
                      Real-time Firestore rate sync · Printable PKR bill slips
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column full-width KPI strip below hero split */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-slate-500 font-medium">Billing Currency</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                PKR (Rs.)
              </p>
              <p className="text-xs text-slate-500 mt-1">Pakistan meter schedules</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Meter Categories</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                2 Tracks
              </p>
              <p className="text-xs text-slate-500 mt-1">Separate Residential &amp; Commercial</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Slip &amp; Export</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                PDF + Print
              </p>
              <p className="text-xs text-slate-500 mt-1">Isolated single-slip printing</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Feeder Helpline</p>
              <p className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1 font-mono tabular-nums">
                {settings.customerHelpline}
              </p>
              <p className="text-xs text-slate-500 mt-1">Sahiwal operations desk</p>
            </div>
          </div>
        </div>
      </section>

      {/* Separate Residential vs Commercial PKR Tariff Overview */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold text-emerald-700 mb-1">
              01. Transparent Rate Structure
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Separate Residential &amp; Commercial PKR Reference Rates
            </h2>
          </div>
          <Link
            to="/user/electricity-rates"
            className="text-sm font-semibold text-slate-900 hover:text-emerald-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>Explore Full Rate Schedules</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Residential Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Residential Meter Rates</h3>
                  <p className="text-xs text-slate-500">Domestic household connections (PKR/kWh)</p>
                </div>
              </div>
              <Link
                to="/user/calculator?category=Residential"
                className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0"
              >
                Calculate →
              </Link>
            </div>

            {loadingRates ? (
              <div className="space-y-3">
                <div className="h-10 bg-slate-100 rounded animate-pulse" />
                <div className="h-10 bg-slate-100 rounded animate-pulse" />
              </div>
            ) : residentialRates.length === 0 ? (
              <div className="py-6 text-sm text-slate-600">
                <p>No active Residential catalog rates published yet.</p>
                <p className="text-xs text-slate-500 mt-1">
                  You can still enter any custom suggested PKR rate directly in the Calculator.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {residentialRates.map((rate) => (
                  <div key={rate.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{rate.tierName}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {rate.minUnits}–{rate.maxUnits} kWh · Fixed {formatPKR(rate.fixedCharge)}
                      </p>
                    </div>
                    <p className="text-sm font-bold font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatPKR(rate.perUnitRate)} / kWh
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Commercial Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Commercial Meter Rates</h3>
                  <p className="text-xs text-slate-500">Shops, offices &amp; three-phase feeders</p>
                </div>
              </div>
              <Link
                to="/user/calculator?category=Commercial"
                className="text-xs font-semibold text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                Calculate →
              </Link>
            </div>

            {loadingRates ? (
              <div className="space-y-3">
                <div className="h-10 bg-slate-100 rounded animate-pulse" />
                <div className="h-10 bg-slate-100 rounded animate-pulse" />
              </div>
            ) : commercialRates.length === 0 ? (
              <div className="py-6 text-sm text-slate-600">
                <p>No active Commercial catalog rates published yet.</p>
                <p className="text-xs text-slate-500 mt-1">
                  You can still enter any custom suggested PKR rate directly in the Calculator.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {commercialRates.map((rate) => (
                  <div key={rate.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{rate.tierName}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {rate.minUnits}–{rate.maxUnits} kWh · Fixed {formatPKR(rate.fixedCharge)}
                      </p>
                    </div>
                    <p className="text-sm font-bold font-mono text-slate-900 tabular-nums whitespace-nowrap">
                      {formatPKR(rate.perUnitRate)} / kWh
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Workflow & Telemetry Showcase */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-72 lg:h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/smart_meter_telemetry_1796313040571.jpg"
                alt="Digital smart electricity meter reading kWh consumption"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-emerald-700 mb-2">
              02. End-to-End Prediction Workflow
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
              From raw meter kWh to verified bill slip in seconds.
            </h2>
            <div className="space-y-5">
              <div className="flex gap-4">
                <Zap className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Custom Suggested Rate or Live Tariff Presets
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Enter your own suggested PKR/kWh unit rate for Residential or Commercial meters,
                    or tap a live preset synced from Firestore.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <FileSpreadsheet className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Monthly Comparison &amp; Chart.js Analytics
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Compare month-over-month kWh usage and PKR spend across residential and
                    commercial meters with interactive charts.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <Printer className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Printable Slips &amp; Instant PDF Download
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Every saved estimate receives a unique <span className="font-mono">SEBP-YYYY-XXXXXX</span>{' '}
                    reference number ready for single-slip printing or PDF export.
                  </p>
                </div>
              </div>
              <div className="flex gap-4">
                <ShieldCheck className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Role-Based Admin Governance
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Dedicated administrator portal for user verification, tariff management, audit
                    logs, and controlled admin access approvals.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Band */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-xl p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium mb-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Cloud Firestore Synchronized · Pakistan Feeder Support</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Ready to forecast your next electricity bill in PKR?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 mt-2">
              Create your consumer account to store bill history, compare monthly reports, and
              download itemized PKR bill slips anytime.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/signup"
              className="px-6 py-3 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-500 transition-colors whitespace-nowrap"
            >
              Get Started Free
            </Link>
            <Link
              to="/contact"
              className="px-6 py-3 bg-slate-800 text-white border border-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              Contact Sahiwal Desk
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
