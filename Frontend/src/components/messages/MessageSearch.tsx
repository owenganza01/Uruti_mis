import { X, Search } from 'lucide-react';

interface Conversation {
  id: string;
  other_user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  last_message?: string;
}

interface Props {
  onClose: () => void;
  onSelectConversation: (conv: Conversation) => void;
}

export function MessageSearch({ onClose }: Props) {
  return (
    <div className="w-80 bg-white border-l border-gray-200 flex flex-col p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">Search Results</h3>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-100 rounded transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        <div className="text-center text-gray-500 py-8">
          <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p>Search results appear here</p>
        </div>
      </div>
    </div>
  );
}
