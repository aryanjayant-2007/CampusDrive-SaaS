import axios from 'axios';
import { supabase } from './supabaseClient';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const ACTIVE_ORG_STORAGE_KEY = 'campusdrive_active_org_id';

export const getStoredOrgId = () => {
  try {
    return localStorage.getItem(ACTIVE_ORG_STORAGE_KEY) || null;
  } catch {
    return null;
  }
};

export const setStoredOrgId = (orgId) => {
  try {
    if (orgId) localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, orgId);
    else localStorage.removeItem(ACTIVE_ORG_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use(async (config) => {
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`;
    }
  }

  const activeOrgId = getStoredOrgId();
  if (activeOrgId && !config.headers['X-Organization-Id']) {
    config.headers['X-Organization-Id'] = activeOrgId;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('campusdrive:unauthorized'));
    }
    return Promise.reject(error);
  }
);
