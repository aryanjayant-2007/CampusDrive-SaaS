import { api } from './api';

export const analyticsService = {
  async getDashboard() {
    const { data } = await api.get('/analytics/dashboard');
    return data.data;
  },
  async getStorage() {
    const { data } = await api.get('/analytics/storage');
    return data.data;
  },
  async getActivity(limit = 40) {
    const { data } = await api.get('/analytics/activity', { params: { limit } });
    return data.data.activities;
  },
};
