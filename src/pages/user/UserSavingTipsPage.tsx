import React, { useEffect, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { DashboardLayout, PublicLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { listEnergySavingTips } from '../../services/firestoreService';
import { EnergySavingTip } from '../../types';

export const UserSavingTipsPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [tips, setTips] = useState<EnergySavingTip[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'Residential' | 'Commercial'>('ALL');

  useEffect(() => {
    listEnergySavingTips(true)
      .then((data) => setTips(data))
      .finally(() => setLoading(false));
  }, []);

  const filtered = tips.filter((t) => {
    if (filter === 'ALL') return true;
    return t.category === filter || t.category === 'All';
  });

  const inner = (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Practical Conservation Strategies
          </h2>
          <p className="text-xs text-slate-500">
            Reduce monthly kWh consumption across domestic and commercial feeders.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['ALL', 'Residential', 'Commercial'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                filter === cat ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Lightbulb className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No energy saving tips available yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Administrators can add or initialize energy-saving guidance from the Admin Console.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((tip) => (
            <div key={tip.id} className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 mb-2">
                <span>{tip.category}</span>
                <span aria-hidden="true">·</span>
                <span>{tip.impactLevel} Impact</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">~{tip.estimatedSavingsPct}% Est. Saving</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">{tip.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{tip.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (firebaseUser) {
    return (
      <DashboardLayout mode="user" title="Energy Saving Tips">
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
