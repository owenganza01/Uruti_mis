import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import './config/axios'; // Import axios interceptors
import { ENDPOINTS } from './config/api';
import LoginPage from './pages/auth/LoginPage';
import SignupPage from './pages/auth/SignupPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import SSOCallback from './pages/auth/SSOCallback';
import DashboardPage from './pages/dashboard/DashboardPage';
import PeoplePage from './pages/people/PeoplePage';
import PersonDetailPage from './pages/people/PersonDetailPage';
import ProjectsPage from './pages/projects/ProjectsPage';
import ProjectDetailPage from './pages/projects/ProjectDetailPage';
import CapacityPlanningPage from './pages/projects/CapacityPlanningPage';
import TimelogsPage from './pages/timelogs/TimelogsPage';
import AssignmentsPage from './pages/assignments/AssignmentsPage';
import ReportsPage from './pages/reports/ReportsPage';
import MyProfilePage from './pages/profile/MyProfilePage';
import SettingsPage from './pages/settings/SettingsPage';
import AccountSettingsPage from './pages/settings/AccountSettingsPage';
import PreferencesPage from './pages/settings/PreferencesPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminSignupsPage from './pages/admin/AdminSignupsPage';
import SystemSettingsPage from './pages/admin/SystemSettingsPage';
import AuditLogPage from './pages/admin/AuditLogPage';
import PayrollSyncPage from './pages/admin/PayrollSyncPage';
import { MessagingPage } from './pages/messaging/MessagingPage';
import Layout from './components/layout/Layout';
import ProtectedRoute from './components/auth/ProtectedRoute';
import { VersionComparison } from './components/documents/VersionComparison';
import { isAuthenticated } from './utils/auth';

function App() {
  const [authenticated, setAuthenticated] = useState(() => isAuthenticated());
  const { i18n } = useTranslation();

  // Listen for storage changes (e.g., when login happens in another component)
  useEffect(() => {
    const handleStorageChange = () => {
      setAuthenticated(isAuthenticated());
    };
    
    // Listen for storage events (changes from other tabs/windows)
    window.addEventListener('storage', handleStorageChange);
    // Listen for custom auth state change event
    window.addEventListener('authStateChanged', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('authStateChanged', handleStorageChange);
    };
  }, []);

  useEffect(() => {
    const fetchPrefs = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await axios.get(ENDPOINTS.USERS.PREFERENCES);
        if (res.data.data?.language) {
          i18n.changeLanguage(res.data.data.language);
        }
      } catch (e) { /* ignore */ }
    };
    fetchPrefs();
  }, [i18n]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/sso/callback" element={<SSOCallback />} />
      
      {authenticated ? (
        <>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="people" element={<PeoplePage />} />
            <Route path="people/:id" element={<PersonDetailPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:id" element={<ProjectDetailPage />} />
            <Route path="timelogs" element={<TimelogsPage />} />
            <Route path="profile" element={<MyProfilePage />} />
            <Route path="messaging" element={<MessagingPage />} />
            
            {/* NEW UNIFIED SETTINGS ROUTE */}
            <Route path="settings" element={<SettingsPage />} />
            
            {/* Legacy routes for direct access (optional - can be removed) */}
            <Route path="settings/account" element={<AccountSettingsPage />} />
            <Route path="settings/preferences" element={<PreferencesPage />} />
            
            {/* Protected Routes - Admin/Manager Only */}
            <Route element={<ProtectedRoute allowedRoles={['admin', 'manager']} />}>
              <Route path="assignments" element={<AssignmentsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="projects/capacity" element={<CapacityPlanningPage />} />
            </Route>

            {/* Protected Routes - Admin Only */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route path="admin/users" element={<AdminUsersPage />} />
              <Route path="admin/signups" element={<AdminSignupsPage />} />
              <Route path="admin/settings" element={<SystemSettingsPage />} />
              <Route path="admin/payroll" element={<PayrollSyncPage />} />
            </Route>

            {/* Protected Routes - Admin & Manager */}
            <Route element={<ProtectedRoute allowedRoles={['admin', 'manager']} />}>
              <Route path="admin/audit" element={<AuditLogPage />} />
            </Route>
          </Route>
          {/* Standalone document comparison page */}
          <Route path="/documents/compare/:documentId1/:documentId2" element={<VersionComparison />} />
        </>
      ) : (
        <Route path="*" element={<Navigate to="/login" replace />} />
      )}
    </Routes>
  );
}

export default App;
