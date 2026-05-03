import { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../config/api';

interface PendingSignup {
  id: string;
  person_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  education: string;
  portfolio_url: string;
  submission_date: string;
  approval_status: string;
}

const AdminSignupsPage = () => {
  const [signups, setSignups] = useState<PendingSignup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSignup, setSelectedSignup] = useState<PendingSignup | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadPendingSignups();
  }, []);

  const loadPendingSignups = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`${API_BASE_URL}/api/v1/admin/signups/pending`);
      setSignups(response.data.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load pending signups');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (signupId: string) => {
    if (!window.confirm('Are you sure you want to approve this signup?')) return;

    setActionLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/api/v1/admin/signups/${signupId}/approve`);
      setSignups(signups.filter(s => s.id !== signupId));
      setSelectedSignup(null);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to approve signup');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (signupId: string) => {
    if (!rejectionReason.trim()) {
      setError('Please provide a rejection reason');
      return;
    }

    if (!window.confirm('Are you sure you want to reject this signup?')) return;

    setActionLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/api/v1/admin/signups/${signupId}/reject`, {
        rejectionReason
      });
      setSignups(signups.filter(s => s.id !== signupId));
      setSelectedSignup(null);
      setRejectionReason('');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to reject signup');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold mb-6 text-gray-800">Pending Signups</h1>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
          {error}
        </div>
      )}

      {signups.length === 0 ? (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
          <p className="text-gray-600 text-lg">No pending signups to review</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Signups List */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
              <div className="bg-blue-600 text-white px-4 py-3 font-semibold">
                Pending Requests ({signups.length})
              </div>
              <div className="divide-y">
                {signups.map(signup => (
                  <div
                    key={signup.id}
                    onClick={() => setSelectedSignup(signup)}
                    className={`p-4 cursor-pointer hover:bg-gray-50 transition ${
                      selectedSignup?.id === signup.id ? 'bg-blue-50 border-l-4 border-blue-600' : ''
                    }`}
                  >
                    <p className="font-semibold text-gray-800">
                      {signup.first_name} {signup.last_name}
                    </p>
                    <p className="text-sm text-gray-600 truncate">{signup.email}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(signup.submission_date).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Signup Details */}
          {selectedSignup && (
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">
                  {selectedSignup.first_name} {selectedSignup.last_name}
                </h2>

                <div className="space-y-4 mb-6">
                  <div>
                    <label className="text-sm text-gray-600 font-semibold">Email</label>
                    <p className="text-gray-800">{selectedSignup.email}</p>
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 font-semibold">Phone</label>
                    <p className="text-gray-800">{selectedSignup.phone}</p>
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 font-semibold">Address</label>
                    <p className="text-gray-800">{selectedSignup.address || 'Not provided'}</p>
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 font-semibold">Education</label>
                    <p className="text-gray-800">{selectedSignup.education}</p>
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 font-semibold">Portfolio</label>
                    {selectedSignup.portfolio_url ? (
                      <a
                        href={selectedSignup.portfolio_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {selectedSignup.portfolio_url}
                      </a>
                    ) : (
                      <p className="text-gray-600">Not provided</p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 font-semibold">Submitted</label>
                    <p className="text-gray-800">
                      {new Date(selectedSignup.submission_date).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Rejection Reason */}
                <div className="mb-6">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Rejection Reason (if rejecting)
                  </label>
                  <textarea
                    value={rejectionReason}
                    onChange={e => setRejectionReason(e.target.value)}
                    placeholder="e.g., Missing qualifications, duplicate profile, etc."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    rows={3}
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => handleApprove(selectedSignup.id)}
                    disabled={actionLoading}
                    className={`flex-1 bg-green-600 text-white py-2 px-4 rounded-lg transition-all ${
                      actionLoading
                        ? 'opacity-50 cursor-not-allowed'
                        : 'hover:bg-green-700 cursor-pointer'
                    }`}
                  >
                    {actionLoading ? 'Processing...' : 'Approve'}
                  </button>
                  <button
                    onClick={() => handleReject(selectedSignup.id)}
                    disabled={actionLoading || !rejectionReason.trim()}
                    className={`flex-1 bg-red-600 text-white py-2 px-4 rounded-lg transition-all ${
                      actionLoading || !rejectionReason.trim()
                        ? 'opacity-50 cursor-not-allowed'
                        : 'hover:bg-red-700 cursor-pointer'
                    }`}
                  >
                    {actionLoading ? 'Processing...' : 'Reject'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminSignupsPage;
