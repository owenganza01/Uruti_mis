import React, { useState, useEffect } from 'react';
import { X, UserPlus, UserMinus, Loader, Search } from 'lucide-react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  first_name?: string;
  last_name?: string;
  role?: string;
}

interface GroupMember {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  firstName?: string;
  lastName?: string;
  joined_at: string;
  is_active: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  groupName: string;
}

export function ManageGroupMembersModal({ isOpen, onClose, groupId, groupName }: Props) {
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen && groupId) {
      fetchData();
    }
  }, [isOpen, groupId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');

      const [groupRes, usersRes] = await Promise.all([
        axios.get(ENDPOINTS.CHAT_GROUPS.DETAILS(groupId)),
        axios.get(ENDPOINTS.PERSONS.BASE)
      ]);

      setMembers(groupRes.data.data.members || []);
      setAllUsers(usersRes.data.persons || usersRes.data.data || []);
    } catch (err: any) {
      console.error('Error loading group data:', err);
      setError(err.response?.data?.message || 'Failed to load group members');
    } finally {
      setLoading(false);
    }
  };

  const handleAddMember = async (userId: string) => {
    try {
      setActionLoading(`add-${userId}`);
      await axios.post(ENDPOINTS.CHAT_GROUPS.MEMBERS(groupId), {
        memberId: userId
      });
      await fetchData(); // Refresh lists
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to add member');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    try {
      setActionLoading(`remove-${userId}`);
      await axios.delete(ENDPOINTS.CHAT_GROUPS.MEMBERS(groupId), {
        data: { memberId: userId }
      });
      await fetchData(); // Refresh lists
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to remove member');
    } finally {
      setActionLoading(null);
    }
  };

  if (!isOpen) return null;

  // Filter out users who are already active members
  const memberIds = new Set(members.map(m => m.id));
  const availableUsers = allUsers.filter(u => u.role && !memberIds.has(u.id));

  const filteredAvailableUsers = availableUsers.filter(u => 
    `${u.first_name || u.firstName} ${u.last_name || u.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Manage Members</h2>
            <p className="text-sm text-gray-500 mt-1">{groupName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col sm:flex-row">
          {/* Current Members Column */}
          <div className="flex-1 border-b sm:border-b-0 sm:border-r border-gray-200 p-4 overflow-y-auto min-h-[250px]">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wider">
              Current Members ({members.length})
            </h3>
            
            {loading ? (
              <div className="flex justify-center p-4">
                <Loader className="w-6 h-6 animate-spin text-blue-600" />
              </div>
            ) : members.length === 0 ? (
              <p className="text-sm text-gray-500 text-center italic">No active members.</p>
            ) : (
              <div className="space-y-2">
                {members.map(member => (
                  <div key={member.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {member.first_name || member.firstName} {member.last_name || member.lastName}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{member.email}</p>
                    </div>
                    <button
                      onClick={() => handleRemoveMember(member.id)}
                      disabled={actionLoading !== null}
                      className="ml-2 p-1.5 text-red-600 hover:bg-red-50 rounded-md transition disabled:opacity-50"
                      title="Remove Member"
                    >
                      {actionLoading === `remove-${member.id}` ? (
                        <Loader className="w-4 h-4 animate-spin" />
                      ) : (
                        <UserMinus className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Members Column */}
          <div className="flex-1 p-4 overflow-y-auto bg-gray-50 min-h-[250px]">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wider">
              Add Members
            </h3>
            
            <div className="relative mb-4">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search users..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {loading ? (
              <div className="flex justify-center p-4">
                <Loader className="w-6 h-6 animate-spin text-blue-600" />
              </div>
            ) : filteredAvailableUsers.length === 0 ? (
              <p className="text-sm text-gray-500 text-center italic">
                {searchQuery ? 'No users found.' : 'All users are already in this group.'}
              </p>
            ) : (
              <div className="space-y-2">
                {filteredAvailableUsers.map(user => (
                  <div key={user.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200 shadow-sm">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {user.first_name || user.firstName} {user.last_name || user.lastName}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    </div>
                    <button
                      onClick={() => handleAddMember(user.id)}
                      disabled={actionLoading !== null}
                      className="ml-2 p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition disabled:opacity-50"
                      title="Add Member"
                    >
                      {actionLoading === `add-${user.id}` ? (
                        <Loader className="w-4 h-4 animate-spin" />
                      ) : (
                        <UserPlus className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-between items-center">
          <div className="text-sm text-red-600">{error}</div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition font-medium text-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
