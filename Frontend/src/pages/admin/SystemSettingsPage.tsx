import { useState, useEffect } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { Save, Building, Clock, FileText, Globe } from 'lucide-react';

const SystemSettingsPage = () => {
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(ENDPOINTS.ADMIN.CONFIG, { headers: { Authorization: `Bearer ${token}` } });
        setConfig(res.data.data);
        setError(null);
      } catch (err: any) { 
        console.error(err);
        setError(err.response?.data?.message || 'Failed to load configuration');
      }
      setLoading(false);
    };
    fetchConfig();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put(ENDPOINTS.ADMIN.CONFIG, config, { headers: { Authorization: `Bearer ${token}` } });
      alert("Settings saved successfully!");
    } catch (err: any) { 
      alert(err.response?.data?.message || "Save failed"); 
    }
    setSaving(false);
  };

  const updateConfig = (section: string, field: string, value: any) => {
    setConfig({
      ...config,
      [section]: {
        ...config[section],
        [field]: value
      }
    });
  };

  if (loading) {
    return (
      <div className="text-center py-10">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-neutral-muted">Loading configuration...</p>
      </div>
    );
  }

  if (error || !config) {
    return (
      <div className="text-center py-10">
        <p className="text-red-600 mb-4">{error || 'Configuration not available'}</p>
        <button 
          onClick={() => window.location.reload()} 
          className="text-blue-600 hover:underline"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="animate-in fade-in duration-500 space-y-8">
      {/* General Settings */}
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-lg font-bold text-neutral-primary">
          <Building size={20} className="text-blue-600"/> General
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Company Name</label>
            <input 
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={config.general?.companyName || ''}
              onChange={e => updateConfig('general', 'companyName', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Support Email</label>
            <input 
              type="email"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={config.general?.supportEmail || ''}
              onChange={e => updateConfig('general', 'supportEmail', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Time Tracking Settings */}
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-lg font-bold text-neutral-primary">
          <Clock size={20} className="text-green-600"/> Time Tracking
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Max Retroactive Days</label>
            <input 
              type="number"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={config.timeTracking?.maxRetroactiveDays || 0}
              onChange={e => updateConfig('timeTracking', 'maxRetroactiveDays', parseInt(e.target.value))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Max Hours Per Day</label>
            <input 
              type="number"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={config.timeTracking?.maxHoursPerDay || 24}
              onChange={e => updateConfig('timeTracking', 'maxHoursPerDay', parseInt(e.target.value))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Working Days Per Week</label>
            <input 
              type="number"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={config.timeTracking?.workingDaysPerWeek || 5}
              onChange={e => updateConfig('timeTracking', 'workingDaysPerWeek', parseInt(e.target.value))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Escalation Threshold (Days)</label>
            <input 
              type="number"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={config.timeTracking?.escalationThresholdDays || 7}
              onChange={e => updateConfig('timeTracking', 'escalationThresholdDays', parseInt(e.target.value))}
            />
          </div>
        </div>
      </div>

      {/* Document Settings */}
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-lg font-bold text-neutral-primary">
          <FileText size={20} className="text-purple-600"/> Documents
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Max File Size (MB)</label>
            <input 
              type="number"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={config.documents?.maxFileSizeMB || 5}
              onChange={e => updateConfig('documents', 'maxFileSizeMB', parseInt(e.target.value))}
            />
          </div>
        </div>
      </div>

      {/* Integrations */}
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-lg font-bold text-neutral-primary">
          <Globe size={20} className="text-orange-600"/> Integrations
        </h3>
        <div className="grid grid-cols-1 gap-6">
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Slack Webhook URL</label>
            <input 
              type="url"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
              value={config.integrations?.slackWebhookUrl || ''}
              onChange={e => updateConfig('integrations', 'slackWebhookUrl', e.target.value)}
              placeholder="https://hooks.slack.com/services/..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Slack Token</label>
            <input 
              type="text"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
              value={config.integrations?.slackToken || ''}
              onChange={e => updateConfig('integrations', 'slackToken', e.target.value)}
              placeholder="xoxe.xoxp-..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">GitHub Token</label>
            <input 
              type="password"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
              value={config.integrations?.githubToken || ''}
              onChange={e => updateConfig('integrations', 'githubToken', e.target.value)}
              placeholder="ghp_..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Google Client Email</label>
            <input 
              type="email"
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
              value={config.integrations?.googleClientEmail || ''}
              onChange={e => updateConfig('integrations', 'googleClientEmail', e.target.value)}
              placeholder="service-account@project.iam.gserviceaccount.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-secondary mb-2">Google Private Key</label>
            <textarea 
              rows={4}
              className="w-full p-3 bg-neutral-bg rounded-lg border border-neutral-border text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
              value={config.integrations?.googlePrivateKey || ''}
              onChange={e => updateConfig('integrations', 'googlePrivateKey', e.target.value)}
              placeholder="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
            />
          </div>
        </div>
      </div>

      <div className="pt-6 border-t border-neutral-border flex gap-4">
        <button 
          type="submit" 
          disabled={saving} 
          className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save size={16}/> {saving ? 'Saving...' : 'Save Configuration'}
        </button>
        <button 
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 border border-neutral-border rounded-lg hover:bg-gray-50 transition-colors"
        >
          Reset
        </button>
      </div>
    </form>
  );
};

export default SystemSettingsPage;
