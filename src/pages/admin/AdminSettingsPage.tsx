import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Save, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { validateEmail, validatePhone } from '../../lib/validation';
import { saveSystemSettings } from '../../services/firestoreService';
import { ADMIN_PERMISSION_META } from '../../types';

export const AdminSettingsPage: React.FC = () => {
  const {
    firebaseUser,
    profile,
    adminRecord,
    isBootstrapAdmin,
    adminPermissions,
    adminRoleLabel,
    hasAdminPermission,
    settings,
    refreshSettings,
  } = useAuth();
  const canEditSettings = hasAdminPermission('manage_settings');

  const [projectName, setProjectName] = useState(settings.projectName);
  const [feederRegion, setFeederRegion] = useState(settings.feederRegion);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [customerHelpline, setCustomerHelpline] = useState(settings.customerHelpline);
  const [officeLocation, setOfficeLocation] = useState(settings.officeLocation);
  const [defaultTaxPercentage, setDefaultTaxPercentage] = useState(
    String(settings.defaultTaxPercentage)
  );
  const [defaultFixedChargeResidential, setDefaultFixedChargeResidential] = useState(
    String(settings.defaultFixedChargeResidential)
  );
  const [defaultFixedChargeCommercial, setDefaultFixedChargeCommercial] = useState(
    String(settings.defaultFixedChargeCommercial)
  );
  const [allowNewRegistrations, setAllowNewRegistrations] = useState(
    settings.allowNewRegistrations
  );
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setProjectName(settings.projectName);
    setFeederRegion(settings.feederRegion);
    setSupportEmail(settings.supportEmail);
    setCustomerHelpline(settings.customerHelpline);
    setOfficeLocation(settings.officeLocation);
    setDefaultTaxPercentage(String(settings.defaultTaxPercentage));
    setDefaultFixedChargeResidential(String(settings.defaultFixedChargeResidential));
    setDefaultFixedChargeCommercial(String(settings.defaultFixedChargeCommercial));
    setAllowNewRegistrations(settings.allowNewRegistrations);
    setMaintenanceMode(settings.maintenanceMode);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (!firebaseUser) return;

    const emailErr = validateEmail(supportEmail);
    if (emailErr) return setError(emailErr);
    const phoneErr = validatePhone(customerHelpline);
    if (phoneErr) return setError(phoneErr);
    if (officeLocation.trim().length < 5) {
      return setError('Operations office location must be at least 5 characters.');
    }

    setSaving(true);
    try {
      await saveSystemSettings(
        {
          projectName,
          feederRegion,
          supportEmail,
          customerHelpline,
          officeLocation,
          defaultTaxPercentage: Number(defaultTaxPercentage) || 0,
          defaultFixedChargeResidential: Number(defaultFixedChargeResidential) || 0,
          defaultFixedChargeCommercial: Number(defaultFixedChargeCommercial) || 0,
          allowNewRegistrations,
          maintenanceMode,
        },
        firebaseUser.uid
      );
      await refreshSettings();
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save system settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout mode="admin" title="Admin Profile & System Settings">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Admin Profile Card */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4 self-start">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-700">
                {isBootstrapAdmin ? 'SUPER_ADMIN' : adminRecord?.accessLevel || 'ADMIN'}
              </p>
              <h2 className="text-base font-bold text-slate-900">
                {profile?.fullName || 'Administrator'}
              </h2>
            </div>
          </div>

          <div className="space-y-2 text-xs pt-3 border-t border-slate-200">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Email:</span>
              <span className="font-medium text-slate-900 break-all">{profile?.email}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Assigned Role:</span>
              <span className="font-semibold text-emerald-700">{adminRoleLabel}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Currency Standard:</span>
              <span className="font-mono font-semibold text-slate-900">PKR (Rs.)</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Verification:</span>
              <span className="font-semibold text-emerald-700">
                {firebaseUser?.emailVerified ? 'Verified' : 'Standard'}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <p className="text-slate-500 mb-1">Authorized Modules:</p>
              <p className="text-slate-800 font-medium leading-relaxed">
                {adminPermissions.map((p) => ADMIN_PERMISSION_META[p]?.label || p).join(' · ')}
              </p>
            </div>
          </div>
        </div>

        {/* Global System Settings Form */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-1">
            Global System &amp; Feeder Contact Settings
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            Changes saved here immediately update the Contact page, Footer, Bill Calculator defaults,
            and downloadable PDF slips.
          </p>

          {!canEditSettings && (
            <div className="mb-5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-900">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Read-only view: your assigned role ({adminRoleLabel}) does not include the{' '}
                <strong>System Settings</strong> permission.
              </span>
            </div>
          )}

          {saved && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-sm text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Global settings saved to Firestore.</span>
            </div>
          )}
          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Project Name *
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Feeder Region *
                </label>
                <input
                  type="text"
                  value={feederRegion}
                  onChange={(e) => setFeederRegion(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Support Email *
                </label>
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Customer Helpline (Pakistan) *
                </label>
                <input
                  type="tel"
                  value={customerHelpline}
                  onChange={(e) => setCustomerHelpline(e.target.value)}
                  placeholder="+92 300 6900118"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Operations Office Location *
              </label>
              <input
                type="text"
                value={officeLocation}
                onChange={(e) => setOfficeLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Default Tax (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={defaultTaxPercentage}
                  onChange={(e) => setDefaultTaxPercentage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Residential Fixed (Rs.)
                </label>
                <input
                  type="number"
                  value={defaultFixedChargeResidential}
                  onChange={(e) => setDefaultFixedChargeResidential(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Commercial Fixed (Rs.)
                </label>
                <input
                  type="number"
                  value={defaultFixedChargeCommercial}
                  onChange={(e) => setDefaultFixedChargeCommercial(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={allowNewRegistrations}
                  onChange={(e) => setAllowNewRegistrations(e.target.checked)}
                />
                <span>Allow New Consumer Registrations</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                />
                <span>Maintenance Mode Banner</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving || !canEditSettings}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving Settings...' : 'Save Global Settings'}</span>
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};
