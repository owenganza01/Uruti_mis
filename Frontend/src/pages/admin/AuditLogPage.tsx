import { useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { ENDPOINTS, buildUrl } from '../../config/api';
import { Eye } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { Breadcrumbs } from '../../components';

export default function AuditLogPage() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageLimit, setPageLimit] = useState(20);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await axios.get(
        buildUrl(ENDPOINTS.ADMIN.AUDIT_LOGS, { page: currentPage, limit: pageLimit }),
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setLogs(res.data.data);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [currentPage, pageLimit]);

  const getActionColor = (action: string) => {
    switch (action) {
      case 'CREATE': return 'text-green-600 bg-green-50';
      case 'UPDATE': return 'text-blue-600 bg-blue-50';
      case 'DELETE': return 'text-red-600 bg-red-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto p-8">
        <div className="text-center text-gray-500">{t('common.loading')}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-12 space-y-6">
        <Breadcrumbs />
        <PageHeader 
          title={t('audit.title')} 
          subtitle={t('audit.subtitle')}
        />

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wide border-b border-gray-200">
            <tr>
              <th className="px-6 py-4">{t('audit.timestamp')}</th>
              <th className="px-6 py-4">{t('audit.action')}</th>
              <th className="px-6 py-4">{t('audit.entityType')}</th>
              <th className="px-6 py-4">{t('audit.performedBy')}</th>
              <th className="px-6 py-4 text-right">{t('audit.details')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                  {t('audit.noLogs')}
                </td>
              </tr>
            ) : (
              logs.map((log: any) => (
                <tr key={log.id} className="hover:bg-gray-50 transition-colors text-sm">
                  <td className="px-6 py-4 text-gray-600 font-medium">
                    {new Date(log.performed_at).toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${getActionColor(log.action)}`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-800 font-semibold uppercase text-xs">
                    {log.entity_type}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-medium text-gray-800">{log.performer_name || 'System'}</span>
                      <span className="text-xs text-gray-500">{log.performer_email || 'N/A'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => setSelectedLog(log)}
                      className="p-2 hover:bg-blue-50 rounded-lg text-blue-600 transition-colors"
                      title="View details"
                    >
                      <Eye size={18} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-gray-50 px-4 py-3 flex items-center justify-between border-t border-gray-200">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-700">Show:</span>
              <select
                value={pageLimit}
                onChange={(e) => {
                  setPageLimit(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 border border-gray-300 rounded text-sm"
              >
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded"
              >
                First
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded"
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
                className="px-3 py-1 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded"
              >
                →
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed rounded"
              >
                Last
              </button>
            </div>
          </div>
        )}
      </div>

      {/* JSON Diff Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[80vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="p-6 border-b flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-lg text-gray-800">
                {t('audit.changeDetails')}: {selectedLog.entity_type} #{selectedLog.entity_id.slice(0, 8)}
              </h3>
              <button 
                onClick={() => setSelectedLog(null)} 
                className="text-3xl font-light text-gray-500 hover:text-gray-700 leading-none"
              >
                &times;
              </button>
            </div>
            <div className="flex-1 overflow-auto p-6 grid grid-cols-2 gap-6 bg-white">
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase mb-2">{t('audit.before')}</p>
                <pre className="p-4 bg-gray-50 rounded-lg text-xs font-mono overflow-auto max-h-96 border border-gray-200">
                  {selectedLog.before_data ? JSON.stringify(selectedLog.before_data, null, 2) : 'None (New Record)'}
                </pre>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase mb-2">{t('audit.after')}</p>
                <pre className="p-4 bg-blue-50 rounded-lg text-xs font-mono overflow-auto max-h-96 border border-blue-200">
                  {JSON.stringify(selectedLog.after_data, null, 2)}
                </pre>
              </div>
            </div>
            <div className="p-4 bg-gray-50 border-t flex justify-between items-center">
              <div className="text-sm text-gray-600">
                <span className="font-semibold">Performed by:</span> {selectedLog.performer_name || 'System'}
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
