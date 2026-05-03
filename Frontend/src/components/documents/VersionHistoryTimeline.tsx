import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

interface Version {
  id: string;
  version: number;
  fileName: string;
  fileSize: number;
  mimeType: string;
  consentGiven: boolean;
  consentDate: string;
  uploadedAt: string;
  uploadedBy: string;
  uploaderName: string;
  uploaderEmail: string;
}

interface VersionHistoryData {
  personId: string;
  personName: string;
  documentType: string;
  totalVersions: number;
  currentVersion: Version;
  versions: Version[];
}

interface VersionHistoryTimelineProps {
  personId: string;
  documentType: string;
}

export const VersionHistoryTimeline: React.FC<VersionHistoryTimelineProps> = ({ personId, documentType }) => {
  const [history, setHistory] = useState<VersionHistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchVersionHistory();
  }, [personId, documentType]);

  const fetchVersionHistory = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        ENDPOINTS.DOCUMENTS.VERSIONS(personId, documentType),
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setHistory(response.data.data);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch version history');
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
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleDownload = async (documentId: string, fileName: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        ENDPOINTS.DOCUMENTS.DOWNLOAD(documentId),
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        }
      );

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert('Failed to download document');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="text-gray-500">Loading version history...</div>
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

  if (!history || history.totalVersions === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No version history available for this document type
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-blue-900">
          {documentType} - Version History
        </h3>
        <p className="text-sm text-blue-700 mt-1">
          {history.personName} • {history.totalVersions} {history.totalVersions === 1 ? 'version' : 'versions'}
        </p>
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-300"></div>

        {/* Timeline items */}
        <div className="space-y-6">
          {history.versions.map((version, index) => (
            <div key={version.id} className="relative flex items-start space-x-6">
              {/* Timeline dot */}
              <div className={`relative z-10 flex items-center justify-center w-16 h-16 rounded-full border-4 ${
                index === 0
                  ? 'bg-green-500 border-green-200'
                  : 'bg-white border-gray-300'
              }`}>
                <span className={`text-sm font-bold ${
                  index === 0 ? 'text-white' : 'text-gray-700'
                }`}>
                  v{version.version}
                </span>
              </div>

              {/* Content */}
              <div className="flex-1 bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h4 className="font-semibold text-gray-900">{version.fileName}</h4>
                      {index === 0 && (
                        <span className="px-2 py-0.5 bg-green-100 text-green-800 text-xs rounded-full font-medium">
                          Current
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Size:</span>
                        <span className="ml-2 text-gray-900 font-medium">
                          {formatFileSize(version.fileSize)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">Type:</span>
                        <span className="ml-2 text-gray-900 font-medium">
                          {version.mimeType.split('/')[1].toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">Uploaded:</span>
                        <span className="ml-2 text-gray-900 font-medium">
                          {formatDate(version.uploadedAt)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">By:</span>
                        <span className="ml-2 text-gray-900 font-medium">
                          {version.uploaderName || 'Unknown'}
                        </span>
                      </div>
                    </div>

                    {version.consentGiven && (
                      <div className="mt-2 flex items-center text-sm text-green-600">
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        Consent provided
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleDownload(version.id, version.fileName)}
                    className="ml-4 px-3 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors"
                  >
                    Download
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
