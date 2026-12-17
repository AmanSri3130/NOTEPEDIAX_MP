import axios from 'axios';

const defaultOrigin = typeof window !== 'undefined' ? window.location.origin : '';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || '/api'
).replace(/\/+$/, '');

export const API_ORIGIN = (
  import.meta.env.VITE_SOCKET_URL ||
  (API_BASE_URL.startsWith('http') ? API_BASE_URL.replace(/\/api$/, '') : defaultOrigin)
).replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Send cookies with requests
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
