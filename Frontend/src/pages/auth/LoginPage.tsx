import { useState, useEffect, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mfaStep, setMfaStep] = useState(false);
  const [tempUserId, setTempUserId] = useState('');
  const [mfaToken, setMfaToken] = useState('');
  const navigate = useNavigate();

  // Clear any stale tokens when login page loads
  useEffect(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    // Prevent multiple submissions
    if (loading) return;
    
    setError('');
    setLoading(true);

    try {
      const response = await axios.post(ENDPOINTS.AUTH.LOGIN, {
        email,
        password
      });

      if (response.data.success) {
        // Check if MFA is required
        if (response.data.mfaRequired) {
          setMfaStep(true);
          setTempUserId(response.data.userId);
          // Don't set loading to false here - let finally block handle it
          return;
        }

        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.data.user));
        // Notify App component that authentication state changed
        window.dispatchEvent(new Event('authStateChanged'));
        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    // Prevent multiple submissions
    if (loading) return;
    
    setError('');
    setLoading(true);

    try {
      const response = await axios.post(ENDPOINTS.AUTH.MFA_LOGIN, {
        userId: tempUserId,
        token: mfaToken
      });

      if (response.data.success) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.data.user));
        // Notify App component that authentication state changed
        window.dispatchEvent(new Event('authStateChanged'));
        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'MFA verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-6 text-gray-800">Uruti Hub</h1>
        <h2 className="text-xl text-center mb-6 text-gray-600">Management System</h2>
        
        {mfaStep ? (
          <form onSubmit={handleMfaSubmit}>
            <p className="text-sm text-gray-600 mb-4 text-center">Please enter the 6-digit code from your authenticator app.</p>
            
            {error && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                {error}
              </div>
            )}

            <input 
              type="text" 
              maxLength={6}
              value={mfaToken}
              placeholder="000000"
              disabled={loading}
              className="text-center text-2xl tracking-widest w-full p-3 border rounded-lg mb-4 disabled:bg-gray-100 disabled:cursor-not-allowed"
              onChange={(e) => setMfaToken(e.target.value.replace(/\D/g, ''))}
              autoFocus
            />
            
            <button 
              type="submit"
              disabled={loading || mfaToken.length !== 6}
              className={`w-full bg-blue-600 text-white py-2 px-4 rounded-lg transition-all ${
                loading || mfaToken.length !== 6
                  ? 'opacity-50 cursor-not-allowed bg-gray-400' 
                  : 'hover:bg-blue-700 cursor-pointer'
              }`}
            >
              {loading ? 'Verifying...' : 'Verify & Login'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMfaStep(false);
                setMfaToken('');
                setError('');
              }}
              className="w-full mt-3 text-sm text-gray-600 hover:text-gray-800"
            >
              Back to Login
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleSubmit}>
              {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                  {error}
                </div>
              )}

              <div className="mb-4">
                <label className="block text-gray-700 text-sm font-bold mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  required
                />
              </div>

              <div className="mb-6">
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-gray-700 text-sm font-bold">
                    Password
                  </label>
                  <Link 
                    to="/forgot-password" 
                    className="text-sm text-blue-600 hover:text-blue-800"
                  >
                    Forgot Password?
                  </Link>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full bg-blue-600 text-white py-2 px-4 rounded-lg transition-all ${
                  loading 
                    ? 'opacity-50 cursor-not-allowed bg-gray-400' 
                    : 'hover:bg-blue-700 cursor-pointer'
                }`}
              >
                {loading ? 'Logging in...' : 'Login'}
              </button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">Or continue with</span>
              </div>
            </div>

            <button 
              onClick={() => window.location.href = ENDPOINTS.AUTH.SSO_LOGIN}
              className="w-full flex items-center justify-center gap-3 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-all font-medium text-gray-700"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
              </svg>
              Login with Single Sign-On
            </button>

            <p className="text-center text-sm text-gray-600 mt-6">
              Don't have an account?{' '}
              <Link 
                to="/signup" 
                className="text-blue-600 hover:text-blue-800 font-semibold"
              >
                Create Account
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default LoginPage;
