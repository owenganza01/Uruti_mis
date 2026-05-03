import { useState, useRef, useEffect } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { ENDPOINTS } from '../../config/api';
import { 
  LayoutDashboard, 
  Users, 
  Briefcase, 
  Calendar, 
  Clock, 
  LogOut, 
  Menu, 
  X,
  UserCircle,
  Sliders,
  ChevronDown,
  ShieldCheck,
  BarChart3,
  Settings,
  GanttChartSquare,
  MessageCircle
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePermissions } from '../../hooks/usePermissions';
import { useSessionTimeout } from '../../hooks/useSessionTimeout';
import { logout } from '../../utils/auth';
import Logo from './Logo';
import GlobalSearch from './GlobalSearch';
import NotificationCenter from './NotificationCenter';
import { SessionWarningModal } from '../auth/SessionWarningModal';

const Layout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { canApproveTime, canViewAuditLogs, canManageProjects } = usePermissions();

  const userString = localStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : { firstName: 'User', lastName: '', role: 'Guest' };
  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase();

  // Session timeout hook
  const handleSessionExpire = () => {
    handleLogout();
  };

  const { showWarning, remainingSeconds, extendSession } = useSessionTimeout({
    onSessionExpire: handleSessionExpire,
  });

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProfileDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      // Attempt to notify backend (fire-and-forget)
      const token = localStorage.getItem('token');
      if (token) {
        await fetch(ENDPOINTS.AUTH.LOGOUT, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        }).catch(() => {
          // Silent fail - logout is client-controlled
        });
      }
    } catch {
      // Silent fail - logout works even if backend is down
    } finally {
      // Always clear client-side state
      logout();
      navigate('/login', { replace: true });
    }
  };

  const navItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: t('common.dashboard') },
    { path: '/people', icon: Users, label: t('common.people') },
    { path: '/projects', icon: Briefcase, label: t('common.projects') },
    { path: '/assignments', icon: Calendar, label: t('common.assignments') },
    { path: '/timelogs', icon: Clock, label: canApproveTime ? 'Approvals' : t('common.timeTracking') },
    { path: '/messaging', icon: MessageCircle, label: 'Messaging' },
  ];

  // Add reports for managers/admins
  if (canManageProjects) {
    navItems.push({ path: '/reports', icon: BarChart3, label: 'Reports' });
    navItems.push({ path: '/projects/capacity', icon: GanttChartSquare, label: 'Capacity' });
  }

  // Add audit logs for admin/manager roles
  if (canViewAuditLogs) {
    navItems.push({ path: '/admin/audit', icon: ShieldCheck, label: 'Audit Logs' });
  }

  return (
    <div className="min-h-screen bg-surface-50 flex font-sans text-primary">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar - Enhanced with New Design System */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-30 w-64 bg-white border-r border-surface-200 transition-all duration-300 transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="h-full flex flex-col">
          {/* Logo Area */}
          <div className="h-20 flex items-center px-8 border-b border-surface-100">
            <Logo />
            <button 
              className="ml-auto lg:hidden text-primary-soft hover:text-primary transition-colors"
              onClick={() => setIsSidebarOpen(false)}
            >
              <X size={24} />
            </button>
          </div>
          
          {/* Main Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {/* Dashboard & Core Features */}
            <div className="space-y-1 mb-6">
              {navItems.slice(0, 7).map((item) => {
                const isActive = location.pathname.startsWith(item.path);
                return (
                  <Link 
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsSidebarOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all group ${
                      isActive 
                        ? 'bg-blue-50 text-blue-700 font-semibold shadow-sm' 
                        : 'text-primary-light hover:bg-surface-100 hover:text-primary'
                    }`}
                  >
                    <item.icon 
                      size={20} 
                      className={isActive ? 'text-blue-600' : 'text-primary-soft group-hover:text-primary'}
                    />
                    <span className="text-sm">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Admin & Reporting Section */}
            {(canManageProjects || canViewAuditLogs) && (
              <div className="border-t border-surface-200 pt-6">
                <p className="text-xs font-bold text-primary-soft uppercase tracking-wider px-4 mb-3">
                  Administration
                </p>
                {navItems.slice(7).map((item) => {
                  const isActive = location.pathname.startsWith(item.path);
                  return (
                    <Link 
                      key={item.path}
                      to={item.path}
                      onClick={() => setIsSidebarOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all group ${
                        isActive 
                          ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-sm' 
                          : 'text-primary-light hover:bg-surface-100 hover:text-primary'
                      }`}
                    >
                      <item.icon 
                        size={20} 
                        className={isActive ? 'text-indigo-600' : 'text-primary-soft group-hover:text-primary'}
                      />
                      <span className="text-sm">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </nav>

          {/* Settings Footer */}
          <div className="border-t border-surface-200 p-4">
            <button
              onClick={() => {
                navigate('/settings');
                setIsSidebarOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-3 text-primary-soft hover:bg-surface-100 hover:text-primary rounded-lg transition-all group"
            >
              <Sliders size={20} className="text-primary-soft group-hover:text-primary" />
              <span className="text-sm">Settings</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-20 bg-white/80 backdrop-blur-sm border-b border-surface-200 flex items-center justify-between px-8 sticky top-0 z-40">
          <div className="flex items-center gap-4 flex-1">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden text-primary-soft hover:text-primary transition-colors"
            >
              <Menu size={24} />
            </button>
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-6">
            <NotificationCenter />
            
            {/* User Profile Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="flex items-center gap-3 pl-6 border-l border-surface-200 hover:opacity-80 transition-opacity group"
              >
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-primary leading-none">{user.firstName} {user.lastName}</p>
                  <p className="text-[10px] font-semibold text-primary-soft uppercase tracking-widest mt-0.5">{user.role}</p>
                </div>
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-soft group-hover:shadow-elevation transition-shadow">
                  {initials}
                </div>
                <ChevronDown 
                  size={14} 
                  className={`text-primary-soft transition-transform ${isProfileDropdownOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {/* Dropdown Menu */}
              {isProfileDropdownOpen && (
                <div className="absolute right-0 mt-3 w-56 bg-white rounded-xl shadow-elevation border border-surface-200 py-2 animate-in fade-in zoom-in-95 duration-200">
                  <div className="px-4 py-3 border-b border-surface-200 mb-1">
                    <p className="text-xs font-bold text-primary-soft uppercase tracking-wider">Account</p>
                  </div>
                  <button
                    onClick={() => {
                      navigate('/profile');
                      setIsProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-primary-light hover:bg-surface-50 hover:text-blue-600 transition-colors"
                  >
                    <UserCircle size={18} />
                    My Profile
                  </button>
                  <button
                    onClick={() => {
                      navigate('/settings');
                      setIsProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-primary-light hover:bg-surface-50 hover:text-blue-600 transition-colors"
                  >
                    <Settings size={18} />
                    Settings
                  </button>
                  <div className="border-t border-surface-200 mt-2 pt-2">
                    <button
                      onClick={() => {
                        handleLogout();
                        setIsProfileDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <LogOut size={18} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto bg-surface-50">
          <Outlet />
        </main>

        {/* Session Warning Modal */}
        {showWarning && (
          <SessionWarningModal 
            remainingSeconds={remainingSeconds} 
            onExtendSession={extendSession}
          />
        )}
      </div>
    </div>
  );
};

export default Layout;