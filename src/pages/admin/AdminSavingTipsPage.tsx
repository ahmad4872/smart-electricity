import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import {
  deleteEnergySavingTip,
  listEnergySavingTips,
  saveEnergySavingTip,
} from '../../services/firestoreService';
import { EnergySavingTip } from '../../types';

export const AdminSavingTipsPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const [tips, setTips] = useState<EnergySavingTip[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<'Residential' | 'Commercial' | 'All'>('Residential');
  const [impactLevel, setImpactLevel] = useState<'High' | 'Medium' | 'Low'>('High');
  const [estimatedSavingsPct, setEstimatedSavingsPct] = useState('15');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<EnergySavingTip | null>(null);

  const load = () => {
    listEnergySavingTips(false).then((data) => setTips(data));
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setEditingId(undefined);
    setTitle('');
    setCategory('Residential');
    setImpactLevel('High');
    setEstimatedSavingsPct('15');
    setDescription('');
    setIsActive(true);
    setError(null);
    setShowForm(true);
  };

  const openEdit = (tip: EnergySavingTip) => {
    setEditingId(tip.id);
    setTitle(tip.title);
    setCategory(tip.category);
    setImpactLevel(tip.impactLevel);
    setEstimatedSavingsPct(String(tip.estimatedSavingsPct));
    setDescription(tip.description);
    setIsActive(tip.isActive);
    setError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firebaseUser || !profile) return;
    if (title.trim().length < 2) return setError('Tip title is required.');
    if (description.trim().length < 5) return setError('Description is required.');

    setSaving(true);
    try {
      await saveEnergySavingTip(
        {
          title,
          category,
          impactLevel,
          estimatedSavingsPct: Number(estimatedSavingsPct) || 0,
          description,
          isActive,
        },
        editingId,
        firebaseUser.uid,
        profile.email
      );
      setShowForm(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save tip.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || !firebaseUser || !profile) return;
    await deleteEnergySavingTip(confirmDelete.id, firebaseUser.uid, profile.email);
    setConfirmDelete(null);
    load();
  };

  return (
    <DashboardLayout mode="admin" title="Energy Saving Tips Management">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Published Energy Tips</h2>
            <p className="text-xs text-slate-500">
              Manage conservation guidance shown to Residential and Commercial consumers.
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            <span>Add Tip</span>
          </button>
        </div>

        {tips.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No energy-saving tips yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tips.map((tip) => (
              <div key={tip.id} className="p-5 border border-slate-200 rounded-xl">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700">
                      {tip.category} · {tip.impactLevel} Impact · {tip.estimatedSavingsPct}% Saving
                    </p>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">{tip.title}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(tip)}
                      className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-md"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(tip)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{tip.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Energy Tip' : 'Add Energy Tip'}
              </h3>
              <button type="button" onClick={() => setShowForm(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            {error && (
              <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as 'Residential' | 'Commercial' | 'All')
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="Residential">Residential</option>
                    <option value="Commercial">Commercial</option>
                    <option value="All">All</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Impact
                  </label>
                  <select
                    value={impactLevel}
                    onChange={(e) => setImpactLevel(e.target.value as 'High' | 'Medium' | 'Low')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Est. % Saved
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={estimatedSavingsPct}
                    onChange={(e) => setEstimatedSavingsPct(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description *
                </label>
                <textarea
                  rows={3}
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
                <span>Active</span>
              </label>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg"
                >
                  {saving ? 'Saving...' : 'Save Tip'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Saving Tip?</h3>
            <p className="text-sm text-slate-600 mb-5">
              Delete <strong>{confirmDelete.title}</strong>?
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
