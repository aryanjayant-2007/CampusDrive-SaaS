export const isSuperAdmin = (user) => user?.global_role === 'super_admin';

export const isOrgAdmin = (activeOrgRole, user) =>
  isSuperAdmin(user) || activeOrgRole === 'org_admin' || activeOrgRole === 'super_admin';

export const formatRoleLabel = (role) => {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'org_admin':
      return 'Org Admin';
    case 'org_member':
      return 'Member';
    default:
      return role || 'Member';
  }
};
