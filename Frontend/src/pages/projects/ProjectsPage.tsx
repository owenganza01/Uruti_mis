import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Plus, ExternalLink } from 'lucide-react';
import { fetchProjects } from '../../services/projectService';
import CreateProjectModal from '../../components/projects/CreateProjectModal';
import PageHeader from '../../components/layout/PageHeader';
import { Breadcrumbs } from '../../components';
import { usePermissions } from '../../hooks/usePermissions';

const ProjectsPage = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [pageLimit, setPageLimit] = useState(9);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const { isAdmin, isManager } = usePermissions();

  useEffect(() => {
    loadProjects();
  }, [currentPage, pageLimit]);

  const loadProjects = async () => {
    try {
      setLoading(true);
      const response = await fetchProjects({
        page: currentPage,
        limit: pageLimit
      });
      setProjects(response.data);
      setTotalPages(response.totalPages || 1);
      setTotalRecords(response.totalRecords || 0);
    } catch (error) {
      console.error('Failed to fetch projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleProjectCreated = () => {
    setCurrentPage(1); // Reset to first page to see the new project
    loadProjects();
  };

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-12">
        <Breadcrumbs />
        <PageHeader
          title="Projects"
          subtitle="Manage and track all project initiatives"
          actions={
            (isAdmin || isManager) && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-2 bg-chart-blue text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                <Plus size={20} /> Create Project
              </button>
            )
          }
        />

        <div className="text-sm text-neutral-muted mb-8">
          Showing {projects.length > 0 ? ((currentPage - 1) * pageLimit) + 1 : 0} - {Math.min(currentPage * pageLimit, totalRecords)} of {totalRecords} projects
        </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="text-gray-500">Loading projects...</div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project: any) => (
              <div 
                key={project.id} 
                onClick={() => navigate(`/projects/${project.id}`)}
                className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                    <Briefcase size={24} />
                  </div>
                  <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                    project.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                  }`}>
                    {project.status}
                  </span>
                </div>
                <h3 className="text-lg font-bold mb-2 group-hover:text-blue-600 transition-colors">{project.name}</h3>
                <p className="text-gray-500 text-sm mb-4 line-clamp-2">{project.description}</p>
                <div className="pt-4 border-t flex justify-between items-center">
                  <span className="text-xs text-gray-400">Owner: {project.ownerName}</span>
                  {project.repositoryUrl && (
                    <a href={project.repositoryUrl} target="_blank" className="text-blue-600 hover:text-blue-800">
                      <ExternalLink size={18} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-8 bg-gray-50 px-4 py-3 flex items-center justify-between border-t border-gray-200 rounded-lg">
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-700">Show:</label>
                <select
                  value={pageLimit}
                  onChange={(e) => {
                    setPageLimit(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 border border-gray-300 rounded text-sm"
                >
                  <option value="6">6</option>
                  <option value="9">9</option>
                  <option value="12">12</option>
                  <option value="24">24</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-3 py-1 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded"
                >
                  First
                </button>
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-3 py-1 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded"
                >
                  ←
                </button>
                <span className="text-sm text-gray-700">
                  Page <span className="font-medium">{currentPage}</span> of{' '}
                  <span className="font-medium">{totalPages}</span>
                </span>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="relative inline-flex items-center px-3 py-1 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded"
                >
                  →
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="relative inline-flex items-center px-3 py-1 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded"
                >
                  Last
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Project Modal */}
      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={handleProjectCreated}
      />
      </div>
    </div>
  );
};

export default ProjectsPage;
