import { useState } from 'react';
import { Breadcrumbs } from '../../components';
import { ChatSidebar } from '../../components/messages/ChatSidebar';
import { ChatWindow } from '../../components/messages/ChatWindow';
import { MessageSearch } from '../../components/messages/MessageSearch';
import { CreateGroupModal } from '../../components/messages/CreateGroupModal';

import { GroupChatWindow } from '../../components/messages/GroupChatWindow';

type BaseConversation = {
  id: string;
  last_message?: string;
  last_message_at?: string;
  unread_count?: number;
  is_pinned?: boolean;
  is_archived?: boolean;
};

export type DirectMessageConversation = BaseConversation & {
  type: 'direct';
  other_user_id: string;
  first_name: string;
  last_name: string;
  email: string;
};

export type GroupConversation = BaseConversation & {
  type: 'group';
  name: string;
  description?: string;
  created_by: string;
  member_count: number;
};

export type Conversation = DirectMessageConversation | GroupConversation;

export function MessagingPage() {
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [searchResults, setSearchResults] = useState<Conversation[]>([]);
  const [activeCategory, setActiveCategory] = useState<'all' | 'pinned' | 'archived'>('all');
  const [refreshKey, setRefreshKey] = useState(0);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);

  const handleConversationSelect = (conversation: Conversation) => {
    setSelectedConversation(conversation);
    setShowSearch(false);
  };

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleSearchResults = (results: Conversation[]) => {
    setSearchResults(results);
    setShowSearch(true);
  };

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="px-8 py-4 border-b border-gray-200 bg-white">
        <Breadcrumbs />
      </div>
      <div className="h-full max-w-[1600px] mx-auto px-8 py-4 flex gap-6" style={{height: 'calc(100vh - 120px)'}}>
        {/* Sidebar */}
        <div className="w-80 border-r border-gray-200 bg-white rounded-lg">
          <ChatSidebar
            conversations={showSearch ? searchResults : conversations}
            selectedConversation={selectedConversation}
            onSelectConversation={handleConversationSelect}
            onSearchResults={handleSearchResults}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            refreshKey={refreshKey}
            onConversationsLoaded={setConversations}
            onCreateGroupClick={() => setShowCreateGroupModal(true)}
          />
        </div>

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col bg-white rounded-lg border border-gray-200">
          {selectedConversation ? (
            selectedConversation.type === 'direct' ? (
              <ChatWindow
                conversation={selectedConversation as DirectMessageConversation}
                onRefresh={handleRefresh}
              />
            ) : (
              <GroupChatWindow
                conversation={selectedConversation as GroupConversation}
                onRefresh={handleRefresh}
              />
            )
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <div className="text-6xl mb-4">💬</div>
                <p className="text-lg font-semibold">Select a conversation to start messaging</p>
                <p className="text-sm mt-2">Choose from your existing conversations or start a new one</p>
              </div>
            </div>
          )}
        </div>

        {/* Search Panel */}
        {showSearch && (
          <MessageSearch
            onClose={() => setShowSearch(false)}
            onSelectConversation={handleConversationSelect}
          />
        )}
      </div>

      {/* Create Group Modal */}
      <CreateGroupModal
        isOpen={showCreateGroupModal}
        onClose={() => setShowCreateGroupModal(false)}
        onGroupCreated={() => {
          setRefreshKey(prev => prev + 1);
        }}
      />
    </div>
  );
}
