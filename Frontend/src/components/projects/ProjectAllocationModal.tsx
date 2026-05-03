import React, { useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

interface ProjectAllocationModalProps {
  projectId: string;
  persons: Array<{ id: string; firstName: string; lastName: string }>;
  onClose: () => void;
  onSuccess: () => void;
}

const ProjectAllocationModal: React.FC<ProjectAllocationModalProps> = ({ 
  projectId, 
  persons, 
  onClose, 
  onSuccess 
}) => {
  const [formData, setFormData] = useState({
    person_id: '',
    allocation_pct: 50,
    role: 'Developer',
    start_date: new Date().toISOString().split('T')[0]
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const token = localStorage.getItem('token');
      await axios.post(ENDPOINTS.PROJECTS.ALLOCATE, {
        ...formData,
        project_id: projectId
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.message || "Allocation failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Assign Person to Project</h2>
        
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Select Person</label>
            <select 
              required 
              className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={formData.person_id}
              onChange={e => setFormData({...formData, person_id: e.target.value})}
            >
              <option value="">Choose a person...</option>
              {persons.map((p: any) => (
                <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Allocation Percentage ({formData.allocation_pct}%)
            </label>
            <input 
              type="range" 
              min="10" 
              max="100" 
              step="10"
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              value={formData.allocation_pct}
              onChange={e => setFormData({...formData, allocation_pct: parseInt(e.target.value)})}
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>10%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Project Role</label>
            <input 
              type="text"
              placeholder="e.g. Lead Designer"
              required 
              className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={formData.role}
              onChange={e => setFormData({...formData, role: e.target.value})}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Start Date</label>
            <input 
              type="date"
              required 
              className="w-full border border-gray-200 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              value={formData.start_date}
              onChange={e => setFormData({...formData, start_date: e.target.value})}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button 
              type="button" 
              onClick={onClose} 
              className="flex-1 px-4 py-3 text-gray-600 font-medium hover:bg-gray-100 rounded-xl transition-colors"
              disabled={submitting}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="flex-1 bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={submitting}
            >
              {submitting ? 'Allocating...' : 'Confirm Allocation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProjectAllocationModal;
