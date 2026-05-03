import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

interface Version {
  id: string;
  version: number;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedAt: string;
  uploadedBy: string;
  uploaderName: string;
}

export const VersionComparison: React.FC = () => {
  const { documentId1, documentId2 } = useParams<{ documentId1: string; documentId2: string }>();
  const navigate = useNavigate();
  const [version1, setVersion1] = useState<Version | null>(null);
  const [version2, setVersion2] = useState<Version | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (documentId1 && documentId2) {
      fetchComparison();
    }
  }, [documentId1, documentId2]);

  const fetchComparison = async () => {
    if (!documentId1 || !documentId2) return;
    
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(
        ENDPOINTS.DOCUMENTS.COMPARE(documentId1, documentId2),
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success && response.data.data.length === 2) {
        // Sort by version to ensure proper order
        const sorted = response.data.data.sort((a: Version, b: Version) => b.version - a.version);
        setVersion1(sorted[0]);
        setVersion2(sorted[1]);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to compare versions');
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
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const calculateSizeDiff = (size1: number, size2: number): string => {
    const diff = size1 - size2;
    const percentDiff = ((diff / size2) * 100).toFixed(1);
    if (diff > 0) {
      return `+${formatFileSize(diff)} (+${percentDiff}%)`;
    } else if (diff < 0) {
     return `${formatFileSize(diff)} (${percentDiff}%)`;
    }
    return 'No change';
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
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-gray-500">Loading comparison...</div>
      </div>
    );
  }

  if (error || !version1 || !version2) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-lg max-w-md">
          {error || 'Unable to load version comparison'}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back
          </button>
          <h1 className="text-3xl font-bold text-gray-900">Version Comparison</h1>
          <p className="text-gray-600 mt-2">
            Comparing version {version1.version} with version {version2.version}
          </p>
        </div>

        {/* Comparison Grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Version 1 (Newer) */}
          <div className="bg-white border-2 border-green-500 rounded-lg shadow-lg overflow-hidden">
            <div className="bg-green-500 text-white px-6 py-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Version {version1.version}</h2>
                <span className="px-3 py-1 bg-green-400 rounded-full text-sm font-medium">
                  Newer
                </span>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">File Name</label>
                <p className="mt-1 text-gray-900 font-medium">{version1.fileName}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">File Size</label>
                <p className="mt-1 text-gray-900 font-medium">{formatFileSize(version1.fileSize)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">File Type</label>
                <p className="mt-1 text-gray-900 font-medium">
                  {version1.mimeType.split('/')[1].toUpperCase()}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Uploaded</label>
                <p className="mt-1 text-gray-900">{formatDate(version1.uploadedAt)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Uploaded By</label>
                <p className="mt-1 text-gray-900">{version1.uploaderName || 'Unknown'}</p>
              </div>
              <button
                onClick={() => handleDownload(version1.id, version1.fileName)}
                className="w-full mt-4 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
              >
                Download Version {version1.version}
              </button>
            </div>
          </div>

          {/* Version 2 (Older) */}
          <div className="bg-white border-2 border-gray-300 rounded-lg shadow-lg overflow-hidden">
            <div className="bg-gray-500 text-white px-6 py-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Version {version2.version}</h2>
                <span className="px-3 py-1 bg-gray-400 rounded-full text-sm font-medium">
                  Older
                </span>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">File Name</label>
                <p className="mt-1 text-gray-900 font-medium">{version2.fileName}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">File Size</label>
                <p className="mt-1 text-gray-900 font-medium">{formatFileSize(version2.fileSize)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">File Type</label>
                <p className="mt-1 text-gray-900 font-medium">
                  {version2.mimeType.split('/')[1].toUpperCase()}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Uploaded</label>
                <p className="mt-1 text-gray-900">{formatDate(version2.uploadedAt)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Uploaded By</label>
                <p className="mt-1 text-gray-900">{version2.uploaderName || 'Unknown'}</p>
              </div>
              <button
                onClick={() => handleDownload(version2.id, version2.fileName)}
                className="w-full mt-4 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
              >
                Download Version {version2.version}
              </button>
            </div>
          </div>
        </div>

        {/* Key Differences */}
        <div className="mt-8 bg-white border border-gray-200 rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Key Differences</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="text-gray-700">File Size Change</span>
              <span className={`font-medium ${
                version1.fileSize > version2.fileSize ? 'text-orange-600' : 
                version1.fileSize < version2.fileSize ? 'text-green-600' : 
                'text-gray-600'
              }`}>
                {calculateSizeDiff(version1.fileSize, version2.fileSize)}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="text-gray-700">File Name Changed</span>
              <span className={`font-medium ${
                version1.fileName !== version2.fileName ? 'text-blue-600' : 'text-gray-600'
              }`}>
                {version1.fileName !== version2.fileName ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="text-gray-700">Time Between Versions</span>
              <span className="font-medium text-gray-600">
                {Math.floor((new Date(version1.uploadedAt).getTime() - new Date(version2.uploadedAt).getTime()) / (1000 * 60 * 60 * 24))} days
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
