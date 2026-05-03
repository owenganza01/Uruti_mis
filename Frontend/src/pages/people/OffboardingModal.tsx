import { useState } from 'react';
import { X, AlertTriangle, ShieldOff } from 'lucide-react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

export default function OffboardingModal({ person, isOpen, onClose, onUpdate }: any) {
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSchedule = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.patch(`${ENDPOINTS.PERSONS.BASE}/${person.id}`, {
        offboardingDate: date
      }, { headers: { Authorization: `Bearer ${token}` } });
      
      onUpdate();
      onClose();
    } catch (err) {
      alert("Failed to schedule offboarding");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
        <div className="bg-red-600 p-6 text-white flex justify-between items-center">
          <div className="flex items-center gap-3">
            <ShieldOff size={24} />
            <h2 className="text-xl font-bold">Schedule Offboarding</h2>
          </div>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        
        <div className="p-6">
          <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-lg mb-6">
            <AlertTriangle className="text-amber-600 shrink-0" size={20} />
            <p className="text-xs text-amber-800 font-medium">
              The system will automatically revoke Google Workspace access and mark this profile as 'Inactive' on the selected date.
            </p>
          </div>

          <label className="block text-sm font-bold text-gray-700 mb-2">Effective Date</label>
          <input 
            type="date" 
            className="w-full border rounded-xl p-3 outline-none focus:ring-2 focus:ring-red-500 mb-6"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <button 
            onClick={handleSchedule}
            disabled={!date || loading}
            className="w-full bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700 transition-all disabled:opacity-50"
          >
            {loading ? 'Processing...' : 'Confirm Offboarding Date'}
          </button>
        </div>
      </div>
    </div>
  );
}
