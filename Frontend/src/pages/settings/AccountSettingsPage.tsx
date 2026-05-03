import { useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';

const AccountSettingsPage = () => {
  const [formData, setFormData] = useState({ current: '', new: '', confirm: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{type: 'success' | 'error', msg: string} | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.new !== formData.confirm) { setStatus({type: 'error', msg: 'New passwords do not match'}); return; }
    
    setLoading(true); setStatus(null);
    try {
      const token = localStorage.getItem('token');
      await axios.post(ENDPOINTS.USERS.CHANGE_PASSWORD, {
        currentPassword: formData.current,
        newPassword: formData.new
      }, { headers: { Authorization: `Bearer ${token}` } });
      
      setStatus({type: 'success', msg: 'Security credentials updated successfully'});
      setFormData({ current: '', new: '', confirm: '' });
    } catch (err: any) {
      setStatus({type: 'error', msg: err.response?.data?.message || 'Update failed'});
    }
    setLoading(false);
  };

  return (
    <div className="max-w-xl">
      <div className="mb-10">
        <h3 className="text-2xl font-black text-neutral-primary tracking-tight mb-2">Security Credentials</h3>
        <p className="text-sm text-neutral-secondary">Update your password regularly to maintain a high security posture.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-5">
           <div>
              <label className="block text-[10px] font-black text-neutral-muted uppercase tracking-widest mb-2">Current Password</label>
              <div className="relative">
                <input 
                  type={showPass ? "text" : "password"} 
                  className="w-full bg-neutral-bg border border-neutral-border rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-chart-blue outline-none transition-all font-mono"
                  value={formData.current}
                  onChange={e => setFormData({...formData, current: e.target.value})}
                  required
                />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-4 top-3.5 text-neutral-muted">
                  {showPass ? <EyeOff size={18}/> : <Eye size={18}/>}
                </button>
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-[10px] font-black text-neutral-muted uppercase tracking-widest mb-2">New Password</label>
                <input 
                  type={showPass ? "text" : "password"} 
                  className="w-full bg-neutral-bg border border-neutral-border rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-chart-blue outline-none transition-all font-mono"
                  value={formData.new}
                  onChange={e => setFormData({...formData, new: e.target.value})}
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-neutral-muted uppercase tracking-widest mb-2">Confirm New</label>
                <input 
                  type={showPass ? "text" : "password"} 
                  className="w-full bg-neutral-bg border border-neutral-border rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-chart-blue outline-none transition-all font-mono"
                  value={formData.confirm}
                  onChange={e => setFormData({...formData, confirm: e.target.value})}
                  required
                />
              </div>
           </div>
        </div>

        {status && (
          <div className={`p-4 rounded-xl flex items-center gap-3 animate-in slide-in-from-top-2 ${status.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
            {status.type === 'success' ? <CheckCircle2 size={18}/> : <AlertCircle size={18}/>}
            <span className="text-xs font-bold uppercase tracking-tight">{status.msg}</span>
          </div>
        )}

        <button 
          type="submit" 
          disabled={loading}
          className="w-full md:w-auto px-8 py-3 bg-chart-blue text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-blue-600 transition-all shadow-lg shadow-blue-100 disabled:opacity-50"
        >
          {loading ? 'Processing...' : 'Update Credentials'}
        </button>
      </form>
    </div>
  );
};

export default AccountSettingsPage;
