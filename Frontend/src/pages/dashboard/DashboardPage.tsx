import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { useTranslation } from 'react-i18next';
import { Activity, PieChart, TrendingUp, MoreHorizontal, User, Briefcase, Target, Clock } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import AnalyticalRing from '../../components/dashboard/AnalyticalRing';
import { AICommandCenter } from '../../components/ai/AICommandCenter';
import { Breadcrumbs, TableSkeleton } from '../../components';
import StatusBadge from '../../components/ui/StatusBadge';

const DashboardPage = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(ENDPOINTS.DASHBOARD.STATS, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setStats(res.data.data);
      } catch (err) { console.error(err); } finally { setLoading(false); }
    };
    fetchStats();
  }, []);

  if (loading) return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-12">
        <Breadcrumbs />
        <PageHeader 
          title={t('dashboard.title')} 
          subtitle={t('dashboard.subtitle')}
        />
        <div className="mt-12">
          <TableSkeleton rows={8} columns={3} />
        </div>
      </div>
    </div>
  );

  // Calculate trends from real data
  const peopleTrend = stats?.kpi?.recentOnboarded > 0 ? `+${stats.kpi.recentOnboarded}` : 'Stable';
  const projectsTrend = stats?.kpi?.planningProjects > 0 ? `+${stats.kpi.planningProjects}` : 'Stable';
  const assignmentsTrend = stats?.kpi?.pendingAssignments > 0 ? `${stats.kpi.pendingAssignments} pending` : 'Active';
  const hoursTrend = stats?.kpi?.approvalRate ? `${Math.round(stats.kpi.approvalRate)}%` : 'Tracking';

  const kpis = [
    { 
      label: t('dashboard.workforce'), 
      value: stats?.kpi?.activePeople || 0, 
      trend: peopleTrend,
      trendType: 'positive',
      description: `of ${stats?.kpi?.totalPeople || 0} total active`,
      icon: User,
      color: 'bg-blue-50 text-blue-600'
    },
    { 
      label: t('dashboard.pipeline'), 
      value: stats?.kpi?.activeProjects || 0, 
      trend: projectsTrend,
      trendType: 'positive',
      description: `of ${stats?.kpi?.totalProjects || 0} total in pipeline`,
      icon: Briefcase,
      color: 'bg-emerald-50 text-emerald-600'
    },
    { 
      label: t('dashboard.allocations'), 
      value: stats?.kpi?.activeAssignments || 0, 
      trend: assignmentsTrend,
      trendType: 'warning',
      description: `of ${stats?.kpi?.totalAssignments || 0} total allocated`,
      icon: Target,
      color: 'bg-indigo-50 text-indigo-600'
    },
    { 
      label: t('dashboard.production'), 
      value: Math.round(stats?.kpi?.approvedHours || 0), 
      trend: hoursTrend,
      trendType: 'success',
      description: `of ${Math.round(stats?.kpi?.totalHours || 0)}h total logged`,
      icon: Activity,
      color: 'bg-amber-50 text-amber-600'
    },
  ];

  // Get activity icon
  const getActivityIcon = (type: string) => {
    switch(type) {
      case 'person_created': return <User size={16} />;
      case 'project_created': return <Briefcase size={16} />;
      case 'assignment_created': return <Target size={16} />;
      default: return <Activity size={16} />;
    }
  };

  const getActivityStatus = (type: string) => {
    switch(type) {
      case 'person_created': return <StatusBadge variant="active" label="New Person" size="sm" />;
      case 'project_created': return <StatusBadge variant="active" label="New Project" size="sm" />;
      case 'assignment_created': return <StatusBadge variant="pending" label="New Assignment" size="sm" />;
      default: return <StatusBadge variant="pending" label="Event" size="sm" />;
    }
  };

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-12">
        <Breadcrumbs />
        <PageHeader 
          title={t('dashboard.title')} 
          subtitle={t('dashboard.subtitle')}
          actions={<button className="btn-primary" onClick={() => navigate('/reports')}>Generate Report</button>}
        />

        {/* KPI Grid - Primary Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div 
                key={kpi.label} 
                className="bg-white border border-surface-200 rounded-xl p-8 hover:shadow-elevation transition-all duration-200 group"
              >
                {/* Icon Badge */}
                <div className={`w-12 h-12 rounded-lg ${kpi.color} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                  <Icon className="w-6 h-6" />
                </div>

                {/* Main Value */}
                <h3 className="text-2xl font-bold text-primary mb-1">
                  {typeof kpi.value === 'number' ? kpi.value.toLocaleString() : kpi.value}
                </h3>

                {/* Label */}
                <p className="text-xs font-medium text-primary-soft uppercase tracking-wider mb-6">
                  {kpi.label}
                </p>

                {/* Trend Badge */}
                <div className="flex items-center justify-between pt-6 border-t border-surface-100">
                  <span className="text-xs text-primary-light">
                    {kpi.description}
                  </span>
                  <span className={`inline-flex items-center gap-1 text-sm font-bold ${
                    kpi.trendType === 'positive' ? 'text-emerald-600' :
                    kpi.trendType === 'warning' ? 'text-amber-600' :
                    'text-blue-600'
                  }`}>
                    <TrendingUp className="w-3 h-3" />
                    {kpi.trend}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Main Content Grid - Activities & Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* AI Command Center */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-surface-200 shadow-soft overflow-hidden">
            <div className="px-8 py-6 border-b border-surface-200 bg-surface-50">
              <h3 className="text-sm font-bold text-primary uppercase tracking-wider">AI Command Center</h3>
            </div>
            <div className="h-[450px]">
              <AICommandCenter />
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="space-y-8">
            {/* Placeholder for additional widgets */}
          </div>
        </div>

        {/* Activities Section - Below AI */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Activity Table */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-surface-200 shadow-soft overflow-hidden">
          <div className="px-8 py-6 border-b border-surface-200 flex justify-between items-center bg-surface-50">
            <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600">
                <Activity className="w-5 h-5" />
              </div>
              {t('dashboard.events')}
            </h3>
            <button className="text-primary-soft hover:text-primary transition-colors p-1 hover:bg-surface-100 rounded-lg">
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>

          {/* Activity Table with Sticky Header */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="sticky top-0 bg-surface-50 border-b border-surface-200">
                <tr className="text-xs font-bold text-primary-soft uppercase tracking-wider">
                  <th className="px-8 py-4 text-left">Event Type</th>
                  <th className="px-8 py-4 text-left">Target Entity</th>
                  <th className="px-8 py-4 text-left">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-200">
                {stats?.recentActivity?.map((activity: any, idx: number) => (
                  <tr key={idx} className="hover:bg-surface-50 transition-colors duration-100 group cursor-pointer">
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                          {getActivityIcon(activity.type)}
                        </div>
                        <span className="text-sm font-medium text-primary">
                          {activity.description || activity.type}
                        </span>
                      </div>
                    </td>
                    <td className="px-8 py-5">
                      <span className="text-sm text-primary-light font-medium">
                        {activity.name}
                      </span>
                    </td>
                    <td className="px-8 py-5 text-right">
                      {getActivityStatus(activity.type)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Sidebar - Analytics & Insights */}
        <div className="space-y-8">
          
          {/* Capacity Gauge Card */}
          <div className="bg-white rounded-xl border border-surface-200 shadow-soft p-8">
            <h3 className="text-sm font-bold text-primary uppercase tracking-wider mb-8 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" />
              {t('dashboard.capacity')}
            </h3>
            <div className="flex justify-center mb-8">
              <AnalyticalRing 
                value={parseInt(stats?.kpi?.workforceCapacity || 0)} 
                label={t('dashboard.avgAllocation')} 
                color="#4F46E5" 
                size={160} 
              />
            </div>
            <div className="pt-6 border-t border-surface-200 text-center">
              <p className="text-sm text-primary-light leading-relaxed">
                <span className="font-bold text-primary">{stats?.kpi?.allocatedPeople || 0}</span> people allocated across <br/> 
                <span className="font-bold text-primary">{stats?.kpi?.activeProjects || 0}</span> active projects
              </p>
            </div>
          </div>

          {/* Resource Load Distribution */}
          <div className="bg-white rounded-xl border border-surface-200 shadow-soft p-8">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-sm font-bold text-primary uppercase tracking-wider">
                {t('dashboard.resourceLoad')}
              </h3>
              <PieChart className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="space-y-6">
              {stats?.resourceLoad && stats.resourceLoad.length > 0 ? (
                stats.resourceLoad.slice(0, 3).map((project: any, idx: number) => {
                  const colors = ['bg-blue-600', 'bg-emerald-600', 'bg-amber-600'];
                  return (
                    <div key={idx}>
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-sm font-medium text-primary truncate max-w-[140px]" title={project.projectName}>
                          {project.projectName}
                        </span>
                        <span className="text-sm font-bold text-primary ml-2">
                          {project.avgAllocation}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-surface-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-1000 ${colors[idx % 3]}`} 
                          style={{ width: `${Math.min(100, project.avgAllocation)}%` }} 
                        />
                      </div>
                      <p className="text-xs text-primary-light mt-2">
                        {project.peopleCount} {project.peopleCount === 1 ? 'person' : 'people'}
                      </p>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-primary-light text-center py-6">No active allocations</p>
              )}
            </div>
          </div>

          {/* Top Contributors */}
          {stats?.topContributors && stats.topContributors.length > 0 && (
            <div className="bg-white rounded-xl border border-surface-200 shadow-soft p-8">
              <h3 className="text-sm font-bold text-primary uppercase tracking-wider mb-8 flex items-center gap-2">
                <User className="w-5 h-5 text-rose-600" />
                {t('dashboard.topContributors')}
              </h3>
              <div className="space-y-5">
                {stats.topContributors.slice(0, 3).map((contributor: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between p-4 rounded-lg bg-surface-50 hover:bg-surface-100 transition-colors group cursor-pointer">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {contributor.name.split(' ').map((n: string) => n[0]).join('').toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-primary group-hover:text-blue-600 transition-colors">
                          {contributor.name}
                        </p>
                        <p className="text-xs text-primary-light">
                          {contributor.projectsCount} {contributor.projectsCount === 1 ? 'project' : 'projects'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-primary">{contributor.hours}h</p>
                      <p className="text-xs text-primary-light">logged</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
