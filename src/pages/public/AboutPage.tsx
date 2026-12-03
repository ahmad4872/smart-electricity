import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, Lock, Receipt, TrendingUp } from 'lucide-react';
import { PublicLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';

export const AboutPage: React.FC = () => {
  const { settings } = useAuth();

  return (
    <PublicLayout>
      <section className="bg-white border-b border-slate-200 py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-emerald-700 mb-2">
            About {settings.projectName}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
            Transparent PKR Electricity Estimation for Pakistani Households &amp; Businesses
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-3xl">
            Smart Electricity Bill Predictor helps domestic and commercial electricity consumers in
            Pakistan estimate monthly utility costs before billing cycles close. Built around{' '}
            {settings.feederRegion}, the platform separates Residential and Commercial metering
            workflows while letting consumers test custom per-unit PKR rates.
          </p>
        </div>
      </section>

      <section className="py-14 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Calculator className="w-6 h-6 text-emerald-600 mb-3" />
            <h2 className="text-lg font-bold text-slate-900 mb-2">Estimation Formula</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every calculation applies deterministic PKR math: Base Charges equal Units Consumed
              multiplied by your Suggested or Selected Per-Unit Rate (Rs./kWh). Fixed Meter Charges,
              estimated Regulatory Tax / FPA percentage, and optional Additional Charges are added
              to produce the Estimated Total Payable Bill.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Receipt className="w-6 h-6 text-slate-900 mb-3" />
            <h2 className="text-lg font-bold text-slate-900 mb-2">Bill Slip &amp; PDF Archive</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              All saved calculations receive a unique <span className="font-mono">SEBP-YYYY-XXXXXX</span>{' '}
              reference number stored securely in Cloud Firestore. Consumers can search any past
              reference, print an isolated single slip, or download a formatted PDF copy.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <TrendingUp className="w-6 h-6 text-emerald-600 mb-3" />
            <h2 className="text-lg font-bold text-slate-900 mb-2">Consumption Intelligence</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Interactive Chart.js usage reports and month-over-month comparisons highlight seasonal
              load spikes so families and shop owners can act early using targeted energy-saving
              tips.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Lock className="w-6 h-6 text-slate-900 mb-3" />
            <h2 className="text-lg font-bold text-slate-900 mb-2">Strict Security &amp; RBAC</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Consumer profiles and bill records are isolated per authenticated UID via Cloud
              Firestore security rules. Administrative privileges are protected in a dedicated
              registry with explicit request, approval, and revocation workflows.
            </p>
          </div>
        </div>

        <div className="bg-slate-900 text-white rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h3 className="text-xl font-bold">Need tariff or feeder assistance?</h3>
            <p className="text-sm text-slate-300 mt-1">
              Reach our Sahiwal operations desk at {settings.customerHelpline} or submit an inquiry.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-500 whitespace-nowrap shrink-0"
          >
            <span>Contact Support</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
};
