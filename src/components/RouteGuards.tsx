import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ADMIN_PERMISSION_META, AdminPermission } from '../types';

const LoadingScreen: React.FC = () => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
    <div className="text-center space-y-3">
      <div className="w-9 h-9 border-3 border-slate-300 border-t-emerald-600 rounded-full animate-spin mx-auto" />
      <p className="text-sm font-medium text-slate-600">Verifying session &amp; permissions...</p>
    </div>
  </div>
);

export const ProtectedUserRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, isDeactivated, loading, signOutUser } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!firebaseUser) return <Navigate to="/login" replace />;

  if (isDeactivated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-lg bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Account Deactivated</h2>
          <p className="text-sm text-slate-600 mb-6">
            Your consumer account has been deactivated by an administrator. Please contact support
            if you believe this is an error.
          </p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export const ProtectedAdminRoute: React.FC<{
  children: React.ReactNode;
  requiredPermission?: AdminPermission | AdminPermission[];
}> = ({ children, requiredPermission }) => {
  const {
    firebaseUser,
    isAdmin,
    adminPermissions,
    adminRoleLabel,
    hasAdminPermission,
    loading,
    signOutUser,
  } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!firebaseUser) return <Navigate to="/admin/login" replace />;

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Administrator Access Required</h2>
          <p className="text-sm text-slate-600 mb-6">
            Your signed-in account does not hold active administrator privileges. You can submit a
            Request for an Admin on the Admin Login page or sign in with an authorized account.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/admin/login"
              className="px-4 py-2.5 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700"
            >
              Request Admin Access
            </Link>
            <Link
              to="/user/dashboard"
              className="px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800"
            >
              User Dashboard
            </Link>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="px-4 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (requiredPermission) {
    const allowed = Array.isArray(requiredPermission)
      ? requiredPermission.some((p) => hasAdminPermission(p))
      : hasAdminPermission(requiredPermission);

    if (!allowed) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold text-amber-700 mb-1">{adminRoleLabel}</p>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Section Permission Restricted</h2>
            <p className="text-sm text-slate-600 mb-4">
              Your administrator account is restricted to your assigned permissions only and does
              not authorize access to this module.
            </p>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 text-left mb-6">
              <p className="font-semibold text-slate-900 mb-1">Your Authorized Modules:</p>
              <p>
                {adminPermissions.length > 0
                  ? adminPermissions
                      .map((p) => ADMIN_PERMISSION_META[p]?.label || p)
                      .join(' · ')
                  : 'Dashboard Overview'}
              </p>
            </div>
            <Link
              to="/admin/dashboard"
              className="inline-flex items-center justify-center px-5 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800"
            >
              Return to Admin Dashboard
            </Link>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
};
