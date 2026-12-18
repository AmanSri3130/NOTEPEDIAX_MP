import React, { createContext, useContext, useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../utils/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const { data } = await api.get('/auth/profile');
        if (data.success) {
          setUser(data.data);
        } else {
          setUser(null);
        }
      } catch (error) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const register = async (name, email, password, role = 'free_student', phone = null, targetExam = null) => {
    try {
      setLoading(true);
      const { data } = await api.post('/auth/register', {
        name, email, password, role, phone, targetExam
      });

      if (data.success) {
        setUser(data.data);
        toast.success('Registration successful! Welcome to Notepediax.');
        return { success: true, data: data.data };
      }
      return { success: false, message: data.message };
    } catch (error) {
      const msg = error.response?.data?.message || 'Registration failed';
      toast.error(msg);
      return { success: false, message: msg };
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password, role) => {
    try {
      setLoading(true);
      const payload = role ? { email, password, role } : { email, password };
      const { data } = await api.post('/auth/login', payload);

      if (data.success) {
        setUser(data.data);
        toast.success(`Welcome back, ${data.data.name}!`);
        return { success: true, data: data.data };
      }
      return { success: false, message: data.message };
    } catch (error) {
      const msg = error.response?.data?.message || 'Login failed';
      toast.error(msg);
      return { success: false, message: msg };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
      setUser(null);
      toast.success('Logged out successfully.');
    } catch (error) {
      toast.error('Error logging out.');
    }
  };

  const updateAvatar = async (avatarUrl) => {
    try {
      const { data } = await api.put('/auth/profile/avatar', { avatarUrl });
      if (data.success) {
        setUser((prev) => (prev ? { ...prev, avatarUrl: data.data.avatarUrl } : prev));
        return { success: true, data: data.data };
      }
      return { success: false, message: data.message };
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to update profile image';
      toast.error(msg);
      return { success: false, message: msg };
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateAvatar }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
