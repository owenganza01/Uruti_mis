/**
 * Centralized Authentication Utilities
 * Handles logout logic and auth state management
 */

/**
 * Logs out the user by clearing all authentication artifacts
 * This is a client-side logout that works even if backend is unreachable
 */
export const logout = () => {
  // Remove JWT token
  localStorage.removeItem("token");
  
  // Remove user data
  localStorage.removeItem("user");
  
  // Clear any cached app state
  sessionStorage.clear();
};

/**
 * Checks if user is authenticated
 * @returns true if token exists, false otherwise
 */
export const isAuthenticated = (): boolean => {
  return !!localStorage.getItem("token");
};

/**
 * Gets the current auth token
 * @returns JWT token or null if not authenticated
 */
export const getToken = (): string | null => {
  return localStorage.getItem("token");
};

/**
 * Gets the current user data
 * @returns User object or null if not authenticated
 */
export const getCurrentUser = (): any | null => {
  const userString = localStorage.getItem("user");
  if (!userString) return null;
  
  try {
    return JSON.parse(userString);
  } catch {
    return null;
  }
};
