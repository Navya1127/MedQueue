import { useState, useEffect, useCallback } from 'react';
import * as authService from '../services/authService';
import AuthContext from './authContext';

const readInitialAuth = () => {
  const token = localStorage.getItem('mq_token');
  if (!token) {
    localStorage.removeItem('mq_user');
    localStorage.removeItem('mq_user_type');
    return { user: null, doctor: null, token: null, loading: false };
  }
  if (token?.startsWith('demo-')) {
    localStorage.removeItem('mq_token');
    localStorage.removeItem('mq_user');
    localStorage.removeItem('mq_user_type');
    return { user: null, doctor: null, token: null, loading: false };
  }
  return { user: null, doctor: null, token, loading: Boolean(token) };
};

export const AuthProvider = ({ children }) => {
  const [initialAuth] = useState(readInitialAuth);
  const [user, setUser] = useState(initialAuth.user);
  const [doctor, setDoctor] = useState(initialAuth.doctor);
  const [token, setToken] = useState(initialAuth.token);
  const [loading, setLoading] = useState(initialAuth.loading);

  const initAuth = useCallback(async () => {
    const token = localStorage.getItem('mq_token');
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authService.getMe();
      if (localStorage.getItem('mq_token') !== token) return;
      if (!res.data.success || !res.data.user) throw new Error('Current account could not be verified.');
      const currentUser = res.data.user;
      if (currentUser.role === 'doctor') {
        setDoctor(currentUser);
        setUser(null);
      } else {
        setUser(currentUser);
        setDoctor(null);
      }
      setToken(token);
    } catch {
      if (localStorage.getItem('mq_token') === token) {
        localStorage.removeItem('mq_token');
        localStorage.removeItem('mq_user');
        localStorage.removeItem('mq_user_type');
        setUser(null);
        setDoctor(null);
        setToken(null);
      }
    } finally {
      if (localStorage.getItem('mq_token') === token) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) initAuth();
    });
    return () => {
      active = false;
    };
  }, [initAuth]);

  const loginPatient = useCallback((userData, token) => {
    localStorage.setItem('mq_token', token);
    localStorage.setItem('mq_user', JSON.stringify(userData));
    localStorage.setItem('mq_user_type', 'patient');
    setUser(userData);
    setDoctor(null);
    setToken(token);
    setLoading(false);
  }, []);

  const loginDoctor = useCallback((doctorData, token) => {
    localStorage.setItem('mq_token', token);
    localStorage.setItem('mq_user', JSON.stringify(doctorData));
    localStorage.setItem('mq_user_type', 'doctor');
    setDoctor(doctorData);
    setUser(null);
    setToken(token);
    setLoading(false);
  }, []);

  const loginAdmin = useCallback((adminData, token) => {
    localStorage.setItem('mq_token', token);
    localStorage.setItem('mq_user', JSON.stringify(adminData));
    localStorage.setItem('mq_user_type', 'admin');
    setUser(adminData);
    setDoctor(null);
    setToken(token);
    setLoading(false);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('mq_token');
    localStorage.removeItem('mq_user');
    localStorage.removeItem('mq_user_type');
    setUser(null);
    setDoctor(null);
    setToken(null);
    setLoading(false);
  }, []);

  const updateUser = useCallback((updates) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...updates };
      localStorage.setItem('mq_user', JSON.stringify(updated));
      return updated;
    });
    setDoctor((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...updates };
      localStorage.setItem('mq_user', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const isDoctor = !!doctor || user?.role === 'doctor';
  const isAdmin = user?.role === 'admin';
  const isPatient = !!user && !isDoctor && !isAdmin;
  const isAuthenticated = !!(user || doctor);

  return (
    <AuthContext.Provider value={{
      user,
      doctor,
      token,
      loading,
      isDemoMode: false,
      isAuthenticated,
      isDoctor,
      isAdmin,
      isPatient,
      loginPatient,
      loginDoctor,
      loginAdmin,
      logout,
      updateUser,
      initAuth,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
