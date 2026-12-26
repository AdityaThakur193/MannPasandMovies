import { createContext, useContext, useState, useEffect } from 'react';
import * as authService from '../services/authService';

const AuthContext = createContext();

// Export AuthContext for testing
export { AuthContext };

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

let googleLoginFailed = false;

// Google login returns with ?token= or ?auth=failed. Take them out of the address before the
// router reads it, so a token never stays in a link. Safe to call more than once.
const takeLoginFromUrl = () => {
  const url = new URL(window.location.href);
  const token = url.searchParams.get('token');
  const failed = url.searchParams.get('auth') === 'failed';
  if (!token && !failed) return;

  if (token) {
    localStorage.setItem('token', token);
    localStorage.removeItem('user');
  }
  googleLoginFailed = failed;
  ['token', 'auth', 'reason'].forEach((name) => url.searchParams.delete(name));
  window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
};

export const AuthProvider = ({ children }) => {
  const [authError, setAuthError] = useState(() => {
    takeLoginFromUrl();
    return googleLoginFailed ? 'Google login did not finish. Please try again.' : '';
  });
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem('token');
      let parsedUser = null;
      try {
        parsedUser = JSON.parse(localStorage.getItem('user') || 'null');
        if (parsedUser) setUser(parsedUser);
      } catch (error) {
        console.error('Error parsing saved user:', error);
        localStorage.removeItem('user');
      }

      // Refresh user data (to ensure createdAt and latest fields)
      if (token) {
        try {
          const me = await authService.getCurrentUser();
          const merged = { ...(parsedUser || {}), ...(me.user || me) };
          setUser(merged);
          localStorage.setItem('user', JSON.stringify(merged));
        } catch (error) {
          console.error('Error fetching current user:', error);
        }
      }

      setLoading(false);
    };

    init();
  }, []);

  const register = async (userData) => {
    try {
      const data = await authService.register(userData);
      setUser(data.user);
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Registration failed' 
      };
    }
  };

  const login = async (credentials) => {
    try {
      const data = await authService.login(credentials);
      setUser(data.user);
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Login failed' 
      };
    }
  };

  const logout = () => {
    authService.logout();
    setUser(null);
  };

  const googleLogin = () => {
    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
    const returnTo = `${window.location.pathname}${window.location.search}`;
    const params = new URLSearchParams({ returnTo });
    window.location.href = `${API_URL}/auth/google?${params.toString()}`;
  };

  const updateUser = async (userData) => {
    try {
      const updated = await authService.updateProfile(userData);
      const payload = updated.user || updated;
      const userPayload = { ...(user || {}), ...payload };
      setUser(userPayload);
      localStorage.setItem('user', JSON.stringify(userPayload));
      return { success: true, user: userPayload };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Update failed' 
      };
    }
  };

  const value = {
    user,
    loading,
    register,
    login,
    logout,
    googleLogin,
    updateUser,
    authError,
    clearAuthError: () => {
      googleLoginFailed = false;
      setAuthError('');
    },
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
