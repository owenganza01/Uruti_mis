import { useEffect, useRef, useState, useCallback } from 'react';

const INACTIVITY_WARNING_TIME = 13 * 60 * 1000; // 13 minutes - show warning 2 minutes before logout
const INACTIVITY_LOGOUT_TIME = 15 * 60 * 1000; // 15 minutes total inactivity

interface UseSessionTimeoutOptions {
  onSessionWarning?: (remainingSeconds: number) => void;
  onSessionExpire?: () => void;
}

export const useSessionTimeout = (options: UseSessionTimeoutOptions = {}) => {
  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);
  const warningTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const lastActivityRef = useRef<number>(Date.now());

  // Reset inactivity timer
  const resetInactivityTimer = useCallback(() => {
    // Clear all existing timers
    if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);

    setShowWarning(false);
    setRemainingSeconds(0);
    lastActivityRef.current = Date.now();

    // Set warning timer for 13 minutes
    warningTimerRef.current = setTimeout(() => {
      setShowWarning(true);
      setRemainingSeconds(120); // 2 minutes countdown

      // Start countdown
      const startTime = Date.now();
      countdownTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        const remaining = Math.max(0, 120 - elapsed);
        setRemainingSeconds(remaining);

        if (options.onSessionWarning) {
          options.onSessionWarning(remaining);
        }

        if (remaining === 0) {
          if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
          // Trigger logout
          if (options.onSessionExpire) {
            options.onSessionExpire();
          }
        }
      }, 1000);

      if (options.onSessionWarning) {
        options.onSessionWarning(120);
      }
    }, INACTIVITY_WARNING_TIME);

    // Set final logout timer for 15 minutes (safety net)
    inactivityTimerRef.current = setTimeout(() => {
      if (options.onSessionExpire) {
        options.onSessionExpire();
      }
    }, INACTIVITY_LOGOUT_TIME);
  }, [options]);

  // Extend session and close warning
  const extendSession = useCallback(() => {
    resetInactivityTimer();
  }, [resetInactivityTimer]);

  // Handle user activity
  const handleActivity = useCallback(() => {
    // Only reset timer if warning is not being shown
    // (to avoid accidental resets while warning is displayed)
    if (!showWarning) {
      resetInactivityTimer();
    }
  }, [showWarning, resetInactivityTimer]);

  // Setup activity listeners
  useEffect(() => {
    const activities = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    
    activities.forEach(activity => {
      document.addEventListener(activity, handleActivity);
    });

    // Initialize timer on mount
    resetInactivityTimer();

    return () => {
      // Cleanup event listeners
      activities.forEach(activity => {
        document.removeEventListener(activity, handleActivity);
      });

      // Cleanup timers
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    };
  }, [handleActivity, resetInactivityTimer]);

  return {
    showWarning,
    remainingSeconds,
    extendSession,
  };
};
