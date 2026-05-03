import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

interface DocumentTypeStats {
  documentType: string;
  totalVersions: string;
  currentVersion: string;
  firstUploaded: string;
  lastUploaded: string;
  totalSize: string;
}

interface TopUploader {
  uploaderName: string;
  uploadCount: string;
}

interface StatisticsSummary {
  totalDocuments: number;
  totalSize: number;
}

interface VersionStatisticsData {
  personId: string;
  documentTypes: DocumentTypeStats[];
  topUploaders: TopUploader[];
  summary: StatisticsSummary;
}

interface VersionStatisticsProps {
  personId: string;
}

export const VersionStatistics: React.FC<VersionStatisticsProps> = ({ personId }) => {
  const [stats, setStats] = useState<VersionStatisticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchStatistics();
  }, [personId]);

  const fetchStatistics = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        ENDPOINTS.DOCUMENTS.STATS(personId),
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch statistics');
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="text-gray-500">Loading statistics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
        {error}
      </div>
    );
  }

  if (!stats || stats.documentTypes.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No document statistics available
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm font-medium">Total Documents</p>
              <p className="text-3xl font-bold mt-2">{stats.summary.totalDocuments}</p>
            </div>
            <div className="bg-blue-400 bg-opacity-30 rounded-full p-3">
              <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-purple-100 text-sm font-medium">Total Storage Used</p>
              <p className="text-3xl font-bold mt-2">{formatFileSize(stats.summary.totalSize)}</p>
            </div>
            <div className="bg-purple-400 bg-opacity-30 rounded-full p-3">
              <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3 12v3c0 1.657 3.134 3 7 3s7-1.343 7-3v-3c0 1.657-3.134 3-7 3s-7-1.343-7-3z" />
                <path d="M3 7v3c0 1.657 3.134 3 7 3s7-1.343 7-3V7c0 1.657-3.134 3-7 3S3 8.657 3 7z" />
                <path d="M17 5c0 1.657-3.134 3-7 3S3 6.657 3 5s3.134-3 7-3 7 1.343 7 3z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Document Types Breakdown */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Documents by Type</h3>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {stats.documentTypes.map((docType) => (
              <div key={docType.documentType} className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-gray-900">{docType.documentType}</h4>
                  <span className="px-3 py-1 bg-blue-100 text-blue-800 text-sm font-medium rounded-full">
                    {docType.totalVersions} {parseInt(docType.totalVersions) === 1 ? 'version' : 'versions'}
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500">Current Version</p>
                    <p className="text-gray-900 font-medium mt-1">v{docType.currentVersion}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Total Size</p>
                    <p className="text-gray-900 font-medium mt-1">{formatFileSize(parseInt(docType.totalSize))}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">First Upload</p>
                    <p className="text-gray-900 font-medium mt-1">{formatDate(docType.firstUploaded)}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Last Upload</p>
                    <p className="text-gray-900 font-medium mt-1">{formatDate(docType.lastUploaded)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Uploaders */}
      {stats.topUploaders.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Most Active Uploaders</h3>
          </div>
          <div className="p-6">
            <div className="space-y-3">
              {stats.topUploaders.map((uploader, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
                      index === 0 ? 'bg-yellow-500' :
                      index === 1 ? 'bg-gray-400' :
                      index === 2 ? 'bg-orange-600' : 'bg-blue-500'
                    }`}>
                      {index + 1}
                    </div>
                    <span className="font-medium text-gray-900">{uploader.uploaderName}</span>
                  </div>
                  <span className="px-3 py-1 bg-blue-100 text-blue-800 text-sm font-medium rounded-full">
                    {uploader.uploadCount} {parseInt(uploader.uploadCount) === 1 ? 'upload' : 'uploads'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
