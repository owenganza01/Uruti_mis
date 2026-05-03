import { useState, useEffect } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import PageHeader from '../../components/layout/PageHeader';
import { Breadcrumbs } from '../../components';
import { usePermissions } from '../../hooks/usePermissions';
import { Mail, Calendar, User, Briefcase, RefreshCw, CheckCircle, Download, Filter } from 'lucide-react';

interface TeamStat {
  person_id: string;
  name: string;
  email: string;
  total_hours: number;
  projects: string[];
}

interface SupervisorReport {
  supervisorId?: number;
  supervisorName: string;
  teamStats: TeamStat[];
}

interface ReportData {
  startDate: string;
  endDate: string;
  isAdmin?: boolean;
  supervisorCount?: number;
  reports: SupervisorReport[] | TeamStat[];
}

const ReportsPage = () => {
  const { isAdmin } = usePermissions();
  
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [successMsg, setSuccessMessage] = useState('');
  const [error, setError] = useState('');
  const [selectedSupervisor, setSelectedSupervisor] = useState<string>('');

  const fetchReport = async (supervisorIdFilter?: string) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      let url = ENDPOINTS.REPORTS.WEEKLY_DIGEST;
      if (supervisorIdFilter) {
        url += `?supervisorId=${supervisorIdFilter}`;
      }
      
      const res = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        setData(res.data.data);
        if (res.data.data.isAdmin && !supervisorIdFilter) {
          setSelectedSupervisor('');
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleSendEmail = async () => {
    try {
      setSending(true);
      const token = localStorage.getItem('token');
      await axios.post(ENDPOINTS.REPORTS.SEND_WEEKLY_DIGEST, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSuccessMessage('Weekly digest sent to your email successfully!');
      setTimeout(() => setSuccessMessage(''), 5000);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to send email');
    } finally {
      setSending(false);
    }
  };

  const handleDownloadPDF = async () => {
    try {
      const token = localStorage.getItem('token');
      let url = ENDPOINTS.REPORTS.DOWNLOAD_PDF;
      if (selectedSupervisor && isAdmin) {
        url += `?supervisorId=${selectedSupervisor}`;
      }
      
      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });

      const url_blob = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url_blob;
      link.setAttribute('download', `weekly-report-${new Date().toISOString().split('T')[0]}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Failed to download PDF');
    }
  };

  const handleSupervisorFilter = (supervisorId: string) => {
    setSelectedSupervisor(supervisorId);
    fetchReport(supervisorId);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-chart-blue"></div>
          <p className="text-gray-500 text-sm">Generating report...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center text-red-600 bg-red-50 rounded-lg border border-red-200">
        <p>{error}</p>
        <button onClick={() => fetchReport()} className="mt-4 text-sm underline hover:text-red-800">Try Again</button>
      </div>
    );
  }

  // Get list of supervisors for admin filtering
  const supervisorList = data?.isAdmin && Array.isArray(data?.reports) && data.reports.length > 0 && 'supervisorId' in data.reports[0]
    ? (data.reports as SupervisorReport[]).map(r => ({
        id: r.supervisorId,
        name: r.supervisorName
      }))
    : [];

  // Get current report(s) to display
  const getCurrentReports = () => {
    if (!data) return [];
    
    if (data.isAdmin) {
      if (selectedSupervisor) {
        return (data.reports as SupervisorReport[]).filter(r => r.supervisorId?.toString() === selectedSupervisor);
      }
      return data.reports as SupervisorReport[];
    } else {
      // Manager view - single report
      return [{ supervisorName: 'My Team', teamStats: data.reports as TeamStat[] }];
    }
  };

  const currentReports = getCurrentReports();
  const totalTeamMembers = currentReports.reduce((sum, report) => sum + report.teamStats.length, 0);

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-12 animate-in fade-in duration-500">
        <Breadcrumbs />
        <PageHeader 
          title="Team Reports" 
          subtitle={isAdmin ? 'System-wide activity summary' : 'Weekly team activity summary and digest'}
          actions={
            <div className="flex gap-3">
              <button 
                onClick={() => fetchReport(selectedSupervisor)} 
                className="btn-secondary flex items-center gap-2"
                title="Refresh Data"
              >
                <RefreshCw size={16} /> Refresh
              </button>
              <button 
                onClick={handleDownloadPDF}
                className="btn-secondary flex items-center gap-2"
                title="Download PDF"
              >
                <Download size={16} /> PDF
              </button>
              {!isAdmin && (
                <button 
                  onClick={handleSendEmail} 
                  disabled={sending || totalTeamMembers === 0}
                  className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {sending ? (
                    <>Sending...</>
                  ) : (
                    <><Mail size={16} /> Send Email Digest</>
                  )}
                </button>
              )}
            </div>
          }
        />

        {successMsg && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center gap-2 animate-in slide-in-from-top-2">
            <CheckCircle size={18} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Date Range Card */}
        <div className="bg-white rounded-xl border border-neutral-border shadow-sm p-4 mb-6 flex items-center gap-3">
          <div className="bg-blue-50 p-2 rounded-lg text-chart-blue">
            <Calendar size={20} />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Current Week</p>
            <p className="text-sm font-medium text-gray-900">
              {new Date(data?.startDate || '').toLocaleDateString()} — {new Date(data?.endDate || '').toLocaleDateString()}
            </p>
          </div>
        </div>

        {/* Admin Filter Card */}
        {isAdmin && supervisorList.length > 1 && (
          <div className="bg-white rounded-xl border border-neutral-border shadow-sm p-4 mb-6">
            <div className="flex items-center gap-3 mb-3">
              <Filter size={18} className="text-chart-blue" />
              <span className="text-sm font-bold text-gray-700 uppercase tracking-wide">Filter by Manager</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleSupervisorFilter('')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  selectedSupervisor === ''
                    ? 'bg-chart-blue text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All Managers
              </button>
              {supervisorList.map((sup) => (
                <button
                  key={sup.id}
                  onClick={() => handleSupervisorFilter(sup.id?.toString() || '')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    selectedSupervisor === sup.id?.toString()
                      ? 'bg-chart-blue text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {sup.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Reports Sections */}
        {currentReports.length === 0 ? (
          <div className="bg-white rounded-xl border border-neutral-border shadow-dashboard p-12 text-center text-gray-500">
            No reports found.
          </div>
        ) : (
          currentReports.map((report, reportIdx) => (
            <div key={reportIdx} className="mb-8">
              {/* Team Header */}
              {isAdmin && (
                <div className="mb-4 pb-4 border-b border-gray-200">
                  <h2 className="text-lg font-bold text-gray-900">{report.supervisorName}'s Team</h2>
                </div>
              )}

              {/* Stats Table */}
              <div className="bg-white rounded-xl border border-neutral-border shadow-dashboard overflow-hidden">
                <div className="px-6 py-4 border-b border-neutral-border bg-gray-50/50 flex justify-between items-center">
                  <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">
                    Team Activity ({report.teamStats.length})
                  </h3>
                </div>

                {report.teamStats.length === 0 ? (
                  <div className="p-12 text-center text-gray-500">
                    No active team members found.
                  </div>
                ) : (
                  <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-neutral-border text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-6 py-3">Employee</th>
                        <th className="px-6 py-3">Active Projects</th>
                        <th className="px-6 py-3 text-right">Total Hours</th>
                        <th className="px-6 py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-border">
                      {report.teamStats.map((stat) => (
                        <tr key={stat.person_id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                <User size={14} />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-900">{stat.name}</p>
                                <p className="text-xs text-gray-500">{stat.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-2">
                              {stat.projects && stat.projects.length > 0 ? (
                                stat.projects.map((proj, idx) => (
                                  <span key={idx} className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-50 text-blue-700">
                                    <Briefcase size={10} className="mr-1" />
                                    {proj}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-gray-400 italic">No activity</span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className="font-bold text-gray-900 text-sm">{stat.total_hours}h</span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            {stat.total_hours >= 40 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-800">
                                Full Time
                              </span>
                            ) : stat.total_hours > 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-yellow-100 text-yellow-800">
                                Part Time
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600">
                                Inactive
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ReportsPage;
