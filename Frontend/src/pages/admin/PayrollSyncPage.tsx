import { useEffect, useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { RefreshCw, DollarSign } from 'lucide-react';

export default function PayrollSyncPage() {
  const [data, setData] = useState([]);
  const [syncing, setSyncing] = useState(false);

  const fetchPreview = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${ENDPOINTS.REPORTS.WEEKLY_DIGEST.replace('weekly-digest', 'payroll-preview')}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setData(res.data.data);
    } catch (err) { console.error(err); }
  };
  
  useEffect(() => { fetchPreview(); }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${ENDPOINTS.REPORTS.WEEKLY_DIGEST.replace('weekly-digest', 'payroll-sync')}`, { data }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert("Payroll Dispatched!");
    } catch (err) { alert("Dispatch Error"); }
    setSyncing(false);
  };

  return (
    <div className="animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h2 className="text-xl font-bold text-neutral-primary flex items-center gap-2"><DollarSign/> Monthly Payouts</h2>
          <p className="text-sm text-neutral-muted">Calculate and push stipends to external provider</p>
        </div>
        <button onClick={handleSync} disabled={syncing || data.length === 0} className="btn-primary flex items-center gap-2">
          <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} /> 
          {syncing ? 'Processing...' : 'Push to Payroll'}
        </button>
      </div>

      <div className="bg-neutral-bg rounded-xl overflow-hidden border border-neutral-border">
        <table className="w-full text-left">
          <thead className="bg-gray-100 text-[10px] font-bold text-neutral-muted uppercase tracking-widest border-b border-neutral-border">
            <tr>
              <th className="px-6 py-3">Employee</th>
              <th className="px-6 py-3">Hours</th>
              <th className="px-6 py-3 text-right">Payment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-border">
            {data.map((row: any) => (
              <tr key={row.personId} className="text-xs hover:bg-white transition-colors">
                <td className="px-6 py-4 font-bold text-neutral-primary">{row.name}</td>
                <td className="px-6 py-4">{row.totalHours}h</td>
                <td className="px-6 py-4 text-right font-black text-chart-green">${parseFloat(row.calculatedPay).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
