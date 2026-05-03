import React, { useState } from 'react';
import { DocumentUpload } from '../../components/documents/DocumentUpload';
import { DocumentListEnhanced } from '../../components/documents/DocumentListEnhanced';
import { VersionStatistics } from '../../components/documents/VersionStatistics';
import { DocumentChangelog } from '../../components/documents/DocumentChangelog';

interface PersonDocumentManagementProps {
  personId: string;
}

export const PersonDocumentManagement: React.FC<PersonDocumentManagementProps> = ({ personId }) => {
  const [activeTab, setActiveTab] = useState('documents');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const tabs = [
    { id: 'documents', name: 'Documents', icon: '📄' },
    { id: 'upload', name: 'Upload', icon: '⬆️' },
    { id: 'statistics', name: 'Statistics', icon: '📊' },
    { id: 'changelog', name: 'Activity Log', icon: '📝' }
  ];

  return (
    <div className="space-y-6">
      {/* Analytical Tab Navigation */}
      <div className="flex items-center gap-8 border-b border-neutral-border mb-8 overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-4 text-xs font-bold uppercase tracking-widest transition-all relative flex items-center gap-2
              ${activeTab === tab.id 
                ? 'text-chart-blue' 
                : 'text-neutral-muted hover:text-neutral-secondary'}
            `}
          >
            <span>{tab.icon}</span>
            {tab.name}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-chart-blue rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'documents' && (
          <DocumentListEnhanced 
            personId={personId} 
            refreshTrigger={refreshTrigger}
          />
        )}
        
        {activeTab === 'upload' && (
          <DocumentUpload 
            personId={personId}
            onUploadSuccess={() => {
              setRefreshTrigger(prev => prev + 1);
              setActiveTab('documents');
            }}
          />
        )}
        
        {activeTab === 'statistics' && (
          <VersionStatistics personId={personId} />
        )}
        
        {activeTab === 'changelog' && (
          <DocumentChangelog personId={personId} />
        )}
      </div>
    </div>
  );
};