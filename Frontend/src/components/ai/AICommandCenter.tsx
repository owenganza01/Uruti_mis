import React, { useState, useRef, useEffect } from 'react';
import { Search, Send, AlertCircle, CheckCircle, Loader } from 'lucide-react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

interface AIResponse {
  success: boolean;
  data?: any[];
  explanation?: string;
  rowCount?: number;
  error?: string;
  cannotExecute?: boolean;
  action?: string;
}

interface CommandHistory {
  id: string;
  query: string;
  timestamp: Date;
  response?: AIResponse;
  loading?: boolean;
}

export function AICommandCenter() {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<CommandHistory[]>([]);
  const [selectedResult, setSelectedResult] = useState<AIResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const sendCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const queryText = input.trim();
    if (!queryText) return;

    // Add to history with loading state
    const commandId = Date.now().toString();
    const newCommand: CommandHistory = {
      id: commandId,
      query: queryText,
      timestamp: new Date(),
      loading: true
    };
    
    setHistory(prev => [...prev, newCommand]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await axios.post(ENDPOINTS.AI.COMMAND, {
        query: queryText
      });

      // Ensure response.data is a proper object
      const responseData = response.data || {};
      
      // Normalize response structure to ensure consistency
      const normalizedResponse: AIResponse = {
        success: responseData.success ?? false,
        data: Array.isArray(responseData.data) ? responseData.data : [],
        explanation: responseData.explanation || 'Query executed',
        error: responseData.error,
        rowCount: responseData.rowCount ?? 0
      };

      // Update history with response
      setHistory(prev =>
        prev.map(cmd =>
          cmd.id === commandId
            ? { ...cmd, response: normalizedResponse, loading: false }
            : cmd
        )
      );
      
      setSelectedResult(normalizedResponse);
    } catch (error: any) {
      // Ensure error response has proper structure
      const errorData = error.response?.data || {};
      const errorResponse: AIResponse = {
        success: false,
        data: [],
        error: errorData.error || error.message || 'Failed to process command',
        explanation: errorData.explanation || 'An error occurred while processing your request',
        rowCount: 0
      };
      
      setHistory(prev =>
        prev.map(cmd =>
          cmd.id === commandId
            ? { ...cmd, response: errorResponse, loading: false }
            : cmd
        )
      );
      
      setSelectedResult(errorResponse);
    } finally {
      setIsLoading(false);
    }
  };

  const clearHistory = () => {
    setHistory([]);
    setSelectedResult(null);
  };

  const handleQuickCommand = async (command: string) => {
    setInput(command);
    // Trigger send after state update
    setTimeout(() => {
      const form = document.querySelector('form');
      if (form) form.dispatchEvent(new Event('submit', { bubbles: true }));
    }, 0);
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar - Command History */}
      <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">AI Assistant</h2>
            {history.length > 0 && (
              <button
                onClick={clearHistory}
                className="text-xs text-gray-500 hover:text-gray-700"
              >
                Clear
              </button>
            )}
          </div>
          
          {/* Quick Commands */}
          <div className="space-y-2">
            <button
              onClick={() => handleQuickCommand('Find people with availability')}
              className="w-full text-left px-3 py-2 text-sm bg-blue-50 text-blue-700 rounded hover:bg-blue-100 transition"
            >
              💼 Available Team
            </button>
            <button
              onClick={() => handleQuickCommand('Show me projects at risk')}
              className="w-full text-left px-3 py-2 text-sm bg-red-50 text-red-700 rounded hover:bg-red-100 transition"
            >
              ⚠️ Risk Projects
            </button>
            <button
              onClick={() => handleQuickCommand('Find React developers')}
              className="w-full text-left px-3 py-2 text-sm bg-purple-50 text-purple-700 rounded hover:bg-purple-100 transition"
            >
              🔍 Find Developers
            </button>
          </div>
        </div>

        {/* History */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {history.length === 0 ? (
            <p className="text-sm text-gray-500">No commands yet. Try one above!</p>
          ) : (
            history.map(cmd => (
              <button
                key={cmd.id}
                onClick={() => cmd.response && setSelectedResult(cmd.response)}
                className={`w-full text-left p-3 rounded border transition ${
                  selectedResult === cmd.response
                    ? 'bg-blue-50 border-blue-300'
                    : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                }`}
              >
                <p className="text-xs font-medium text-gray-900 truncate">
                  {cmd.query}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {cmd.timestamp instanceof Date ? cmd.timestamp.toLocaleTimeString() : String(cmd.timestamp)}
                </p>
                {cmd.loading && (
                  <Loader className="w-3 h-3 inline mt-1 animate-spin" />
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Results Display */}
        <div className="flex-1 overflow-y-auto p-8">
          {selectedResult ? (
            <div className="max-w-4xl">
              {/* Status */}
              <div className="mb-6 flex items-center gap-2">
                {selectedResult.success ? (
                  <>
                    <CheckCircle className="w-6 h-6 text-green-500" />
                    <span className="text-lg font-semibold text-green-700">
                      Success: {selectedResult.rowCount || 0} results found
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-6 h-6 text-red-500" />
                    <span className="text-lg font-semibold text-red-700">
                      {selectedResult.error || 'Error'}
                    </span>
                  </>
                )}
              </div>

              {/* Explanation */}
              {selectedResult.explanation && (
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-900">
                    {selectedResult.explanation}
                  </p>
                </div>
              )}

              {/* Data Table */}
              {selectedResult.success && selectedResult.data && selectedResult.data.length > 0 ? (
                <div className="overflow-x-auto bg-white rounded-lg border border-gray-200">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        {Object.keys(selectedResult.data[0] || {}).map(key => (
                          <th
                            key={key}
                            className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider"
                          >
                            {key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {selectedResult.data && Array.isArray(selectedResult.data) && selectedResult.data.map((row, idx) => (
                        <tr key={idx} className="hover:bg-gray-50">
                          {Object.entries(row).map(([, val]: [string, any], cellIdx) => {
                            let displayValue = '';
                            
                            if (val === null || val === undefined) {
                              displayValue = '-';
                            } else if (typeof val === 'boolean') {
                              // Handled separately below
                            } else if (typeof val === 'number') {
                              displayValue = val.toFixed(2);
                            } else if (val instanceof Date) {
                              displayValue = val.toLocaleDateString();
                            } else if (typeof val === 'object') {
                              // For objects, try to get a meaningful string representation
                              try {
                                displayValue = JSON.stringify(val);
                              } catch {
                                displayValue = '[Object]';
                              }
                            } else {
                              displayValue = String(val);
                            }
                            
                            return (
                              <td
                                key={cellIdx}
                                className="px-6 py-4 text-sm text-gray-900 whitespace-nowrap"
                              >
                                {typeof val === 'boolean' ? (
                                  <span className={`px-2 py-1 text-xs rounded-full ${
                                    val ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                                  }`}>
                                    {val ? 'Yes' : 'No'}
                                  </span>
                                ) : (
                                  displayValue
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : !selectedResult.success && !selectedResult.data ? (
                <div className="p-6 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-yellow-900">
                    {selectedResult.explanation || 'Could not execute this command. Please try rephrasing your request.'}
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-gray-500">
              <p className="text-center">
                <Search className="w-16 h-16 mx-auto mb-4 opacity-20" />
                Select a command or try a new one
              </p>
            </div>
          )}
        </div>

        {/* Input Form */}
        <div className="border-t border-gray-200 bg-white p-6">
          <form onSubmit={sendCommand} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask me anything about your projects and team... (e.g., 'Find React developers', 'Show overdue projects')"
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition flex items-center gap-2"
            >
              {isLoading ? (
                <Loader className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Send
            </button>
          </form>
          <p className="text-xs text-gray-500 mt-2">
            💡 Tip: Use natural language like "Find React developers" or "Show me high-risk projects"
          </p>
        </div>
      </div>
    </div>
  );
}
