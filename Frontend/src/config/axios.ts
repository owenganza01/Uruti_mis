import axios from 'axios';

// Ensure cookies (credentials) are implicitly sent with every cross-origin request
axios.defaults.withCredentials = true;

/**
 * Axios Request Interceptor
 * Automatically adds Authorization header to all requests if token exists
 * EXCEPT for authentication endpoints (login, register, forgot-password, etc.)
 */
axios.interceptors.request.use(
  (config) => {
    // List of endpoints that should NOT have Authorization header
    const publicEndpoints = [
      '/auth/login',
      '/auth/register',
      '/auth/forgot-password',
      '/auth/reset-password',
      '/auth/mfa-login',
      '/auth/sso/',
    ];
    
    // Check if the current request is to a public endpoint
    const isPublicEndpoint = publicEndpoints.some(endpoint => 
      config.url?.includes(endpoint)
    );
    
    // Only add Authorization header if NOT a public endpoint
    if (!isPublicEndpoint) {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * Axios Response Interceptor
 * Handles 401 errors globally by redirecting to login
 */
axios.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      // Token is invalid or expired
      const currentPath = window.location.pathname;
      
      // Don't redirect if already on login page
      if (currentPath !== '/login' && currentPath !== '/forgot-password' && !currentPath.startsWith('/reset-password')) {
        // Clear the invalid token
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        
        // Redirect to login
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default axios;
