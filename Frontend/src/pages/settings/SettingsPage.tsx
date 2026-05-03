import { useState, useEffect } from 'react';
import axios from 'axios';
import { User, Settings, DollarSign, Sliders, ShieldCheck } from 'lucide-react';
import { usePermissions } from '../../hooks/usePermissions';
import PageHeader from '../../components/layout/PageHeader';
import { ENDPOINTS } from '../../config/api';

import AccountSettingsPage from './AccountSettingsPage';
import SystemSettingsPage from '../admin/SystemSettingsPage';
import PayrollSyncPage from '../admin/PayrollSyncPage';
import PreferencesPage from './PreferencesPage';

const SettingsPage = () => {
  const [activeTab, setActiveTab] = useState('account');
  const [health, setHealth] = useState<any>(null);
  const { isAdmin } = usePermissions();

  const tabs = [
    { id: 'account', name: 'Profile & Security', icon: User, color: 'text-blue-500' },
    { id: 'preferences', name: 'Appearance', icon: Sliders, color: 'text-purple-500' },
  ];

  if (isAdmin) {
    tabs.push({ id: 'system', name: 'System Config', icon: Settings, color: 'text-orange-500' });
    tabs.push({ id: 'payroll', name: 'Payroll Sync', icon: DollarSign, color: 'text-emerald-500' });
  }

  // Fetch System Health
  useEffect(() => {
    if (isAdmin) {
      const fetchHealth = async () => {
        try {
          const token = localStorage.getItem('token');
          const res = await axios.get(ENDPOINTS.ADMIN.HEALTH, {
            headers: { Authorization: `Bearer ${token}` }
          });
          setHealth(res.data.data);
        } catch (e) {
          console.error('Health check failed', e);
        }
      };
      fetchHealth();
    }
  }, [isAdmin]);

  // Logic to determine overall status
  const isHealthy = health && !Object.values(health).some((v: any) => v !== 'Connected');

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in duration-700">
      <PageHeader 
        title="Settings Hub" 
        subtitle="Manage your personal security and global system parameters" 
      />

      {/* Horizontal Tabbed Navigation */}
      <div className="bg-white rounded-2xl border border-neutral-border shadow-dashboard p-2 mb-6">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all
                ${activeTab === tab.id 
                  ? 'bg-chart-blue text-white shadow-lg shadow-blue-100 scale-[1.02]' 
                  : 'text-neutral-secondary hover:bg-gray-50'}
              `}
            >
              <tab.icon size={16} className={activeTab === tab.id ? 'text-white' : tab.color} />
              {tab.name}
            </button>
          ))}
        </div>
      </div>

      {/* System Health Status Banner - Only for Admins */}
      {isAdmin && (
        <div className={`rounded-2xl p-6 mb-6 shadow-xl transition-all duration-500 ${
          isHealthy ? 'bg-gradient-to-r from-gray-800 to-gray-900' : 'bg-gradient-to-r from-red-900 to-red-800'
        }`}>
          <div className="flex items-center gap-3 mb-4">
            <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
              isHealthy ? 'bg-chart-green/20' : 'bg-red-500/20'
            }`}>
              <ShieldCheck size={18} className={isHealthy ? 'text-chart-green' : 'text-red-400'} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full animate-pulse ${
                  isHealthy ? 'bg-chart-green' : 'bg-red-400'
                }`} />
                <p className="text-[10px] font-black uppercase tracking-widest text-white">System Health</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {health ? (
              Object.entries(health).map(([key, val]: any) => (
                <div key={key} className="flex justify-between items-center py-1.5 px-3 bg-black/20 rounded-lg">
                  <span className="text-[10px] text-gray-300 uppercase font-bold tracking-wider">{key}</span>
                  <span className={`text-[10px] font-black uppercase tracking-wide px-2 py-1 rounded ${
                    val === 'Connected' 
                      ? 'text-chart-green bg-green-500/10' 
                      : 'text-red-400 bg-red-500/10'
                  }`}>
                    {val}
                  </span>
                </div>
              ))
            ) : (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <p className="text-xs text-gray-400 ml-3 font-medium">Performing diagnostics...</p>
              </div>
            )}
          </div>

          {!isHealthy && health && (
            <div className="mt-4 p-3 bg-red-950/50 rounded-lg border border-red-500/20">
              <p className="text-[10px] text-red-200 font-bold uppercase tracking-wide mb-1">⚠️ Action Required</p>
              <p className="text-xs text-red-300 font-medium leading-relaxed">
                One or more integrations are not responding. Check your API keys in System Config.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab Content Area */}
      <div className="bg-white rounded-3xl border border-neutral-border shadow-soft overflow-hidden min-h-[600px]">
        <div className="p-8 md:p-12">
          {activeTab === 'account' && <AccountSettingsPage />}
          {activeTab === 'preferences' && <PreferencesPage />}
          {activeTab === 'system' && <SystemSettingsPage />}
          {activeTab === 'payroll' && <PayrollSyncPage />}
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
