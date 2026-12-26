import { api } from './api';

export const folderService = {
  async list(params = {}) {
    const { data } = await api.get('/folders', { params });
    return data.data.folders;
  },
  async create(payload) {
    const { data } = await api.post('/folders', payload);
    return data.data.folder;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/folders/${id}`, payload);
    return data.data.folder;
  },
  async remove(id) {
    const { data } = await api.delete(`/folders/${id}`);
    return data.data;
  },
};
