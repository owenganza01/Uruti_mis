

export const usePermissions = () => {
  const userString = localStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : null;
  const role = user?.role as string;

  return {
    role,
    isAdmin: role === 'admin',
    isManager: role === 'manager',
    isUser: role === 'user',
    // Logic: Admins and Managers can modify data; others are read-only
    canManagePeople: ['admin', 'manager'].includes(role),
    canManageProjects: ['admin', 'manager'].includes(role),
    canApproveTime: ['admin', 'manager'].includes(role),
    canViewAuditLogs: ['admin', 'manager'].includes(role),
  };
};
