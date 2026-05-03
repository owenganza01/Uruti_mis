import React, { createContext, useContext, useState, useEffect } from 'react';

interface TimerContextType {
  isRunning: boolean;
  seconds: number;
  startTimer: () => void;
  stopTimer: () => void;
  resetTimer: () => void;
  formattedTime: string;
}

const TimerContext = createContext<TimerContextType | undefined>(undefined);

export const TimerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isRunning, setIsRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isRunning) {
      interval = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [isRunning]);

  // Persist timer state in localStorage to survive refreshes (optional enhancement for later)
  // For now, simple state is enough for MVP within SPA navigation

  const startTimer = () => setIsRunning(true);
  const stopTimer = () => setIsRunning(false);
  const resetTimer = () => {
    setIsRunning(false);
    setSeconds(0);
  };

  const formattedTime = new Date(seconds * 1000).toISOString().substr(11, 8);

  return (
    <TimerContext.Provider value={{ isRunning, seconds, startTimer, stopTimer, resetTimer, formattedTime }}>
      {children}
    </TimerContext.Provider>
  );
};

export const useTimer = () => {
  const context = useContext(TimerContext);
  if (!context) throw new Error('useTimer must be used within a TimerProvider');
  return context;
};
