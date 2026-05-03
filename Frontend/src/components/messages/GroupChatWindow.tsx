import React, { useState, useEffect, useRef } from 'react';
import { Send, Users, Check, CheckCheck } from 'lucide-react';
import axios from 'axios';
import { getCurrentUser } from '../../utils/auth';
import { ENDPOINTS } from '../../config/api';
import { ManageGroupMembersModal } from './ManageGroupMembersModal';

type BaseConversation = {
  id: string;
  last_message?: string;
  last_message_at?: string;
  unread_count?: number;
  is_pinned?: boolean;
  is_archived?: boolean;
};

export type GroupConversation = BaseConversation & {
  type: 'group';
  name: string;
  description?: string;
  created_by: string;
  member_count: number;
};

interface Message {
  id: string;
  group_id: string;
  sender_id: string;
  first_name?: string;
  last_name?: string;
  content: string;
  is_read_by_current_user: boolean;
  read_count: number;
  created_at: string;
}

interface Props {
  conversation: GroupConversation;
  onRefresh: () => void;
  onManageMembers?: () => void;
}

export function GroupChatWindow({ conversation, onRefresh, onManageMembers }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [typingUsers] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load messages
  useEffect(() => {
    loadMessages();
  }, [conversation.id]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadMessages = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        ENDPOINTS.CHAT_GROUPS.MESSAGES(conversation.id),
        { params: { limit: 50, offset: 0 } }
      );
      setMessages(response.data.data || []);
    } catch (error) {
      console.error('Error loading group messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newMessage.trim()) return;

    try {
      const messageText = newMessage;
      setNewMessage('');

      // Send to backend
      const response = await axios.post(ENDPOINTS.CHAT_GROUPS.MESSAGES(conversation.id), {
        content: messageText
      });

      // Append actual server response
      if (response.data.data) {
        setMessages(prev => [...prev, response.data.data]);
      }

      onRefresh();
    } catch (error) {
      console.error('Error sending message:', error);
      setNewMessage(''); // Keep it clear even on error
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  };

  // Get current user ID from auth context
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || '';

  const userString = localStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : { role: 'Guest' };
  const isManagerOrAdmin = user.role === 'manager' || user.role === 'admin';

  const [showManageMembers, setShowManageMembers] = useState(false);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            {conversation.name}
          </h2>
          <p className="text-sm text-gray-500">
            {conversation.member_count} member{conversation.member_count !== 1 ? 's' : ''}
            {conversation.description ? ` • ${conversation.description}` : ''}
          </p>
        </div>
        {isManagerOrAdmin && (
          <button 
            onClick={() => setShowManageMembers(true)}
            className="p-2 hover:bg-gray-100 rounded-lg transition text-gray-600 flex items-center gap-2 text-sm font-medium"
          >
            <Users className="w-5 h-5" />
            Manage Members
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {loading ? (
          <div className="text-center text-gray-500 py-8">Loading messages...</div>
        ) : messages.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <p className="text-lg">No messages yet</p>
            <p className="text-sm">Start the conversation!</p>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => {
              const isCurrentUser = msg.sender_id === currentUserId;
              const showDate =
                idx === 0 ||
                formatDate(messages[idx - 1].created_at) !== formatDate(msg.created_at);

              return (
                <div key={msg.id}>
                  {showDate && (
                    <div className="flex items-center gap-2 my-4">
                      <div className="flex-1 border-t border-gray-300"></div>
                      <p className="text-xs text-gray-500 px-2">{formatDate(msg.created_at)}</p>
                      <div className="flex-1 border-t border-gray-300"></div>
                    </div>
                  )}

                  <div
                    className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isCurrentUser && (
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white text-xs font-bold mr-2 mt-auto">
                        {msg.first_name?.charAt(0) || 'U'}
                      </div>
                    )}
                    <div className="flex flex-col">
                      {!isCurrentUser && (
                        <span className="text-xs text-gray-500 ml-1 mb-1">
                          {msg.first_name} {msg.last_name}
                        </span>
                      )}
                      <div
                        className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                          isCurrentUser
                            ? 'bg-blue-500 text-white'
                            : 'bg-white text-gray-900 border border-gray-200'
                        }`}
                      >
                        <p className="break-words">{msg.content}</p>
                        <div className={`flex items-center justify-end gap-1 mt-1 ${
                          isCurrentUser ? 'text-blue-100' : 'text-gray-400'
                        }`}>
                          <span className="text-xs">{formatTime(msg.created_at)}</span>
                          {isCurrentUser && (
                            msg.read_count > 1 ? (
                              <CheckCheck className="w-3 h-3" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}

        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <div className="flex gap-2">
            <div className="space-y-1">
              <p className="text-sm text-gray-500">{typingUsers.join(', ')} typing...</p>
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="bg-white border-t border-gray-200 p-4">
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={e => setNewMessage(e.target.value)}
            placeholder="Message group..."
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
      
      <ManageGroupMembersModal
        isOpen={showManageMembers}
        onClose={() => {
          setShowManageMembers(false);
          onRefresh(); // Refresh messages/sidebar to get updated member counts
        }}
        groupId={conversation.id}
        groupName={conversation.name}
      />
    </div>
  );
}
