import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

const SSOCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const token = searchParams.get('token');
    const error = searchParams.get('error');

    if (error) {
      navigate(`/login?error=${encodeURIComponent(error)}`);
      return;
    }

    if (token) {
      // 1. Store Token
      localStorage.setItem('token', token);

      // 2. Fetch User Profile to complete login state
      const fetchProfile = async () => {
        try {
          const res = await axios.get(ENDPOINTS.AUTH.ME, {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          if (res.data.success) {
            localStorage.setItem('user', JSON.stringify(res.data.data));
            // Notify App component that authentication state changed
            window.dispatchEvent(new Event('authStateChanged'));
            navigate('/dashboard');
          }
        } catch (err) {
          navigate('/login?error=profile_fetch_failed');
        }
      };

      fetchProfile();
    } else {
      navigate('/login');
    }
  }, [searchParams, navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Completing secure sign-in...</p>
      </div>
    </div>
  );
};

export default SSOCallback;
