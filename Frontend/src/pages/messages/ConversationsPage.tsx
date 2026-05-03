import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import PageHeader from '../../components/layout/PageHeader';
import { MessageCircle, Search, AlertCircle, Users } from 'lucide-react';

interface Conversation {
  id: string;
  otherUserId: string;
  otherUserName: string;
  otherUserEmail: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

const ConversationsPage = () => {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const currentUserId = localStorage.getItem('userId');

  useEffect(() => {
    fetchConversations();
    fetchAllUsers();
  }, []);

  const fetchConversations = async () => {
    try {
      const { data } = await axios.get(ENDPOINTS.MESSAGES.CONVERSATIONS, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('accessToken')}`
        }
      });
      setConversations(data.conversations || []);
    } catch (err) {
      console.error('Failed to fetch conversations:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const { data } = await axios.get(ENDPOINTS.PERSONS.BASE, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('accessToken')}`
        }
      });
      // Filter out the current user
      const filteredUsers = (data.persons || data.data || []).filter(
        (user: User) => user.id !== currentUserId
      );
      setAllUsers(filteredUsers);
      setError('');
    } catch (err) {
      console.error('Failed to fetch users:', err);
      setError('Failed to load users.');
    }
  };

  const filteredConversations = conversations.filter(conv =>
    (conv.otherUserName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (conv.otherUserEmail || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredUsers = allUsers.filter(user => {
    const fullName = `${user.first_name || ''} ${user.last_name || ''}`.toLowerCase();
    const email = (user.email || '').toLowerCase();
    const search = searchTerm.toLowerCase();
    
    // Don't show users if they already have a conversation
    const hasConversation = conversations.some(c => c.otherUserId === user.id);
    
    return !hasConversation && (fullName.includes(search) || email.includes(search));
  });

  const formatLastMessageTime = (dateString: string | null) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const truncateMessage = (message: string | null, maxLength = 50) => {
    if (!message) return 'No messages yet';
    return message.length > maxLength ? message.substring(0, maxLength) + '...' : message;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <PageHeader 
        title="Messages" 
        subtitle="Chat with team members"
      />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

      {/* Load Error */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div className="text-red-800">{error}</div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center py-12">
            <div className="animate-spin">
              <MessageCircle className="h-8 w-8 text-blue-600" />
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && conversations.length === 0 && filteredUsers.length === 0 && (
          <div className="text-center py-12">
            <MessageCircle className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-600 text-lg">No conversations or users available.</p>
          </div>
        )}

        {/* Conversations Section */}
        {!loading && filteredConversations.length > 0 && (
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-gray-700 mb-4 px-2">Conversations</h2>
            <div className="space-y-2">
              {filteredConversations.map((conversation) => (
                <button
                  key={conversation.id}
                  onClick={() => navigate(`/messages/${conversation.otherUserId}`)}
                  className="w-full text-left p-4 bg-white border border-gray-200 rounded-lg hover:border-blue-500 hover:shadow-md transition-all flex items-center justify-between"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-semibold text-gray-900 truncate">
                        {conversation.otherUserName || 'Unknown User'}
                      </h3>
                      <span className="text-xs text-gray-500 ml-2 flex-shrink-0">
                        {formatLastMessageTime(conversation.lastMessageAt)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 truncate">
                      {conversation.otherUserEmail}
                    </p>
                    <p className="text-sm text-gray-500 truncate mt-1">
                      {truncateMessage(conversation.lastMessage)}
                    </p>
                  </div>
                  
                  {/* Unread Badge */}
                  {conversation.unreadCount > 0 && (
                    <div className="ml-3 flex-shrink-0">
                      <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {conversation.unreadCount}
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* All Users Section */}
        {!loading && filteredUsers.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-gray-700 mb-4 px-2 flex items-center gap-2">
              <Users className="h-4 w-4" />
              Start New Conversation
            </h2>
            <div className="space-y-2">
              {filteredUsers.map((user) => (
                <button
                  key={user.id}
                  onClick={() => navigate(`/messages/${user.id}`)}
                  className="w-full text-left p-4 bg-white border border-gray-200 rounded-lg hover:border-green-500 hover:shadow-md hover:bg-green-50 transition-all flex items-center gap-4"
                >
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 truncate">
                      {user.first_name} {user.last_name}
                    </h3>
                    <p className="text-sm text-gray-600 truncate">
                      {user.email}
                    </p>
                  </div>
                  <div className="flex-shrink-0">
                    <MessageCircle className="h-5 w-5 text-green-600" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* No search results message */}
        {!loading && searchTerm && filteredConversations.length === 0 && filteredUsers.length === 0 && (
          <div className="text-center py-12">
            <AlertCircle className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-600">No conversations or users match your search.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ConversationsPage;
