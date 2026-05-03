import { AlertCircle } from 'lucide-react';

interface SessionWarningModalProps {
  remainingSeconds: number;
  onExtendSession: () => void;
}

export const SessionWarningModal = ({ remainingSeconds, onExtendSession }: SessionWarningModalProps) => {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 animate-in fade-in zoom-in duration-300">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 px-6 py-4 border-b border-orange-200 flex items-start gap-3">
          <div className="flex-shrink-0 mt-0.5">
            <AlertCircle className="w-6 h-6 text-orange-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-gray-900">Session Inactivity Warning</h3>
            <p className="text-sm text-gray-600 mt-1">Your session will expire soon</p>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          <p className="text-gray-700 mb-6">
            We haven't detected any activity in your session. For security reasons, your session will expire if you remain inactive.
          </p>

          {/* Countdown Timer */}
          <div className="bg-orange-50 rounded-lg p-4 mb-6 text-center border border-orange-200">
            <p className="text-sm text-gray-600 mb-2">Time remaining</p>
            <div className="text-4xl font-bold text-orange-600 font-mono tracking-wider">
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </div>
          </div>

          <p className="text-xs text-gray-500 text-center mb-2">
            Click "Stay Active" to continue your session, or you will be logged out.
          </p>
        </div>

        {/* Actions */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl flex gap-3">
          <button
            onClick={onExtendSession}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-4 rounded-lg transition-colors duration-200"
          >
            Stay Active
          </button>
        </div>
      </div>
    </div>
  );
};
