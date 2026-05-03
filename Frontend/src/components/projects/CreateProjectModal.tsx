import { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import { createProject, CreateProjectData } from '../../services/projectService';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { AIFormHelper } from '../ai/AIFormHelper';

interface Person {
  id: string;
  firstName: string;
  lastName: string;
}

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export default function CreateProjectModal({ isOpen, onClose, onCreated }: CreateProjectModalProps) {
  const [formData, setFormData] = useState<CreateProjectData>({
    name: '',
    description: '',
    ownerId: '',
    status: 'Planning',
    budget: undefined,
    startDate: '',
    endDate: '',
    repositoryUrl: ''
  });

  const [persons, setPersons] = useState<Person[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingPersons, setLoadingPersons] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchPersons();
    }
  }, [isOpen]);

  const fetchPersons = async () => {
    try {
      setLoadingPersons(true);
      const token = localStorage.getItem('token');
      const res = await axios.get(ENDPOINTS.PERSONS.BASE, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPersons(res.data.data || []);
    } catch (err) {
      console.error('Failed to fetch persons:', err);
    } finally {
      setLoadingPersons(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('Project name is required');
      return;
    }

    if (!formData.ownerId) {
      setError('Project owner is required');
      return;
    }

    try {
      setLoading(true);
      await createProject(formData);
      
      // Reset form
      setFormData({
        name: '',
        description: '',
        ownerId: '',
        status: 'Planning',
        budget: undefined,
        startDate: '',
        endDate: '',
        repositoryUrl: ''
      });
      
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: keyof CreateProjectData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleAIExtractData = (data: Record<string, any>) => {
    setFormData(prev => ({
      ...prev,
      name: data.name || prev.name,
      description: data.description || prev.description,
      budget: data.budget ? parseFloat(data.budget) : prev.budget,
      startDate: data.startDate || data.start_date || prev.startDate,
      endDate: data.endDate || data.end_date || prev.endDate,
      repositoryUrl: data.repositoryUrl || data.repository_url || prev.repositoryUrl
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-[9999] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-neutral-border px-6 py-6 flex justify-between items-center">
          <h2 className="text-xl font-bold text-neutral-primary">Create New Project</h2>
          <button
            onClick={onClose}
            className="text-neutral-muted hover:text-neutral-primary transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* AI Form Helper */}
          <AIFormHelper 
            formType="project"
            onExtractData={handleAIExtractData}
            helpText="Example: 'Create Website Redesign project, for Q2 2026, budget 50000, start March 1, end June 30'"
          />

          {/* Project Name */}
          <div>
            <label className="block text-sm font-semibold text-neutral-primary mb-2">
              Project Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Enter project name"
              className="w-full px-4 py-2.5 border border-neutral-border rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent transition-all"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-semibold text-neutral-primary mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Describe the project objectives and scope"
              rows={4}
              className="w-full px-4 py-2.5 border border-neutral-border rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent transition-all resize-none"
            />
          </div>

          {/* Owner & Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                Project Owner <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.ownerId}
                onChange={(e) => handleChange('ownerId', e.target.value)}
                className="w-full px-4 py-2.5 border border-neutral-border rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent transition-all"
                required
                disabled={loadingPersons}
              >
                <option value="">
                  {loadingPersons ? 'Loading...' : 'Select owner'}
                </option>
                {persons.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.firstName} {person.lastName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => handleChange('status', e.target.value)}
                className="w-full px-4 py-2.5 border border-neutral-border rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent transition-all"
              >
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                Start Date
              </label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => handleChange('startDate', e.target.value)}
                className="w-full px-4 py-2.5 border border-neutral-border rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                End Date
              </label>
              <input
                type="date"
                value={formData.endDate}
                onChange={(e) => handleChange('endDate', e.target.value)}
                className="w-full px-4 py-2.5 border border-neutral-border rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent transition-all"
              />
            </div>
          </div>

          {/* Budget */}
          <div>
            <label className="block text-sm font-semibold text-neutral-primary mb-2">
              Budget (USD)
            </label>
            <input
              type="number"
              value={formData.budget || ''}
              onChange={(e) => handleChange('budget', e.target.value ? parseFloat(e.target.value) : undefined)}
              placeholder="0.00"
              step="0.01"
              min="0"
              className="w-full px-4 py-2.5 border border-neutral-border rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent transition-all"
            />
          </div>

          {/* Repository URL */}
          <div>
            <label className="block text-sm font-semibold text-neutral-primary mb-2">
              Repository URL
            </label>
            <input
              type="url"
              value={formData.repositoryUrl}
              onChange={(e) => handleChange('repositoryUrl', e.target.value)}
              placeholder="https://github.com/org/repo"
              className="w-full px-4 py-2.5 border border-neutral-border rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent transition-all"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-neutral-border">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-neutral-border rounded-lg text-neutral-secondary hover:bg-gray-50 font-medium transition-colors"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2.5 bg-chart-blue text-white rounded-lg hover:bg-blue-700 font-medium transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Project'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
