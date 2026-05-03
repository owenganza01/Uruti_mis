import React, { useState } from 'react';
import { Wand2, Loader, AlertCircle, CheckCircle } from 'lucide-react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

export interface AIFormHelperProps {
  /**
   * Type of form this helper is for
   * 'person' | 'project' | 'assignment'
   */
  formType: 'person' | 'project' | 'assignment';
  
  /**
   * Callback when form data is extracted
   * Returns the extracted data object
   */
  onExtractData: (data: Record<string, any>) => void;
  
  /**
   * Optional: Custom labels for the button
   */
  buttonLabel?: string;
  
  /**
   * Optional: Help text for the user
   */
  helpText?: string;
}

interface FormNotification {
  type: 'success' | 'error';
  message: string;
}

export function AIFormHelper({
  formType,
  onExtractData,
  buttonLabel = 'Use AI to fill form',
  helpText
}: AIFormHelperProps) {
  const [command, setCommand] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState<FormNotification | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const defaultHelpText: Record<string, string> = {
    person: 'Example: "Add John Doe, Senior React Developer, john.doe@company.com, +1234567890"',
    project: 'Example: "Create Website Redesign project, Q2 2026, budget 50000"',
    assignment: 'Example: "Assign John to Website Redesign as Lead Developer, 80% allocation"'
  };

  const processWithAI = async () => {
    if (!command.trim()) {
      setNotification({
        type: 'error',
        message: 'Please enter a description'
      });
      return;
    }

    setIsLoading(true);
    setNotification(null);

    try {
      const response = await axios.post(ENDPOINTS.AI.PROCESS_FORM_COMMAND || `${ENDPOINTS.AI.BASE}/process-form-command`, {
        command: command,
        formType: formType
      });

      if (response.data.success && response.data.data) {
        setNotification({
          type: 'success',
          message: 'Form populated successfully!'
        });
        
        // Extract the appropriate data based on form type
        let extractedData = response.data.data;
        
        // Normalize field names for the form
        if (formType === 'person') {
          extractedData = {
            firstName: extractedData.first_name || extractedData.firstName,
            lastName: extractedData.last_name || extractedData.lastName,
            email: extractedData.email,
            phone: extractedData.phone,
            ...extractedData
          };
        } else if (formType === 'project') {
          extractedData = {
            name: extractedData.name,
            description: extractedData.description,
            budget: extractedData.budget,
            startDate: extractedData.start_date || extractedData.startDate,
            endDate: extractedData.end_date || extractedData.endDate,
            ...extractedData
          };
        } else if (formType === 'assignment') {
          extractedData = {
            personName: extractedData.person_name || extractedData.personName,
            projectName: extractedData.project_name || extractedData.projectName,
            role: extractedData.role,
            allocationPercentage: extractedData.allocation_pct || extractedData.allocationPercentage,
            ...extractedData
          };
        }
        
        // Call the callback with extracted data
        onExtractData(extractedData);
        
        // Clear the input
        setCommand('');
        
        // Close after success
        setTimeout(() => {
          setIsExpanded(false);
          setNotification(null);
        }, 2000);
      } else {
        setNotification({
          type: 'error',
          message: response.data.error || 'Failed to process form command'
        });
      }
    } catch (error: any) {
      console.error('AI Form Helper Error:', error);
      setNotification({
        type: 'error',
        message: error.response?.data?.error || 'Failed to process your input. Please try again.'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      processWithAI();
    }
  };

  return (
    <div className="border border-dashed border-blue-300 rounded-lg bg-blue-50 p-4 mb-4">
      {/* Header */}
      <div
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <Wand2 className="w-5 h-5 text-blue-600" />
          <h3 className="font-medium text-blue-900">AI Assistant</h3>
          <span className="text-xs text-blue-600 bg-blue-100 px-2 py-1 rounded-full">
            Beta
          </span>
        </div>
        <button
          type="button"
          className="text-blue-600 hover:text-blue-700 font-medium text-sm"
        >
          {isExpanded ? 'Hide' : 'Show'}
        </button>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-blue-700">
            💡 Describe what you want in plain English, and I'll fill the form for you.
          </p>

          <textarea
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={helpText || defaultHelpText[formType]}
            disabled={isLoading}
            className="w-full px-3 py-2 border border-blue-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            rows={3}
          />

          {/* Notification */}
          {notification && (
            <div
              className={`flex items-start gap-2 p-3 rounded-lg text-sm ${notification.type === 'success'
                ? 'bg-green-50 text-green-700 border border-green-200'
                : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {notification.type === 'success' ? (
                <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              )}
              <span>{notification.message}</span>
            </div>
          )}

          {/* Button */}
          <button
            type="button"
            onClick={processWithAI}
            disabled={isLoading || !command.trim()}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition flex items-center justify-center gap-2 font-medium text-sm"
          >
            {isLoading ? (
              <>
                <Loader className="w-4 h-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                {buttonLabel}
              </>
            )}
          </button>

          <p className="text-xs text-blue-600 text-center">
            💾 Form fields will be auto-filled with extracted data. You can still edit them before submitting.
          </p>
        </div>
      )}
    </div>
  );
}

export default AIFormHelper;
