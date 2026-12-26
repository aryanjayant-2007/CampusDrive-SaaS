import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import RoleRoute from './RoleRoute';
import AppShell from '../components/layout/AppShell';

import LandingPage from '../pages/LandingPage';
import Login from '../pages/Login';
import Register from '../pages/Register';
import ForgotPassword from '../pages/ForgotPassword';
import ResetPassword from '../pages/ResetPassword';
import SharedLinkPage from '../pages/SharedLinkPage';
import Dashboard from '../pages/Dashboard';
import FileManager from '../pages/FileManager';
import RecentFiles from '../pages/RecentFiles';
import SharedFiles from '../pages/SharedFiles';
import Trash from '../pages/Trash';
import Members from '../pages/Members';
import AdminDashboard from '../pages/AdminDashboard';
import OrganizationSettings from '../pages/OrganizationSettings';
import Profile from '../pages/Profile';
import SuperAdmin from '../pages/SuperAdmin';
import NotFound from '../pages/NotFound';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public marketing & auth routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/shared/:token" element={<SharedLinkPage />} />

      {/* Authenticated SaaS workspace */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/files" element={<FileManager />} />
          <Route path="/recent" element={<RecentFiles />} />
          <Route path="/shared" element={<SharedFiles />} />
          <Route path="/trash" element={<Trash />} />
          <Route path="/members" element={<Members />} />
          <Route path="/profile" element={<Profile />} />

          {/* Org Admin routes */}
          <Route element={<RoleRoute require="org_admin" />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/settings" element={<OrganizationSettings />} />
          </Route>

          {/* Platform Super Admin routes */}
          <Route element={<RoleRoute require="super_admin" />}>
            <Route path="/super-admin" element={<SuperAdmin />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
