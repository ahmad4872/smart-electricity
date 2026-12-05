import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Calculator,
  FileText,
  History,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Shield,
  Sliders,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminPermission } from '../types';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, isAdmin, settings } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryHref = firebaseUser
    ? isAdmin
      ? '/admin/dashboard'
      : '/user/dashboard'
    : '/login';
  const primaryLabel = firebaseUser ? 'Open Dashboard' : 'Sign In';

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/about', label: 'About' },
    { to: '/user/calculator', label: 'Calculator' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single clean wordmark */}
          <Link
            to="/"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Zap className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Smart Electricity Bill Predictor</span>
          </Link>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 ${
                    isActive ? 'text-slate-900 border-b-2 border-emerald-600' : ''
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={primaryHref}
              className="hidden md:inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {primaryLabel}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
              <Link
                to={primaryHref}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center px-4 py-2.5 bg-emerald-600 text-white text-sm font-medium rounded-lg"
              >
                {primaryLabel}
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center px-4 py-2.5 border border-slate-300 text-slate-800 text-sm font-medium rounded-lg"
              >
                Create Consumer Account
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 text-white font-bold text-base mb-3">
              <Zap className="w-5 h-5 text-emerald-400" />
              <span>{settings.projectName}</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Commercial-grade PKR electricity bill estimation, custom tariff modeling, usage
              analytics, and printable bill slips for Residential and Commercial consumers across
              Pakistan.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Navigation & Portals</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Consumer Login
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-white transition-colors">
                  Consumer Registration
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-emerald-400 transition-colors">
                  Administrator Portal Login
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Feeder Support & Inquiries
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Operations Office & Helpline</h3>
            <div className="space-y-2 text-sm text-slate-400">
              <p>{settings.officeLocation}</p>
              <p className="font-mono text-slate-200 tabular-nums">
                Helpline: {settings.customerHelpline}
              </p>
              <p>Support: {settings.supportEmail}</p>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 px-4 sm:px-6 lg:px-8 text-xs text-slate-400 max-w-7xl mx-auto flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} {settings.projectName}. All rights reserved.</span>
          <span>Estimated bills are calculated in Pakistani Rupees (PKR / Rs.).</span>
        </div>
      </footer>
    </div>
  );
};

interface DashboardLayoutProps {
  mode: 'user' | 'admin';
  title: string;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ mode, title, children }) => {
  const { profile, isAdmin, adminRoleLabel, hasAdminPermission, signOutUser, settings } =
    useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const userNav = [
    { to: '/user/dashboard', label: 'User Dashboard', icon: LayoutDashboard },
    { to: '/user/bill-prediction', label: 'Bill Prediction', icon: Receipt },
    { to: '/user/calculator', label: 'Electricity Calculator', icon: Calculator },
    { to: '/user/bill-history', label: 'Bill History', icon: History },
    { to: '/user/usage-report', label: 'Usage Reports', icon: BarChart3 },
    { to: '/user/monthly-comparison', label: 'Monthly Comparison', icon: FileText },
    { to: '/user/electricity-rates', label: 'Electricity Rates', icon: Zap },
    { to: '/user/saving-tips', label: 'Energy Saving Tips', icon: Lightbulb },
    { to: '/user/notifications', label: 'Notifications', icon: Bell },
    { to: '/user/profile', label: 'User Profile', icon: User },
    { to: '/user/settings', label: 'Account Settings', icon: Settings },
  ];

  const adminNavAll: Array<{
    to: string;
    label: string;
    icon: typeof LayoutDashboard;
    requiredAny?: AdminPermission[];
  }> = [
    { to: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
    {
      to: '/admin/manage-users',
      label: 'Manage Users & Admins',
      icon: Users,
      requiredAny: ['manage_users', 'manage_admins'],
    },
    {
      to: '/admin/electricity-rates',
      label: 'Electricity Rates',
      icon: Zap,
      requiredAny: ['manage_rates'],
    },
    {
      to: '/admin/bill-management',
      label: 'Bill Management',
      icon: Receipt,
      requiredAny: ['view_bills'],
    },
    {
      to: '/admin/notifications',
      label: 'Notifications',
      icon: Bell,
      requiredAny: ['manage_notifications'],
    },
    {
      to: '/admin/reports',
      label: 'Reports & Inquiries',
      icon: BarChart3,
      requiredAny: ['manage_reports'],
    },
    {
      to: '/admin/saving-tips',
      label: 'Saving Tips',
      icon: Lightbulb,
      requiredAny: ['manage_tips'],
    },
    { to: '/admin/settings', label: 'Admin Profile & Settings', icon: Sliders },
  ];

  const adminNav = adminNavAll.filter(
    (item) => !item.requiredAny || item.requiredAny.some((p) => hasAdminPermission(p))
  );

  const navItems = mode === 'admin' ? adminNav : userNav;

  const handleLogout = async () => {
    await signOutUser();
    navigate(mode === 'admin' ? '/admin/login' : '/login');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <Link to="/" className="flex items-center gap-2.5 text-white font-bold text-sm truncate">
          <Zap className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="truncate">{settings.projectName}</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-3 border-b border-slate-800 text-xs text-slate-400">
        <p className="font-semibold text-white truncate">{profile?.fullName || 'Member'}</p>
        <p className="truncate">{profile?.email}</p>
        <p className="mt-1 text-emerald-400 font-medium truncate">
          {mode === 'admin' ? adminRoleLabel : 'Consumer Portal'} · PKR
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-1.5 shrink-0">
        {isAdmin && (
          <Link
            to={mode === 'admin' ? '/user/dashboard' : '/admin/dashboard'}
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-emerald-300 bg-slate-800 hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0" />
            <span>{mode === 'admin' ? 'Switch to User Portal' : 'Switch to Admin Console'}</span>
          </Link>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-red-950/60 hover:text-red-200 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-72 max-w-full h-full z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">
                {mode === 'admin' ? 'Admin' : 'Consumer'} /
              </span>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {mode === 'user' ? (
              <Link
                to="/user/calculator"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Calculator className="w-4 h-4" />
                <span>Calculate Bill</span>
              </Link>
            ) : hasAdminPermission('manage_users') || hasAdminPermission('manage_admins') ? (
              <Link
                to="/admin/manage-users"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Shield className="w-4 h-4" />
                <span>Manage Access</span>
              </Link>
            ) : hasAdminPermission('manage_rates') ? (
              <Link
                to="/admin/electricity-rates"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Zap className="w-4 h-4" />
                <span>Manage Rates</span>
              </Link>
            ) : null}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
