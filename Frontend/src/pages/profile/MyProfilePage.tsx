import { useEffect, useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  GraduationCap, 
  Link as LinkIcon, 
  Shield, 
  Calendar,
  Clock
} from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';

interface UserProfile {
  id: string;
  email: string;
  role: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  address: string | null;
  education: string | null;
  portfolioUrl: string | null;
  status: string;
  onboardingDate: string | null;
  lastLogin: string | null;
  createdAt: string;
}

const MyProfilePage = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(ENDPOINTS.AUTH.ME, {
          headers: { 
            Authorization: `Bearer ${token}` 
          }
        });

        if (res.data.success) {
          setProfile(res.data.data);
        }
      } catch (err: any) {
        console.error('Failed to load profile:', err);
        setError(err.response?.data?.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-neutral-muted">Loading profile...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-600 font-medium">{error}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="mt-4 text-sm text-chart-blue hover:underline"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!profile) return null;

  const fullName = `${profile.firstName} ${profile.lastName}`;
  const initials = `${profile.firstName[0]}${profile.lastName[0]}`.toUpperCase();

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatDateTime = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role.toLowerCase()) {
      case 'admin':
        return 'bg-red-100 text-red-700';
      case 'manager':
        return 'bg-purple-100 text-purple-700';
      default:
        return 'bg-blue-100 text-blue-700';
    }
  };

  const getStatusBadgeColor = (status: string) => {
    return status === 'Active' 
      ? 'bg-green-100 text-green-700' 
      : 'bg-gray-100 text-gray-700';
  };

  return (
    <div>
      <PageHeader 
        title="My Profile" 
        subtitle="View your personal information and account details"
      />

      <div className="max-w-4xl">
        {/* Profile Header Card */}
        <div className="bg-white rounded-lg shadow-soft border border-neutral-border p-8 mb-6">
          <div className="flex items-start gap-6">
            {/* Avatar */}
            <div className="h-24 w-24 rounded-full bg-chart-blue flex items-center justify-center text-white text-3xl font-bold shadow-md flex-shrink-0">
              {initials}
            </div>

            {/* Basic Info */}
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h2 className="text-2xl font-bold text-neutral-primary">{fullName}</h2>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getRoleBadgeColor(profile.role)}`}>
                  {profile.role.toUpperCase()}
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeColor(profile.status)}`}>
                  {profile.status}
                </span>
              </div>
              <div className="flex items-center gap-2 text-neutral-secondary mb-3">
                <Mail size={16} />
                <span>{profile.email}</span>
              </div>
              {profile.onboardingDate && (
                <div className="flex items-center gap-2 text-sm text-neutral-muted">
                  <Calendar size={14} />
                  <span>Joined {formatDate(profile.onboardingDate)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Contact Information */}
        <div className="bg-white rounded-lg shadow-soft border border-neutral-border p-6 mb-6">
          <h3 className="text-lg font-bold text-neutral-primary mb-4 flex items-center gap-2">
            <User size={20} />
            Contact Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="text-xs font-semibold text-neutral-muted uppercase tracking-wider mb-2 block">
                Phone Number
              </label>
              <div className="flex items-center gap-2 text-neutral-secondary">
                <Phone size={16} className="text-neutral-muted" />
                <span>{profile.phone || 'Not provided'}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-muted uppercase tracking-wider mb-2 block">
                Address
              </label>
              <div className="flex items-center gap-2 text-neutral-secondary">
                <MapPin size={16} className="text-neutral-muted" />
                <span>{profile.address || 'Not provided'}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-muted uppercase tracking-wider mb-2 block">
                Education
              </label>
              <div className="flex items-center gap-2 text-neutral-secondary">
                <GraduationCap size={16} className="text-neutral-muted" />
                <span>{profile.education || 'Not provided'}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-muted uppercase tracking-wider mb-2 block">
                Portfolio
              </label>
              <div className="flex items-center gap-2 text-neutral-secondary">
                <LinkIcon size={16} className="text-neutral-muted" />
                {profile.portfolioUrl ? (
                  <a 
                    href={profile.portfolioUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-chart-blue hover:underline"
                  >
                    {profile.portfolioUrl}
                  </a>
                ) : (
                  <span>Not provided</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Account Information */}
        <div className="bg-white rounded-lg shadow-soft border border-neutral-border p-6">
          <h3 className="text-lg font-bold text-neutral-primary mb-4 flex items-center gap-2">
            <Shield size={20} />
            Account Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="text-xs font-semibold text-neutral-muted uppercase tracking-wider mb-2 block">
                User ID
              </label>
              <div className="text-neutral-secondary font-mono text-sm">
                {profile.id}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-muted uppercase tracking-wider mb-2 block">
                Account Created
              </label>
              <div className="flex items-center gap-2 text-neutral-secondary">
                <Calendar size={16} className="text-neutral-muted" />
                <span>{formatDate(profile.createdAt)}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-muted uppercase tracking-wider mb-2 block">
                Last Login
              </label>
              <div className="flex items-center gap-2 text-neutral-secondary">
                <Clock size={16} className="text-neutral-muted" />
                <span>{formatDateTime(profile.lastLogin)}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-muted uppercase tracking-wider mb-2 block">
                Account Status
              </label>
              <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeColor(profile.status)}`}>
                {profile.status}
              </span>
            </div>
          </div>
        </div>

        {/* Info Note */}
        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>Note:</strong> This is a read-only view of your profile. 
            To update your information, please contact your administrator.
          </p>
        </div>
      </div>
    </div>
  );
};

export default MyProfilePage;
