import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { isOrgAdmin, isSuperAdmin } from '../utils/roleHelpers';

export default function RoleRoute({ require = 'org_admin' }) {
  const { user, activeOrgRole } = useAuth();

  const allowed =
    require === 'super_admin'
      ? isSuperAdmin(user)
      : isOrgAdmin(activeOrgRole, user);

  if (!allowed) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
