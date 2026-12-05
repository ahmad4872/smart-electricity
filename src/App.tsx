import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedAdminRoute, ProtectedUserRoute } from './components/RouteGuards';
import { AuthProvider } from './context/AuthContext';

import { AboutPage } from './pages/public/AboutPage';
import { AdminLoginPage } from './pages/public/AdminLoginPage';
import { ContactPage } from './pages/public/ContactPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { HomePage } from './pages/public/HomePage';
import { LoginPage } from './pages/public/LoginPage';
import { SignupPage } from './pages/public/SignupPage';

import { BillHistoryPage } from './pages/user/BillHistoryPage';
import { BillPredictionPage } from './pages/user/BillPredictionPage';
import { ElectricityCalculatorPage } from './pages/user/ElectricityCalculatorPage';
import { MonthlyComparisonPage } from './pages/user/MonthlyComparisonPage';
import { UsageReportPage } from './pages/user/UsageReportPage';
import { UserDashboardPage } from './pages/user/UserDashboardPage';
import { UserElectricityRatesPage } from './pages/user/UserElectricityRatesPage';
import { UserNotificationsPage } from './pages/user/UserNotificationsPage';
import { UserProfilePage } from './pages/user/UserProfilePage';
import { UserSavingTipsPage } from './pages/user/UserSavingTipsPage';
import { UserSettingsPage } from './pages/user/UserSettingsPage';

import { AdminBillsPage } from './pages/admin/AdminBillsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminRatesPage } from './pages/admin/AdminRatesPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSavingTipsPage } from './pages/admin/AdminSavingTipsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { ManageUsersPage } from './pages/admin/ManageUsersPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Calculator is also accessible directly for quick public preview or authenticated saving */}
            <Route path="/user/calculator" element={<ElectricityCalculatorPage />} />
            <Route path="/user/electricity-rates" element={<UserElectricityRatesPage />} />
            <Route path="/user/saving-tips" element={<UserSavingTipsPage />} />

            {/* Protected Consumer Routes */}
            <Route
              path="/user/dashboard"
              element={
                <ProtectedUserRoute>
                  <UserDashboardPage />
                </ProtectedUserRoute>
              }
            />
            <Route
              path="/user/bill-prediction"
              element={
                <ProtectedUserRoute>
                  <BillPredictionPage />
                </ProtectedUserRoute>
              }
            />
            <Route
              path="/user/bill-history"
              element={
                <ProtectedUserRoute>
                  <BillHistoryPage />
                </ProtectedUserRoute>
              }
            />
            <Route
              path="/user/usage-report"
              element={
                <ProtectedUserRoute>
                  <UsageReportPage />
                </ProtectedUserRoute>
              }
            />
            <Route
              path="/user/monthly-comparison"
              element={
                <ProtectedUserRoute>
                  <MonthlyComparisonPage />
                </ProtectedUserRoute>
              }
            />
            <Route
              path="/user/notifications"
              element={
                <ProtectedUserRoute>
                  <UserNotificationsPage />
                </ProtectedUserRoute>
              }
            />
            <Route
              path="/user/profile"
              element={
                <ProtectedUserRoute>
                  <UserProfilePage />
                </ProtectedUserRoute>
              }
            />
            <Route
              path="/user/settings"
              element={
                <ProtectedUserRoute>
                  <UserSettingsPage />
                </ProtectedUserRoute>
              }
            />

            {/* Protected Admin Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedAdminRoute>
                  <AdminDashboardPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="/admin/manage-users"
              element={
                <ProtectedAdminRoute requiredPermission={['manage_users', 'manage_admins']}>
                  <ManageUsersPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="/admin/electricity-rates"
              element={
                <ProtectedAdminRoute requiredPermission="manage_rates">
                  <AdminRatesPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="/admin/bill-management"
              element={
                <ProtectedAdminRoute requiredPermission="view_bills">
                  <AdminBillsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="/admin/notifications"
              element={
                <ProtectedAdminRoute requiredPermission="manage_notifications">
                  <AdminNotificationsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedAdminRoute requiredPermission="manage_reports">
                  <AdminReportsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="/admin/saving-tips"
              element={
                <ProtectedAdminRoute requiredPermission="manage_tips">
                  <AdminSavingTipsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedAdminRoute>
                  <AdminSettingsPage />
                </ProtectedAdminRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
