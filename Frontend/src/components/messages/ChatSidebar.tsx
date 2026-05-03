import { useState, useEffect } from 'react';
import { Search, Plus, MessageCircle, MessageSquarePlus, Users } from 'lucide-react';
import axios from 'axios';
import { PlusMenuDropdown } from './PlusMenuDropdown';
import { GroupsList } from './GroupsList';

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

interface Props {
  conversations: Conversation[];
  selectedConversation: Conversation | null;
  onSelectConversation: (conv: Conversation) => void;
  onSearchResults: (results: Conversation[]) => void;
  activeCategory: 'all' | 'pinned' | 'archived';
  onCategoryChange: (category: 'all' | 'pinned' | 'archived') => void;
  refreshKey: number;
  onConversationsLoaded: (convs: Conversation[]) => void;
  onCreateGroupClick?: () => void;
}

export function ChatSidebar({
  conversations,
  selectedConversation,
  onSelectConversation,
  onSearchResults,
  activeCategory,
  refreshKey,
  onConversationsLoaded,
  onCreateGroupClick
}: Props) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [activeTab, setActiveTab] = useState<'messages' | 'groups'>('messages');
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<any | null>(null);

  // Get user from localStorage to check role
  const userString = localStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : { firstName: 'User', lastName: '', role: 'Guest' };
  const isManagerOrAdmin = user.role === 'manager' || user.role === 'admin';

  // Load conversations and available users on mount
  useEffect(() => {
    loadConversations();
    loadAvailableUsers();
  }, [refreshKey, activeCategory]);

  const loadConversations = async () => {
    try {
      setLoading(true);
      let url = '/api/v1/messages/conversations';

      if (activeCategory === 'pinned') {
        url = '/api/v1/messages/category/pinned';
      } else if (activeCategory === 'archived') {
        url = '/api/v1/messages/category/archived';
      }

      const response = await axios.get(url);
      const mappedConvs = (response.data.data || []).map((c: any) => ({
        ...c,
        type: 'direct'
      }));
      onConversationsLoaded(mappedConvs);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);

    if (!query.trim()) {
      onSearchResults(conversations);
      return;
    }

    try {
      const response = await axios.get('/api/v1/messages/search/conversations', {
        params: { query }
      });
      const mappedConvs = (response.data.data || []).map((c: any) => ({
        ...c,
        type: 'direct'
      }));
      onSearchResults(mappedConvs);
    } catch (error) {
      console.error('Error searching conversations:', error);
    }
  };

  const loadAvailableUsers = async () => {
    try {
      const response = await axios.get('/api/v1/messages/users/available');
      setAvailableUsers(response.data.data || []);
    } catch (error) {
      console.error('Error loading available users:', error);
    }
  };

  const handleStartNewChat = async (user: any) => {
    try {
      const newConversation: Conversation = {
        id: user.id,
        type: 'direct',
        other_user_id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        unread_count: 0
      };
      onSelectConversation(newConversation);
    } catch (error) {
      console.error('Error starting new chat:', error);
    }
  };

  return (
    <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4 relative">
          <h1 className="text-2xl font-bold text-gray-900">Messages</h1>
          <div className="relative">
            <button
              onClick={() => setShowPlusMenu(!showPlusMenu)}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <Plus className="w-5 h-5 text-gray-600" />
            </button>
            <PlusMenuDropdown
              isOpen={showPlusMenu}
              onClose={() => setShowPlusMenu(false)}
              options={[
                ...(isManagerOrAdmin ? [{
                  id: 'create-group',
                  label: 'Create Group',
                  icon: <Users className="w-4 h-4" />,
                  onClick: () => onCreateGroupClick?.(),
                  visible: true
                }] : []),
                {
                  id: 'new-direct-message',
                  label: 'New Direct Message',
                  icon: <MessageSquarePlus className="w-4 h-4" />,
                  onClick: () => {
                    // Just close the menu - users are already visible in the sidebar
                  },
                  visible: true,
                  divider: isManagerOrAdmin
                }
              ]}
            />
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={handleSearch}
            className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 bg-gray-50">
        <button
          onClick={() => {
            setActiveTab('messages');
            setSearchQuery('');
          }}
          className={`flex-1 px-4 py-3 text-sm font-medium transition ${
            activeTab === 'messages'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <MessageCircle className="w-4 h-4 inline mr-2" />
          Messages
        </button>
        <button
          onClick={() => {
            setActiveTab('groups');
            setSearchQuery('');
          }}
          className={`flex-1 px-4 py-3 text-sm font-medium transition ${
            activeTab === 'groups'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Users className="w-4 h-4 inline mr-2" />
          Groups
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'messages' ? (
          // Messages Tab
          <>
            {loading ? (
              <div className="p-4 text-center text-gray-500">Loading...</div>
            ) : availableUsers.length > 0 ? (
              <>
                <div className="p-3 bg-gray-50 sticky top-0 border-b border-gray-200">
                  <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    👥 All Users ({availableUsers.length})
                  </h3>
                </div>
                <div className="space-y-0">
                  {availableUsers.map(user => (
                    <button
                      key={user.id}
                      onClick={() => {
                         handleStartNewChat(user);
                         setActiveUserId(user.id);
                      }}
                      className={`w-full text-left p-3 border-b border-gray-100 transition flex items-center gap-3 ${
                        selectedConversation?.id === user.id
                          ? 'bg-blue-100 hover:bg-blue-150'
                          : 'hover:bg-blue-50'
                      }`}
                    >
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                        {user.first_name.charAt(0)}{user.last_name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`font-medium text-sm ${
                            selectedConversation?.id === user.id
                              ? 'text-blue-900 font-bold'
                              : 'text-gray-900'
                          }`}
                        >
                          {user.first_name} {user.last_name}
                        </p>
                        <p className="text-xs text-gray-500">{user.email}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="p-4 text-center text-gray-500">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                No users available
              </div>
            )}
          </>
        ) : (
          // Groups Tab
          <GroupsList
            refreshKey={refreshKey}
            onSelectGroup={(group) => {
              setSelectedGroup(group);
              onSelectConversation({
                ...group,
                type: 'group',
                created_by: (group as any).created_by || '',
                member_count: group.member_count || 1
              });
            }}
            selectedGroupId={selectedGroup?.id}
          />
        )}
      </div>
    </div>
  );
}

