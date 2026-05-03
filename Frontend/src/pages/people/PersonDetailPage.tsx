import { useState, useEffect } from 'react';
import { PersonDocumentManagement } from './PersonDocumentManagement';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { getEducationLabel } from '../../utils/education';
import { ShieldOff } from 'lucide-react';
import OffboardingModal from './OffboardingModal';

interface Person {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address?: string;
  education?: string;
  portfolioUrl?: string;
  status: 'Active' | 'Inactive';
  onboardingDate?: string;
  offboardingDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

function PersonDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [person, setPerson] = useState<Person | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showOffboardModal, setShowOffboardModal] = useState(false);
  
  useEffect(() => {
    if (id) {
      fetchPersonDetails();
    }
  }, [id]);

  const fetchPersonDetails = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${ENDPOINTS.PERSONS.BASE}/${id}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      if (response.data.success) {
        setPerson(response.data.data);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch person details');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };
  
  if (!id) {
    return <div className="p-4 text-red-600">Person ID is required</div>;
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  if (error || !person) {
    return (
      <div className="max-w-[1600px] mx-auto px-8 py-12">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-red-600">
          {error || 'Person not found'}
        </div>
      </div>
    );
  }
  
  return (
    <div className="max-w-[1600px] mx-auto px-8 py-12">
      {/* Header with Back Button */}
      <div className="mb-8 flex items-center gap-4">
        <button
          onClick={() => navigate('/people')}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <svg className="h-6 w-6 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {person.firstName} {person.lastName}
          </h1>
          <p className="text-gray-600 mt-1">Person Details and Document Management</p>
        </div>
      </div>

      {/* Person Information Card */}
      <div className="bg-white rounded-lg shadow mb-6">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Personal Information</h2>
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                person.status === 'Active' 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-gray-100 text-gray-800'
              }`}>
                {person.status}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <div className="flex items-center gap-1 text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full uppercase tracking-tighter">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></div>
              G-Workspace: Auto-Provisioning
            </div>
          </div>
        </div>
        
        <div className="px-6 py-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Full Name</label>
              <p className="text-base text-gray-900">{person.firstName} {person.lastName}</p>
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Email</label>
              <a href={`mailto:${person.email}`} className="text-base text-blue-600 hover:text-blue-800">
                {person.email}
              </a>
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Phone</label>
              <p className="text-base text-gray-900">{person.phone || '-'}</p>
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Status</label>
              <p className="text-base text-gray-900">{person.status}</p>
            </div>

            {/* Address */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-500 mb-1">Address</label>
              <p className="text-base text-gray-900">{person.address || '-'}</p>
            </div>

            {/* Education */}
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-sm font-bold text-gray-500 uppercase tracking-wide mb-1">Education</label>
              <p className="text-base text-gray-900 font-medium">{getEducationLabel(person.education)}</p>
            </div>

            {/* Portfolio URL */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Portfolio</label>
              {person.portfolioUrl ? (
                <a 
                  href={person.portfolioUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-base text-blue-600 hover:text-blue-800 flex items-center gap-1"
                >
                  {person.portfolioUrl}
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              ) : (
                <p className="text-base text-gray-900">-</p>
              )}
            </div>

            {/* Onboarding Date */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Onboarding Date</label>
              <p className="text-base text-gray-900">{formatDate(person.onboardingDate)}</p>
            </div>

            {/* Offboarding Date */}
            {person.offboardingDate && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">Offboarding Date</label>
                <p className="text-base text-gray-900">{formatDate(person.offboardingDate)}</p>
              </div>
            )}

            {/* Created At */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Record Created</label>
              <p className="text-base text-gray-900">{formatDate(person.createdAt)}</p>
            </div>

            {/* Updated At */}
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Last Updated</label>
              <p className="text-base text-gray-900">{formatDate(person.updatedAt)}</p>
            </div>
          </div>

          {/* Offboarding Action */}
          {person.status === 'Active' && (
            <button 
              onClick={() => setShowOffboardModal(true)}
              className="mt-4 flex items-center gap-2 text-xs font-bold text-red-600 bg-red-50 px-4 py-2 rounded-lg hover:bg-red-100 transition-all"
            >
              <ShieldOff size={14} /> Schedule Offboarding
            </button>
          )}
        </div>
      </div>
      
      {/* Document Management Section */}
      <div className="mt-8">
        <PersonDocumentManagement personId={id} />
      </div>

      {/* Offboarding Modal */}
      <OffboardingModal 
        person={person} 
        isOpen={showOffboardModal} 
        onClose={() => setShowOffboardModal(false)}
        onUpdate={fetchPersonDetails}
      />
    </div>
  );
}

export default PersonDetailPage;