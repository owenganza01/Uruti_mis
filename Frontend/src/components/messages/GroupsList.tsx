import { useState, useEffect } from 'react';
import { Users, ChevronRight, Loader } from 'lucide-react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

interface Group {
  id: string;
  name: string;
  description?: string;
  member_count?: number;
  last_message?: string;
  last_message_at?: string;
  created_at?: string;
}

interface Props {
  refreshKey: number;
  onSelectGroup: (group: Group) => void;
  selectedGroupId?: string;
}

export function GroupsList({ refreshKey, onSelectGroup, selectedGroupId }: Props) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadGroups();
  }, [refreshKey]);

  const loadGroups = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await axios.get(ENDPOINTS.CHAT_GROUPS.BASE);
      setGroups(response.data.data || []);
    } catch (err: any) {
      console.error('Error loading groups:', err);
      setError(err.response?.data?.message || 'Failed to load groups');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = diff / (1000 * 60 * 60);

    if (hours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="p-4 text-center text-gray-500">
        <Loader className="w-5 h-5 mx-auto animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 text-center">
        <p className="text-sm text-red-600">{error}</p>
        <button
          onClick={loadGroups}
          className="mt-2 text-xs text-blue-600 hover:text-blue-700"
        >
          Try again
        </button>
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500">
        <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No groups yet</p>
        <p className="text-xs mt-1">Click the + button to create one</p>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {groups.map(group => (
        <button
          key={group.id}
          onClick={() => onSelectGroup(group)}
          className={`w-full text-left p-3 border-b border-gray-100 transition flex items-center gap-3 ${
            selectedGroupId === group.id
              ? 'bg-blue-100 hover:bg-blue-150'
              : 'hover:bg-blue-50'
          }`}
        >
          {/* Group Avatar */}
          <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            <Users className="w-5 h-5" />
          </div>

          {/* Group Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <p
                className={`font-medium text-sm truncate ${
                  selectedGroupId === group.id
                    ? 'text-green-900 font-bold'
                    : 'text-gray-900'
                }`}
              >
                {group.name}
              </p>
              {group.last_message_at && (
                <span className="text-xs text-gray-500 ml-2 flex-shrink-0">
                  {formatTime(group.last_message_at)}
                </span>
              )}
            </div>
            {group.member_count && (
              <p className="text-xs text-gray-500">
                {group.member_count} member{group.member_count !== 1 ? 's' : ''}
              </p>
            )}
            {group.last_message && (
              <p className="text-xs text-gray-600 truncate mt-0.5">
                {group.last_message}
              </p>
            )}
          </div>

          <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
        </button>
      ))}
    </div>
  );
}
