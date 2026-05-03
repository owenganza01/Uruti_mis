import { useState, useEffect } from 'react';
import axios from 'axios';
import { ENDPOINTS, buildUrl } from '../../config/api';
import TimeEntryForm from '../../components/timelogs/TimeEntryForm';
import { History, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { Breadcrumbs } from '../../components';
import { usePermissions } from '../../hooks/usePermissions';

interface TimeLog {
  id: string;
  date: string;
  hours: number;
  activity_type: string;
  description: string;
  approved: boolean;
  project_id?: string;
  project_name?: string;
  person_name?: string;
  person_id?: string;
}

const TimelogsPage = () => {
  const { canApproveTime } = usePermissions();
  const [myLogs, setMyLogs] = useState<TimeLog[]>([]);
  const [pendingLogs, setPendingLogs] = useState<TimeLog[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'entry' | 'myLogs' | 'pending'>('entry');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [pageLimit, setPageLimit] = useState(10);

  useEffect(() => {
    if (activeTab === 'myLogs') {
      fetchLogs();
    } else if (activeTab === 'pending' && canApproveTime) {
      fetchPending();
    }
  }, [refresh, canApproveTime, activeTab, currentPage, pageLimit]);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      // Fetch user's own logs with pagination
      const myLogsRes = await axios.get(
        buildUrl(ENDPOINTS.TIME_LOGS.BASE, { page: currentPage, limit: pageLimit }),
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      setMyLogs(myLogsRes.data.data || []);
      setTotalPages(myLogsRes.data.totalPages || 1);
      setTotalRecords(myLogsRes.data.totalRecords || 0);
    } catch (err) {
      console.error('Failed to fetch logs', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPending = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await axios.get(
        buildUrl(ENDPOINTS.TIME_LOGS.BASE + '/pending', { page: currentPage, limit: pageLimit }),
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      setPendingLogs(res.data.data || []);
      setTotalPages(res.data.totalPages || 1);
      setTotalRecords(res.data.totalRecords || 0);
    } catch (err) {
      console.error('Failed to fetch pending logs', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    try {
      const token = localStorage.getItem('token');
      const url = `${ENDPOINTS.TIME_LOGS.BASE}/${id}/${action}`;
      
      if (action === 'reject') {
        const reason = prompt("Enter rejection reason:");
        if (reason === null) return; // Cancelled
        await axios.patch(url, { reason }, { headers: { Authorization: `Bearer ${token}` } });
      } else {
        await axios.patch(url, {}, { headers: { Authorization: `Bearer ${token}` } });
      }
      
      setRefresh(r => r + 1); // Refresh list
    } catch (err) {
      alert("Action failed. Please try again.");
      console.error('Failed to perform action:', err);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      Pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: AlertCircle },
      Approved: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle },
      Rejected: { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle }
    };
    const variant = variants[status as keyof typeof variants] || variants.Pending;
    const Icon = variant.icon;
    
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${variant.bg} ${variant.text}`}>
        <Icon size={14} />
        {status}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-12 space-y-8">
        <Breadcrumbs />
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Time Tracking</h1>
          <p className="text-gray-500">Log your daily activities and view submission history.</p>
        </div>

      {/* Analytical Tab Navigation */}
      <div className="flex items-center gap-8 border-b border-neutral-border mb-8 overflow-x-auto">
        <button
          onClick={() => setActiveTab('entry')}
          className={`pb-4 text-xs font-bold uppercase tracking-widest transition-all relative flex items-center gap-2
            ${activeTab === 'entry' 
              ? 'text-chart-blue' 
              : 'text-neutral-muted hover:text-neutral-secondary'}
          `}
        >
          <Clock size={16} />
          New Entry
          {activeTab === 'entry' && (
            <div className="absolute bottom-0 left-0 w-full h-0.5 bg-chart-blue rounded-full" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('myLogs')}
          className={`pb-4 text-xs font-bold uppercase tracking-widest transition-all relative flex items-center gap-2
            ${activeTab === 'myLogs' 
              ? 'text-chart-blue' 
              : 'text-neutral-muted hover:text-neutral-secondary'}
          `}
        >
          <History size={16} />
          My Logs
          {activeTab === 'myLogs' && (
            <div className="absolute bottom-0 left-0 w-full h-0.5 bg-chart-blue rounded-full" />
          )}
        </button>
        {canApproveTime && (
          <button
            onClick={() => setActiveTab('pending')}
            className={`pb-4 text-xs font-bold uppercase tracking-widest transition-all relative flex items-center gap-2
              ${activeTab === 'pending' 
                ? 'text-chart-blue' 
                : 'text-neutral-muted hover:text-neutral-secondary'}
            `}
          >
            <AlertCircle size={16} />
            Pending Approvals
            {activeTab === 'pending' && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-chart-blue rounded-full" />
            )}
          </button>
        )}
      </div>

      {/* New Entry Tab */}
      {activeTab === 'entry' && (
        <section>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Clock className="text-blue-600" size={20} /> New Time Entry
          </h2>
          <TimeEntryForm onSuccess={() => setRefresh(r => r + 1)} />
        </section>
      )}

      {/* My Logs Tab */}
      {activeTab === 'myLogs' && (
        <section>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <History className="text-gray-600" size={20} /> My Time Logs
          </h2>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-gray-400 text-sm">Loading...</div>
            ) : myLogs.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-sm">
                No time logs yet. Start by creating a new entry!
              </div>
            ) : (
              <>
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Project</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Activity</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hours</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {myLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {new Date(log.date).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {log.project_name || 'N/A'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {log.activity_type}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {log.hours}h
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate">
                          {log.description}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {getStatusBadge(log.approved ? 'approved' : 'pending')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="bg-gray-50 px-4 py-3 flex items-center justify-between border-t border-gray-200">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-700">
                        Showing {myLogs.length > 0 ? ((currentPage - 1) * pageLimit) + 1 : 0} - {Math.min(currentPage * pageLimit, totalRecords)} of {totalRecords} logs
                      </span>
                      <label className="text-sm text-gray-700 ml-4">Show:</label>
                      <select
                        value={pageLimit}
                        onChange={(e) => {
                          setPageLimit(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        className="px-2 py-1 border border-gray-300 rounded text-sm"
                      >
                        <option value="5">5</option>
                        <option value="10">10</option>
                        <option value="25">25</option>
                        <option value="50">50</option>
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
          </div>
        </section>
      )}

      {/* Pending Approvals Tab (Manager/Admin only) */}
      {activeTab === 'pending' && canApproveTime && (
        <section className="animate-in fade-in slide-in-from-bottom-4">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <AlertCircle className="text-orange-600" size={20} /> Pending Approvals
          </h2>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-12 text-center">
                <div className="text-gray-500">Loading pending approvals...</div>
              </div>
            ) : pendingLogs.length === 0 ? (
              <div className="p-12 text-center">
                <CheckCircle className="mx-auto text-green-200 mb-4" size={48} />
                <p className="text-gray-500 font-medium">All caught up! No logs pending approval.</p>
              </div>
            ) : (
              <>
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Employee</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Project</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hours</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {pendingLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                          {log.person_name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {new Date(log.date).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {log.project_name || 'N/A'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-blue-600">
                          {log.hours}h
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                          {log.description}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap space-x-2">
                          <button 
                            onClick={() => handleAction(log.id, 'approve')}
                            className="px-3 py-1 bg-green-50 text-green-700 rounded-md text-xs font-bold hover:bg-green-100 transition-colors"
                          >
                            Approve
                          </button>
                          <button 
                            onClick={() => handleAction(log.id, 'reject')}
                            className="px-3 py-1 bg-red-50 text-red-700 rounded-md text-xs font-bold hover:bg-red-100 transition-colors"
                          >
                            Reject
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="bg-gray-50 px-4 py-3 flex items-center justify-between border-t border-gray-200">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-700">
                        Showing {pendingLogs.length > 0 ? ((currentPage - 1) * pageLimit) + 1 : 0} - {Math.min(currentPage * pageLimit, totalRecords)} of {totalRecords} logs
                      </span>
                      <label className="text-sm text-gray-700 ml-4">Show:</label>
                      <select
                        value={pageLimit}
                        onChange={(e) => {
                          setPageLimit(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        className="px-2 py-1 border border-gray-300 rounded text-sm"
                      >
                        <option value="5">5</option>
                        <option value="10">10</option>
                        <option value="25">25</option>
                        <option value="50">50</option>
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
          </div>
        </section>
      )}
      </div>
    </div>
  );
};

export default TimelogsPage;
