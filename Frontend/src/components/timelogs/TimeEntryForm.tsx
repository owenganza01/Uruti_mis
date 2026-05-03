import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { Send } from 'lucide-react';
import { useLocation } from 'react-router-dom';

interface Project {
  id: string;
  name: string;
  status: string;
}

const TimeEntryForm = ({ onSuccess }: { onSuccess: () => void }) => {
  const location = useLocation();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    projectId: '',
    hours: 1.0,
    workDate: new Date().toISOString().split('T')[0],
    activityType: 'Development',
    description: ''
  });

  // Calculate the minimum date allowed (14 days ago)
  const minDate = new Date();
  minDate.setDate(minDate.getDate() - 14);
  const minDateStr = minDate.toISOString().split('T')[0];

  // Handle auto-fill from timer navigation
  useEffect(() => {
    const state = location.state as { autoFillHours?: number } | null;
    if (state?.autoFillHours) {
      setFormData(prev => ({ ...prev, hours: state.autoFillHours! }));
      // Clear the state to prevent persistence on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    const fetchMyProjects = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(ENDPOINTS.PROJECTS.MY_PROJECTS, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setProjects(res.data.data);
      } catch (err) {
        console.error('Failed to fetch projects', err);
        setError('Failed to load projects');
      }
    };
    fetchMyProjects();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      await axios.post(ENDPOINTS.TIME_LOGS.BASE, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFormData({ ...formData, description: '', hours: 1.0 });
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to log time");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Project</label>
            <select 
              required 
              className="w-full border border-gray-200 rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={formData.projectId}
              onChange={e => setFormData({...formData, projectId: e.target.value})}
            >
              <option value="">Select Project</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Date <span className="text-xs text-gray-500">(Last 14 days)</span>
            </label>
            <input 
              type="date" 
              required 
              min={minDateStr}
              max={new Date().toISOString().split('T')[0]}
              className="w-full border border-gray-200 rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={formData.workDate}
              onChange={e => setFormData({...formData, workDate: e.target.value})}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Hours <span className="text-xs text-gray-500">(0.25 increments)</span>
            </label>
            <input 
              type="number" 
              required 
              step="0.25" 
              min="0.25" 
              max="24"
              className="w-full border border-gray-200 rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={formData.hours}
              onChange={e => setFormData({...formData, hours: parseFloat(e.target.value)})}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Activity Type</label>
            <select 
              className="w-full border border-gray-200 rounded-lg p-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={formData.activityType}
              onChange={e => setFormData({...formData, activityType: e.target.value})}
            >
              {['Development', 'Design', 'Testing', 'Documentation', 'Meeting', 'Training'].map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea 
            required 
            placeholder="What did you work on?"
            className="w-full border border-gray-200 rounded-lg p-2 h-20 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
            value={formData.description}
            onChange={e => setFormData({...formData, description: e.target.value})}
          />
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed transition-colors"
        >
          <Send size={18} /> {loading ? 'Submitting...' : 'Log Time'}
        </button>
      </form>
    </div>
  );
};

export default TimeEntryForm;
