import { api } from './api';

export const shareService = {
  async list(params = {}) {
    const { data } = await api.get('/shares', { params });
    return data.data.shares;
  },
  async create(payload) {
    const { data } = await api.post('/shares', payload);
    return data.data;
  },
  async revoke(id) {
    const { data } = await api.delete(`/shares/${id}`);
    return data.data;
  },
  async resolvePublicLink(token, { download = false } = {}) {
    const { data } = await api.get(`/shares/link/${encodeURIComponent(token)}`, {
      params: download ? { download: 'true' } : undefined,
    });
    return data.data;
  },
};
