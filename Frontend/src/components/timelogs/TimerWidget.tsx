import { Play, Pause, Square } from 'lucide-react';
import { useTimer } from '../../context/TimerContext';
import { useNavigate } from 'react-router-dom';

const TimerWidget = () => {
  const { isRunning, startTimer, stopTimer, resetTimer, formattedTime, seconds } = useTimer();
  const navigate = useNavigate();

  const handleStop = () => {
    stopTimer();
    // Convert seconds to hours (rounded to 2 decimals)
    const hours = Math.max(0.25, parseFloat((seconds / 3600).toFixed(2))); 
    
    // Navigate to time logs page with state to pre-fill form
    navigate('/timelogs', { state: { autoFillHours: hours } });
    resetTimer();
  };

  return (
    <div className="flex items-center gap-3 bg-gray-100 rounded-full px-4 py-2 border border-gray-200">
      <div className="font-mono font-bold text-gray-700 min-w-[80px] text-center">
        {formattedTime}
      </div>
      
      {!isRunning ? (
        <button 
          onClick={startTimer}
          className="p-1.5 rounded-full bg-green-500 text-white hover:bg-green-600 transition-colors"
          title="Start Timer"
        >
          <Play size={14} fill="currentColor" />
        </button>
      ) : (
        <div className="flex gap-2">
          <button 
            onClick={stopTimer}
            className="p-1.5 rounded-full bg-yellow-500 text-white hover:bg-yellow-600 transition-colors"
            title="Pause Timer"
          >
            <Pause size={14} fill="currentColor" />
          </button>
          <button 
            onClick={handleStop}
            className="p-1.5 rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors"
            title="Stop & Log"
          >
            <Square size={14} fill="currentColor" />
          </button>
        </div>
      )}
    </div>
  );
};

export default TimerWidget;
