import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { ChevronLeft, Calendar, Target, CheckCircle2, Plus, Trash2, DollarSign, User } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { PredictiveInsights } from '../../components/dashboard/PredictiveInsights';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { usePermissions } from '../../hooks/usePermissions';

interface Milestone {
  id: string;
  name: string;
  description: string;
  dueDate: string;
  completedDate?: string;
  status: 'Not Started' | 'In Progress' | 'Completed';
}

interface Project {
  id: string;
  name: string;
  description: string;
  status: string;
  budget: string;
  ownerName: string;
  start_date: string;
  end_date: string;
  repository_url?: string;
}

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canManageProjects } = usePermissions();
  const [project, setProject] = useState<Project | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMilestone, setNewMilestone] = useState({
    name: '',
    description: '',
    dueDate: '',
    status: 'Not Started' as const
  });
  const [githubStatus, setGithubStatus] = useState<any>(null);
  const [syncing, setSyncing] = useState(false);

  const checkGithubSync = async () => {
    setSyncing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${ENDPOINTS.PROJECTS.BASE}/${id}/github-sync`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setGithubStatus(res.data.data);
    } catch (err: any) {
      console.error('Sync failed:', err);
      setError(err.response?.data?.message || 'Failed to verify GitHub sync');
    } finally {
      setSyncing(false);
    }
  };

  const fetchData = async () => {
    try {
      setError('');
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      
      // Fetch project details and milestones in parallel using direct ID endpoint
      const [projRes, mileRes] = await Promise.all([
        axios.get(`${ENDPOINTS.PROJECTS.BASE}/${id}`, { headers }),
        axios.get(`${ENDPOINTS.PROJECTS.BASE}/${id}/milestones`, { headers })
      ]);

      setProject(projRes.data.data);
      setMilestones(mileRes.data.data);
    } catch (err: any) {
      console.error('Failed to fetch project data:', err);
      const errorMessage = typeof err.response?.data?.message === 'string' 
        ? err.response.data.message 
        : 'Failed to load project. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id]);

  const updateMilestoneStatus = async (mId: string, newStatus: string) => {
    try {
      const token = localStorage.getItem('token');
      await axios.patch(
        `${ENDPOINTS.PROJECTS.BASE}/milestones/${mId}`, 
        { status: newStatus }, 
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchData();
    } catch (err) {
      console.error('Failed to update milestone:', err);
      alert('Failed to update milestone');
    }
  };

  const deleteMilestone = async (mId: string) => {
    if (!confirm('Are you sure you want to delete this milestone?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${ENDPOINTS.PROJECTS.BASE}/milestones/${mId}`, 
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchData();
    } catch (err) {
      console.error('Failed to delete milestone:', err);
      alert('Delete failed');
    }
  };

  const createNewMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${ENDPOINTS.PROJECTS.BASE}/${id}/milestones`,
        newMilestone,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setShowAddModal(false);
      setNewMilestone({ name: '', description: '', dueDate: '', status: 'Not Started' });
      fetchData();
    } catch (err) {
      console.error('Failed to create milestone:', err);
      alert('Failed to create milestone');
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1600px] mx-auto px-8 py-12">
        <div className="text-center text-gray-500">Loading Project...</div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="max-w-[1600px] mx-auto px-8 py-12">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-red-600">
          {error || 'Project not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto px-8 py-12 space-y-8 animate-in fade-in duration-500">
      <button 
        onClick={() => navigate('/projects')} 
        className="flex items-center text-gray-600 hover:text-blue-600 transition-colors text-sm font-medium uppercase tracking-wide"
      >
        <ChevronLeft size={16} className="mr-1" /> Back to Projects
      </button>

      <PageHeader 
        title={project.name} 
        subtitle={project.description || 'Project Overview'}
        actions={
          canManageProjects && (
            <button 
              onClick={() => setShowAddModal(true)} 
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              <Plus size={18} /> Add Milestone
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: AI Predictive Insights + Milestone Timeline */}
        <div className="lg:col-span-2 space-y-6">
          {/* AI Predictive Insights Section - Optional */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <ErrorBoundary>
              <PredictiveInsights projectId={id as string} />
            </ErrorBoundary>
          </div>

          <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide flex items-center gap-2">
            <Target size={16} className="text-blue-600" /> Project Roadmap
          </h3>

          <div className="relative border-l-2 border-gray-200 ml-4 pl-8 space-y-8">
            {milestones.length === 0 && (
              <p className="text-gray-500 text-sm italic">No milestones defined yet.</p>
            )}
            {milestones.map((m) => (
              <div key={m.id} className="relative">
                {/* Timeline Dot */}
                <div className={`absolute -left-[41px] top-1 w-5 h-5 rounded-full border-4 border-white shadow-sm ${
                  m.status === 'Completed' ? 'bg-green-500' : m.status === 'In Progress' ? 'bg-blue-500' : 'bg-gray-400'
                }`} />
                
                <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all group">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-gray-800">{m.name}</h4>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full uppercase ${
                        m.status === 'Completed' ? 'bg-green-50 text-green-700' : 
                        m.status === 'In Progress' ? 'bg-blue-50 text-blue-600' : 
                        'bg-gray-50 text-gray-600'
                      }`}>
                        {m.status}
                      </span>
                      {canManageProjects && (
                        <button 
                          onClick={() => deleteMilestone(m.id)} 
                          className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mb-4">{m.description}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-medium text-gray-500">
                      <Calendar size={14} /> Due: {new Date(m.dueDate).toLocaleDateString()}
                    </div>
                    {canManageProjects && m.status !== 'Completed' && (
                      <button 
                        onClick={() => updateMilestoneStatus(m.id, 'Completed')}
                        className="text-xs font-semibold text-green-600 uppercase hover:underline flex items-center gap-1"
                      >
                        <CheckCircle2 size={12} /> Mark Complete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Project Stats */}
        <div className="space-y-6">
          {/* GitHub Integration */}
          {project.repository_url && (
            <div className="bg-white p-6 rounded-xl border border-neutral-border shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide flex items-center gap-2">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.042-1.416-4.042-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
                  GitHub Integration
                </h3>
                <button 
                  onClick={checkGithubSync}
                  disabled={syncing}
                  className="text-xs font-bold text-chart-blue uppercase hover:underline disabled:opacity-50"
                >
                  {syncing ? 'Verifying...' : 'Check Sync'}
                </button>
              </div>
              
              {githubStatus ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Repository</span>
                    <span className="font-mono text-xs">{githubStatus.repoInfo.fullName}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Collaborators</span>
                    <span className="font-semibold">{githubStatus.repoInfo.collaborators?.length || 0} users</span>
                  </div>
                  <div className="mt-3 p-2 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded uppercase text-center">
                    Repository Linked & Accessible
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-500 italic">Click "Check Sync" to verify repository access and team membership.</p>
              )}
            </div>
          )}

          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
            <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide mb-4">Project Info</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500 flex items-center gap-2">
                  <User size={14} /> Owner
                </span>
                <span className="text-xs font-semibold text-gray-800">{project.ownerName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500 flex items-center gap-2">
                  <DollarSign size={14} /> Budget
                </span>
                <span className="text-xs font-semibold text-gray-800">
                  ${Number(project.budget || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">Status</span>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                  project.status === 'Active' ? 'bg-green-50 text-green-700' : 
                  project.status === 'Completed' ? 'bg-blue-50 text-blue-600' : 
                  'bg-gray-50 text-gray-600'
                }`}>
                  {project.status}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">Start Date</span>
                <span className="text-xs font-medium text-gray-700">
                  {new Date(project.start_date).toLocaleDateString()}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">End Date</span>
                <span className="text-xs font-medium text-gray-700">
                  {new Date(project.end_date).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 p-6 rounded-xl border border-blue-100">
            <h3 className="text-sm font-bold text-blue-900 uppercase tracking-wide mb-4">Progress</h3>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-blue-700">Milestones</span>
                  <span className="font-semibold text-blue-900">
                    {milestones.filter(m => m.status === 'Completed').length} / {milestones.length}
                  </span>
                </div>
                <div className="h-2 bg-blue-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-600 transition-all duration-500"
                    style={{ 
                      width: `${milestones.length ? (milestones.filter(m => m.status === 'Completed').length / milestones.length) * 100 : 0}%` 
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Milestone Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full shadow-xl">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Add New Milestone</h3>
            <form onSubmit={createNewMilestone} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={newMilestone.name}
                  onChange={(e) => setNewMilestone({ ...newMilestone, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Milestone name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  required
                  value={newMilestone.description}
                  onChange={(e) => setNewMilestone({ ...newMilestone, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  rows={3}
                  placeholder="Milestone description"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={newMilestone.dueDate}
                  onChange={(e) => setNewMilestone({ ...newMilestone, dueDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={newMilestone.status}
                  onChange={(e) => setNewMilestone({ ...newMilestone, status: e.target.value as any })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="Not Started">Not Started</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setNewMilestone({ name: '', description: '', dueDate: '', status: 'Not Started' });
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors"
                >
                  Create Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
