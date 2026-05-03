import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

interface BreadcrumbItem {
  label: string;
  path?: string;
}

const Breadcrumbs = ({ items = [] }: { items?: BreadcrumbItem[] }) => {
  const location = useLocation();
  
  // Generate breadcrumbs from path if not provided
  const getBreadcrumbs = (): BreadcrumbItem[] => {
    if (items.length > 0) return items;
    
    const pathSegments = location.pathname
      .split('/')
      .filter(segment => segment && segment !== 'admin' && segment !== 'dashboard');
    
    const crumbs: BreadcrumbItem[] = [{ label: 'Dashboard', path: '/dashboard' }];
    
    let currentPath = '';
    pathSegments.forEach((segment, index) => {
      currentPath += `/${segment}`;
      const isLast = index === pathSegments.length - 1;
      
      const labels: { [key: string]: string } = {
        'people': 'People',
        'projects': 'Projects',
        'timelogs': 'Time Logs',
        'messages': 'Messages',
        'settings': 'Settings',
        'reports': 'Reports',
        'admin': 'Administration',
      };
      
      crumbs.push({
        label: labels[segment] || segment.charAt(0).toUpperCase() + segment.slice(1),
        path: isLast ? undefined : currentPath,
      });
    });
    
    return crumbs;
  };
  
  const breadcrumbs = getBreadcrumbs();
  
  return (
    <nav className="flex items-center gap-1 text-sm px-1 mb-4">
      <Link
        to="/dashboard"
        className="text-primary-soft hover:text-primary transition-colors p-1"
        title="Dashboard"
      >
        <Home className="h-4 w-4" />
      </Link>
      
      {breadcrumbs.map((crumb, index) => (
        <div key={index} className="flex items-center gap-1">
          <ChevronRight className="h-4 w-4 text-surface-300" />
          {crumb.path ? (
            <Link
              to={crumb.path}
              className="text-primary-soft hover:text-primary transition-colors px-1 py-0.5 rounded-sm hover:bg-surface-100"
            >
              {crumb.label}
            </Link>
          ) : (
            <span className="text-primary font-medium px-1 py-0.5">
              {crumb.label}
            </span>
          )}
        </div>
      ))}
    </nav>
  );
};

export default Breadcrumbs;
