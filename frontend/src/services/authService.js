import { api } from './api';

export const authService = {
  async getMe() {
    const { data } = await api.get('/auth/me');
    return data.data;
  },
  async updateProfile(payload) {
    const { data } = await api.patch('/auth/me', payload);
    return data.data.user;
  },
};
